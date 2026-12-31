"""Autenticación: registro verificado, login con MFA y perfil de cuenta."""
from datetime import datetime, timezone
import jwt
from sqlalchemy.exc import IntegrityError
from flask import Blueprint, current_app, jsonify, request
from sqlalchemy import func
from werkzeug.security import check_password_hash

from extensions import db
from services import correo_service
from models import TokenUnico, Usuario
from utils.auth import generar_token, responder_sesion, token_required
from utils.serializers import serializar_usuario
from utils.validaciones import email_valido, texto
from services.auth_security_service import (
    hash_password,
    limpiar_login_fallido,
    login_bloqueado,
    registrar_login_fallido,
    enviar_verificacion,
    consumir_verificacion,
    enviar_codigo_login,
    consumir_codigo_login,
    token_reset_password,
    consumir_reset_password,
)
from services.correo_service import ErrorCorreo
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')

PASSWORD_MINIMO = 12
PASSWORD_MAXIMO = 128


@auth_bp.post('/google')
def login_google():
    datos = request.get_json(silent=True)
    if not isinstance(datos, dict) or not datos.get('credential'):
        return jsonify({'error': 'No recibimos la autenticación de Google.'}), 400

    client_id = current_app.config.get('GOOGLE_CLIENT_ID')
    if not client_id:
        return jsonify({'error': 'Google Sign-In no está configurado en el servidor.'}), 503

    try:
        identidad = id_token.verify_oauth2_token(
            datos['credential'],
            google_requests.Request(),
            audience=client_id,
        )
    except ValueError:
        return jsonify({'error': 'La autenticación de Google no es válida o venció.'}), 401

    if identidad.get('iss') not in ('accounts.google.com', 'https://accounts.google.com'):
        return jsonify({'error': 'La autenticación de Google no es válida.'}), 401
    if not identidad.get('email_verified'):
        return jsonify({'error': 'Tu cuenta de Google no tiene el correo verificado.'}), 403

    email = texto(identidad.get('email'), maximo=160).lower()
    subject = texto(identidad.get('sub'), maximo=255)
    if not email_valido(email) or not subject:
        return jsonify({'error': 'Google no devolvió una identidad válida.'}), 400

    usuario = Usuario.query.filter_by(google_subject=subject).first()
    if usuario is None:
        usuario = Usuario.query.filter(func.lower(Usuario.email) == email).first()

    ahora = datetime.now(timezone.utc)
    if usuario is None:
        import secrets
        usuario = Usuario(
            nombre=texto(identidad.get('name'), maximo=120) or email.split('@', 1)[0],
            email=email,
            password=hash_password(secrets.token_urlsafe(48)),
            rol='CLIENTE',
            activo=True,
            email_verificado_en=ahora,
            google_subject=subject,
        )
        db.session.add(usuario)
    else:
        if not usuario.activo:
            return jsonify({'error': 'Tu cuenta está desactivada. Escribinos para reactivarla.'}), 403
        usuario.google_subject = subject
        usuario.email_verificado_en = usuario.email_verificado_en or ahora

    administradores = {value.lower() for value in (current_app.config.get('GOOGLE_ADMIN_EMAILS') or [])}
    if email in administradores:
        usuario.rol = 'ADMIN'

    if usuario.rol == 'ADMIN' and current_app.config.get('MFA_ENFORCE_ADMINS'):
        try:
            enviar_codigo_login(usuario)
            db.session.commit()
        except ErrorCorreo:
            db.session.rollback()
            return jsonify({'error': 'No pudimos enviar el código de acceso. Intentá nuevamente.'}), 503
        return jsonify({
            'mfa_requerido': True,
            'metodo_mfa': 'email',
            'email': usuario.email,
            'error': 'Enviamos un código de 6 dígitos a tu correo.',
        }), 403

    db.session.commit()
    limpiar_login_fallido(f"{email}|{request.remote_addr or 'unknown'}")
    return responder_sesion(usuario)


@auth_bp.post('/register')
def register():
    datos = request.get_json(silent=True)
    if not isinstance(datos, dict):
        return jsonify({'error': 'El cuerpo de la solicitud debe ser JSON.'}), 400

    nombre = texto(datos.get('nombre'), maximo=120)
    email = texto(datos.get('email'), maximo=160).lower()
    password = datos.get('password') or ''

    if len(nombre) < 2:
        return jsonify({'error': 'Ingresá tu nombre completo.'}), 400
    if not email_valido(email):
        return jsonify({'error': 'Ingresá un email válido.'}), 400
    if not isinstance(password, str) or len(password) < PASSWORD_MINIMO:
        return jsonify({'error': f'La contraseña debe tener al menos {PASSWORD_MINIMO} caracteres.'}), 400
    if len(password.encode('utf-8')) > 1024:
        return jsonify({'error': 'La contraseña es demasiado larga.'}), 400
    if len(password) > PASSWORD_MAXIMO:
        return jsonify({'error': 'La contraseña es demasiado larga.'}), 400

    clave_rate = f"register|{email}|{request.remote_addr or 'unknown'}"
    if login_bloqueado(clave_rate):
        return jsonify({'error': 'Demasiados intentos. Esperá unos minutos.'}), 429

    existente = Usuario.query.filter(func.lower(Usuario.email) == email).first()
    if existente:
        if not existente.email_verificado_en:
            try:
                enviar_verificacion(existente)
                db.session.commit()
            except ErrorCorreo:
                db.session.rollback()
                return jsonify({'error': 'No pudimos enviar el enlace. Intentá nuevamente más tarde.'}), 503
        registrar_login_fallido(clave_rate)
        return jsonify({'mensaje': 'Si el correo está disponible, enviaremos un enlace de verificación.'}), 202

    usuario = Usuario(
        nombre=nombre,
        email=email,
        password=hash_password(password),
        rol='CLIENTE',
        activo=True,
        email_verificado_en=None,
    )
    try:
        db.session.add(usuario)
        db.session.flush()
        enviar_verificacion(usuario)
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({'error': 'Ya existe una cuenta con ese email. Probá iniciar sesión.'}), 409
    except ErrorCorreo as exc:
        db.session.rollback()
        registrar_login_fallido(clave_rate)
        return jsonify({'error': str(exc)}), 503

    limpiar_login_fallido(clave_rate)
    return jsonify({'mensaje': 'Te enviamos un enlace para verificar tu correo antes de ingresar.'}), 202


@auth_bp.post('/verify-email')
def verificar_email():
    datos = request.get_json(silent=True) or {}
    clave = f"verify|{request.remote_addr or 'unknown'}"
    if login_bloqueado(clave):
        return jsonify({'error': 'Demasiados intentos. Esperá unos minutos.'}), 429
    usuario = consumir_verificacion(datos.get('token'))
    if not usuario:
        registrar_login_fallido(clave)
        return jsonify({'error': 'El enlace no es válido o venció. Solicitá uno nuevo.'}), 400
    limpiar_login_fallido(clave)
    return jsonify({'mensaje': 'Correo verificado. Ya podés iniciar sesión.'})


@auth_bp.post('/resend-verification')
def reenviar_verificacion():
    datos = request.get_json(silent=True) or {}
    email = texto(datos.get('email'), maximo=160).lower()
    clave = f"verify-resend|{email}|{request.remote_addr or 'unknown'}"
    if login_bloqueado(clave):
        return jsonify({'mensaje': 'Si hay una cuenta pendiente con ese correo, enviaremos un nuevo enlace.'}), 202
    if email_valido(email):
        usuario = Usuario.query.filter(func.lower(Usuario.email) == email).first()
        if usuario and not usuario.email_verificado_en:
            try:
                enviar_verificacion(usuario)
                db.session.commit()
            except ErrorCorreo:
                db.session.rollback()
    registrar_login_fallido(clave)
    # Respuesta indistinta para evitar enumeración de cuentas.
    return jsonify({'mensaje': 'Si hay una cuenta pendiente con ese correo, enviaremos un nuevo enlace.'}), 202


@auth_bp.post('/login')
def login():
    datos = request.get_json(silent=True)
    if not isinstance(datos, dict):
        return jsonify({'error': 'El cuerpo de la solicitud debe ser JSON.'}), 400

    email = texto(datos.get('email'), maximo=160).lower()
    password = datos.get('password') or ''

    if not email or not isinstance(password, str) or not password:
        return jsonify({'error': 'Ingresá tu email y contraseña.'}), 400

    ip = request.remote_addr or 'unknown'
    clave_intento = f'{email}|{ip}'
    if login_bloqueado(clave_intento):
        return jsonify({'error': 'Demasiados intentos. Esperá unos minutos y volvé a probar.'}), 429

    usuario = Usuario.query.filter(func.lower(Usuario.email) == email).first()
    # Mismo costo aproximado para cuentas inexistentes, reduciendo diferencias temporales.
    from services.auth_security_service import hash_password as crear_hash_password
    hash_dummy = crear_hash_password(password) if isinstance(password, str) else ''
    hash_guardado = usuario.password if usuario else hash_dummy
    password_valida = check_password_hash(hash_guardado, password) if isinstance(password, str) else False
    if not usuario or not password_valida:
        registrar_login_fallido(clave_intento)
        # Mismo mensaje para email inexistente y contraseña incorrecta (no filtramos qué falló).
        return jsonify({'error': 'Email o contraseña incorrectos.'}), 401

    if not usuario.activo:
        return jsonify({'error': 'Tu cuenta está desactivada. Escribinos para reactivarla.'}), 403

    if not usuario.email_verificado_en:
        return jsonify({'error': 'Confirmá tu correo desde el enlace que te enviamos antes de ingresar.'}), 403

    if usuario.rol == 'ADMIN' and current_app.config.get('MFA_ENFORCE_ADMINS'):
        codigo = str(datos.get('codigo_mfa') or '')
        if not codigo:
            try:
                enviar_codigo_login(usuario)
                db.session.commit()
            except ErrorCorreo:
                db.session.rollback()
                return jsonify({'error': 'No pudimos enviar el código de acceso. Intentá nuevamente.'}), 503
            return jsonify({
                'mfa_requerido': True,
                'metodo_mfa': 'email',
                'email': usuario.email,
                'error': 'Enviamos un código de 6 dígitos a tu correo.',
            }), 403
        if not consumir_codigo_login(usuario, codigo):
            registrar_login_fallido(clave_intento)
            return jsonify({
                'mfa_requerido': True,
                'metodo_mfa': 'email',
                'email': usuario.email,
                'error': 'El código no es válido o venció.',
            }), 401

    limpiar_login_fallido(clave_intento)

    return responder_sesion(usuario)


@auth_bp.post('/mfa/verify-login')
def verificar_codigo_login():
    datos = request.get_json(silent=True) or {}
    email = texto(datos.get('email'), maximo=160).lower()
    codigo = str(datos.get('codigo') or '')
    usuario = Usuario.query.filter(func.lower(Usuario.email) == email).first()
    clave = f"mfa-login|{email}|{request.remote_addr or 'unknown'}"
    if login_bloqueado(clave):
        return jsonify({'error': 'Demasiados intentos. Esperá unos minutos.'}), 429
    if not usuario or usuario.rol != 'ADMIN' or not usuario.activo or not usuario.email_verificado_en:
        return jsonify({'error': 'El código no es válido o venció.'}), 401
    if not consumir_codigo_login(usuario, codigo):
        registrar_login_fallido(clave)
        return jsonify({'error': 'El código no es válido o venció.'}), 401
    limpiar_login_fallido(clave)
    return responder_sesion(usuario)


@auth_bp.post('/password-reset/request')
def solicitar_restablecimiento():
    datos = request.get_json(silent=True) or {}
    email = texto(datos.get('email'), maximo=160).lower()
    clave = f"reset-request|{email}|{request.remote_addr or 'unknown'}"
    if login_bloqueado(clave):
        return jsonify({'mensaje': 'Si el correo está registrado, enviaremos instrucciones para restablecer la contraseña.'}), 202
    usuario = Usuario.query.filter(func.lower(Usuario.email) == email).first() if email_valido(email) else None
    if usuario and usuario.activo:
        token = token_reset_password(usuario)
        url = f"{current_app.config['PUBLIC_APP_URL']}/restablecer-contrasena?token={token}"
        try:
            correo_service.enviar_correo(usuario.email, 'Restablecé tu contraseña · Lingerie Luxury',
                          f"Usá este enlace, válido por 30 minutos, para restablecer tu contraseña:\n\n{url}\n\nSi no lo pediste, ignorá este correo.")
            db.session.commit()
        except ErrorCorreo:
            db.session.rollback()
    registrar_login_fallido(clave)
    return jsonify({'mensaje': 'Si el correo está registrado, enviaremos instrucciones para restablecer la contraseña.'}), 202


@auth_bp.post('/password-reset/confirm')
def confirmar_restablecimiento():
    datos = request.get_json(silent=True) or {}
    password = datos.get('password')
    if not isinstance(password, str) or len(password) < PASSWORD_MINIMO or len(password) > PASSWORD_MAXIMO:
        return jsonify({'error': f'La contraseña debe tener entre {PASSWORD_MINIMO} y {PASSWORD_MAXIMO} caracteres.'}), 400
    clave = f"password-reset|{request.remote_addr or 'unknown'}"
    if login_bloqueado(clave):
        return jsonify({'error': 'Demasiados intentos. Esperá unos minutos.'}), 429
    if not consumir_reset_password(datos.get('token'), password):
        registrar_login_fallido(clave)
        return jsonify({'error': 'El enlace no es válido o venció. Solicitá uno nuevo.'}), 400
    limpiar_login_fallido(clave)
    return jsonify({'mensaje': 'Contraseña actualizada. Volvé a iniciar sesión.'})


@auth_bp.get('/me')
@token_required
def perfil(usuario):
    return jsonify({'usuario': serializar_usuario(usuario)})


@auth_bp.post('/logout')
def logout():
    if request.cookies.get(current_app.config['SESSION_COOKIE_NAME']) and request.headers.get('Origin') not in (current_app.config.get('FRONTEND_ORIGINS') or []):
        return jsonify({'error': 'Solicitud de origen no permitido.'}), 403
    respuesta = jsonify({'mensaje': 'Sesión cerrada.'})
    respuesta.delete_cookie(current_app.config['SESSION_COOKIE_NAME'], path='/', secure=current_app.config['SESSION_COOKIE_SECURE'], httponly=True, samesite='Lax')
    if request.cookies.get(current_app.config['SESSION_COOKIE_NAME']) or request.headers.get('Authorization', '').startswith('Bearer '):
        try:
            bearer = request.headers.get('Authorization', '').split(' ', 1)[1] if request.headers.get('Authorization', '').startswith('Bearer ') else request.cookies[current_app.config['SESSION_COOKIE_NAME']]
            token_data = jwt.decode(bearer, current_app.config['SECRET_KEY'], algorithms=['HS256'], options={'verify_exp': False, 'verify_iss': False, 'verify_aud': False})
            usuario = db.session.get(Usuario, token_data.get('user_id'))
            if usuario:
                usuario.sesion_version += 1
                db.session.commit()
        except Exception:
            db.session.rollback()
    respuesta.headers['Cache-Control'] = 'no-store'
    return respuesta
