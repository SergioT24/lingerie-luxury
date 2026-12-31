"""Servicios reutilizables para tokens de un uso, email, MFA y límites de login."""
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

import pyotp
from cryptography.fernet import Fernet, InvalidToken
from flask import current_app
from sqlalchemy import delete, func
from werkzeug.security import check_password_hash, generate_password_hash

from extensions import db
from models import IntentoLogin, TokenUnico, Usuario
from services import correo_service


def _hash(valor):
    llave = current_app.config['SECRET_KEY'].encode('utf-8')
    return hmac.new(llave, valor.encode('utf-8'), hashlib.sha256).hexdigest()


def hash_password(password):
    return generate_password_hash(password, method=current_app.config['PASSWORD_HASH_METHOD'])


def _cifrar_secreto(secreto):
    clave = current_app.config.get('FERNET_KEY')
    if not clave:
        raise RuntimeError('Configurá FERNET_KEY antes de activar 2FA.')
    return 'fernet:' + Fernet(clave.encode('ascii')).encrypt(secreto.encode('utf-8')).decode('ascii')


def _descifrar_secreto(secreto):
    if not secreto:
        return None
    if not secreto.startswith('fernet:'):
        return secreto
    clave = current_app.config.get('FERNET_KEY')
    if not clave:
        return None
    try:
        return Fernet(clave.encode('ascii')).decrypt(secreto[7:].encode('ascii')).decode('utf-8')
    except (InvalidToken, ValueError):
        return None


def enviar_verificacion(usuario):
    """Emite token aleatorio, almacena solo su hash y manda el enlace de activación."""
    token = secrets.token_urlsafe(32)
    ahora = datetime.now(timezone.utc)
    db.session.execute(
        delete(TokenUnico).where(TokenUnico.usuario_id == usuario.id, TokenUnico.proposito == 'VERIFY_EMAIL')
    )
    db.session.add(TokenUnico(
        usuario_id=usuario.id,
        token_hash=_hash(token),
        proposito='VERIFY_EMAIL',
        expira_en=ahora + timedelta(hours=24),
    ))
    url = f"{current_app.config['PUBLIC_APP_URL']}/verificar-email?token={token}"
    texto = f"Hola {usuario.nombre}, confirmá tu correo en este enlace (válido por 24 horas):\n\n{url}\n\nSi no pediste una cuenta, ignorá este mensaje."
    correo_service.enviar_correo(usuario.email, 'Confirmá tu correo · Lingerie Luxury', texto)
    db.session.flush()


def enviar_codigo_login(usuario):
    """Crea y envía un código de acceso de 6 dígitos para la verificación por correo."""
    codigo = secrets.choice('123456789') + ''.join(secrets.choice('0123456789') for _ in range(5))
    ahora = datetime.now(timezone.utc)
    db.session.execute(
        delete(TokenUnico).where(TokenUnico.usuario_id == usuario.id, TokenUnico.proposito == 'LOGIN_2FA')
    )
    db.session.add(TokenUnico(
        usuario_id=usuario.id,
        token_hash=_hash(codigo),
        proposito='LOGIN_2FA',
        expira_en=ahora + timedelta(minutes=10),
    ))
    correo_service.enviar_correo(
        usuario.email,
        'Código de acceso · Lingerie Luxury',
        f"Tu código de acceso es {codigo}. Vence en 10 minutos.\n\n"
        "Si no intentaste ingresar, cambiá tu contraseña.",
    )
    db.session.flush()


def consumir_codigo_login(usuario, codigo):
    """Consume una vez un código vigente asociado al usuario."""
    if not isinstance(codigo, str) or not codigo.isdigit() or len(codigo) != 6:
        return False
    registro = TokenUnico.query.filter_by(
        usuario_id=usuario.id,
        token_hash=_hash(codigo),
        proposito='LOGIN_2FA',
    ).with_for_update().first()
    if not registro:
        return False
    vence = registro.expira_en
    if vence.tzinfo is None:
        vence = vence.replace(tzinfo=timezone.utc)
    if vence <= datetime.now(timezone.utc):
        db.session.delete(registro)
        db.session.commit()
        return False
    db.session.delete(registro)
    db.session.commit()
    return True


def consumir_verificacion(token):
    """Consume una sola vez un enlace vigente y marca el correo como verificado."""
    if not isinstance(token, str) or len(token) < 32 or len(token) > 200:
        return None
    registro = TokenUnico.query.filter_by(token_hash=_hash(token), proposito='VERIFY_EMAIL').with_for_update().first()
    if not registro:
        return None
    ahora = datetime.now(timezone.utc)
    vence = registro.expira_en
    if vence.tzinfo is None:
        vence = vence.replace(tzinfo=timezone.utc)
    if vence <= ahora:
        db.session.delete(registro)
        db.session.commit()
        return None
    usuario = db.session.get(Usuario, registro.usuario_id)
    if not usuario:
        db.session.delete(registro)
        db.session.commit()
        return None
    usuario.email_verificado_en = ahora
    db.session.delete(registro)
    db.session.commit()
    return usuario


def token_reset_password(usuario):
    """Crea un token opaco de reseteo cuya versión almacenada no revela el secreto."""
    token = secrets.token_urlsafe(32)
    ahora = datetime.now(timezone.utc)
    db.session.execute(
        delete(TokenUnico).where(TokenUnico.usuario_id == usuario.id, TokenUnico.proposito == 'PASSWORD_RESET')
    )
    db.session.add(TokenUnico(
        usuario_id=usuario.id,
        token_hash=_hash(token),
        proposito='PASSWORD_RESET',
        expira_en=ahora + timedelta(minutes=30),
    ))
    db.session.flush()
    return token


def consumir_reset_password(token, password_nueva):
    if not isinstance(token, str) or len(token) < 32 or len(token) > 200:
        return False
    registro = TokenUnico.query.filter_by(token_hash=_hash(token), proposito='PASSWORD_RESET').with_for_update().first()
    if not registro:
        return False
    ahora = datetime.now(timezone.utc)
    vence = registro.expira_en
    if vence.tzinfo is None:
        vence = vence.replace(tzinfo=timezone.utc)
    if vence <= ahora:
        db.session.delete(registro)
        db.session.commit()
        return False
    usuario = db.session.get(Usuario, registro.usuario_id)
    if not usuario:
        return False
    usuario.password = hash_password(password_nueva)
    usuario.sesion_version += 1
    # No permitir que la recuperación por correo desactive MFA ni rebaje la cuenta admin.
    if usuario.rol != 'ADMIN':
        usuario.mfa_secreto = None
        usuario.mfa_habilitado = False
        usuario.mfa_backup_hashes = []
    db.session.delete(registro)
    db.session.commit()
    return True


def crear_secreto_mfa(usuario):
    usuario.mfa_secreto = pyotp.random_base32()
    db.session.commit()
    return usuario.mfa_secreto


def verificar_totp(secreto, codigo):
    secreto = _descifrar_secreto(secreto)
    if not secreto or not isinstance(codigo, str) or not codigo.isdigit() or len(codigo) != 6:
        return False
    return pyotp.TOTP(secreto).verify(codigo, valid_window=0)


def codigos_respaldo():
    codigos = [secrets.token_hex(5).upper() for _ in range(10)]
    return codigos, [generate_password_hash(codigo, method=current_app.config['PASSWORD_HASH_METHOD']) for codigo in codigos]


def consumir_codigo_respaldo(usuario, codigo):
    if not isinstance(codigo, str):
        return False
    for indice, hash_guardado in enumerate(usuario.mfa_backup_hashes or []):
        if check_password_hash(hash_guardado, codigo.upper()):
            usuario.mfa_backup_hashes = [h for i, h in enumerate(usuario.mfa_backup_hashes) if i != indice]
            db.session.commit()
            return True
    return False


def enviar_enlace_mfa_admin(usuario):
    """Envía al administrador instrucciones de configuración de MFA sin incluir el secreto."""
    token = secrets.token_urlsafe(32)
    emitir_token_mfa(usuario, token)
    url = f"{current_app.config['PUBLIC_APP_URL']}/admin/seguridad?token={token}"
    correo_service.enviar_correo(usuario.email, 'Activá la verificación en dos pasos · Lingerie Luxury',
                  f"Por seguridad, el acceso administrador requiere configurar una app de autenticación. Abrí este enlace válido por 20 minutos:\n\n{url}\n\nNo compartas el enlace ni los códigos de recuperación.")


def emitir_token_mfa(usuario, token):
    db.session.execute(
        delete(TokenUnico).where(TokenUnico.usuario_id == usuario.id, TokenUnico.proposito == 'MFA_SETUP')
    )
    db.session.add(TokenUnico(
        usuario_id=usuario.id,
        token_hash=_hash(token),
        proposito='MFA_SETUP',
        expira_en=datetime.now(timezone.utc) + timedelta(minutes=20),
    ))


def intercambiar_enlace_mfa(token):
    if not isinstance(token, str) or len(token) < 32 or len(token) > 200:
        return None
    registro = TokenUnico.query.filter_by(token_hash=_hash(token), proposito='MFA_SETUP').with_for_update().first()
    if not registro:
        return None
    ahora = datetime.now(timezone.utc)
    vence = registro.expira_en
    if vence.tzinfo is None:
        vence = vence.replace(tzinfo=timezone.utc)
    if vence <= ahora:
        db.session.delete(registro)
        db.session.commit()
        return None
    usuario = db.session.get(Usuario, registro.usuario_id)
    if usuario and usuario.rol == 'ADMIN' and usuario.email_verificado_en:
        db.session.delete(registro)
        return usuario
    db.session.delete(registro)
    db.session.commit()
    return None


def login_bloqueado(clave):
    ahora = datetime.now(timezone.utc)
    limite = ahora - timedelta(seconds=current_app.config['AUTH_RATE_WINDOW_SECONDS'])
    hash_clave = _hash(clave)
    db.session.execute(delete(IntentoLogin).where(IntentoLogin.intentado_en < limite))
    cantidad = db.session.query(func.count(IntentoLogin.id)).filter(
        IntentoLogin.clave_hash == hash_clave, IntentoLogin.intentado_en >= limite
    ).scalar()
    bloqueado = cantidad >= current_app.config['AUTH_RATE_LIMIT']
    if not bloqueado and cantidad == 0:
        db.session.commit()
    return bloqueado


def registrar_login_fallido(clave):
    db.session.add(IntentoLogin(clave_hash=_hash(clave)))
    db.session.commit()


def limpiar_login_fallido(clave):
    db.session.execute(delete(IntentoLogin).where(IntentoLogin.clave_hash == _hash(clave)))
    db.session.commit()
