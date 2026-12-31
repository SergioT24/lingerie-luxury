"""Autenticación: registro, login, perfil y control de cuentas inactivas."""


def test_login_admin_y_cliente(client):
    admin = client.post('/api/auth/login', json={'email': 'ADMIN@LingerieLuxury.com', 'password': 'admin123'})
    assert admin.status_code == 200
    datos = admin.get_json()
    assert datos['usuario']['rol'] == 'ADMIN'
    assert datos['usuario']['email'] == 'admin@lingerieluxury.com'
    assert 'password' not in datos['usuario']
    assert 'token' not in datos
    assert 'll_session=' in admin.headers.get('Set-Cookie', '')

    cliente = client.post('/api/auth/login', json={'email': 'cliente@demo.com', 'password': 'cliente123'})
    assert cliente.status_code == 200
    assert cliente.get_json()['usuario']['rol'] == 'CLIENTE'


def test_login_google_admin(app, client, monkeypatch):
    monkeypatch.setattr(
        'routes.auth_routes.id_token.verify_oauth2_token',
        lambda credential, request, audience=None: {
            'iss': 'https://accounts.google.com',
            'sub': 'google-user-123',
            'email': 'tojosergiodaniel@gmail.com',
            'email_verified': True,
            'name': 'Sergio Daniel',
        },
    )
    respuesta = client.post('/api/auth/google', json={'credential': 'token-de-prueba'})
    assert respuesta.status_code == 200
    datos = respuesta.get_json()
    assert datos['usuario']['email'] == 'tojosergiodaniel@gmail.com'
    assert datos['usuario']['rol'] == 'ADMIN'
    assert 'll_session=' in respuesta.headers.get('Set-Cookie', '')


def test_login_credenciales_invalidas(client):
    mal_password = client.post('/api/auth/login', json={'email': 'admin@lingerieluxury.com', 'password': 'otra'})
    assert mal_password.status_code == 401

    inexistente = client.post('/api/auth/login', json={'email': 'nadie@demo.com', 'password': 'x'})
    assert inexistente.status_code == 401
    # Mismo mensaje en ambos casos: no revelamos si el email existe.
    assert mal_password.get_json()['error'] == inexistente.get_json()['error']

    vacio = client.post('/api/auth/login', json={'email': '', 'password': ''})
    assert vacio.status_code == 400

    sin_json = client.post('/api/auth/login', data='no es json', content_type='text/plain')
    assert sin_json.status_code == 400


def test_registro_y_perfil(app, client, monkeypatch):
    monkeypatch.setattr('services.correo_service.enviar_correo', lambda *args, **kwargs: None)
    registro = client.post(
        '/api/auth/register',
        json={'nombre': 'Lucía Pérez', 'email': 'Lucia@Demo.com', 'password': 'secreta123456'},
    )
    assert registro.status_code == 202
    assert 'token' not in registro.get_json()
    from models import TokenUnico, Usuario
    with app.app_context():
        nuevo = Usuario.query.filter_by(email='lucia@demo.com').first()
        assert nuevo is not None and nuevo.email_verificado_en is None
        token = TokenUnico.query.filter_by(usuario_id=nuevo.id, proposito='VERIFY_EMAIL').first()
        assert token and len(token.token_hash) == 64

    # Si el email quedó pendiente, se reenvía enlace sin confirmar si existe.
    repetido = client.post(
        '/api/auth/register',
        json={'nombre': 'Otra Lucía', 'email': 'lucia@demo.com', 'password': 'secreta123456'},
    )
    assert repetido.status_code == 202

    # Antes de verificar el correo no permite iniciar sesión.
    login = client.post('/api/auth/login', json={'email': 'lucia@demo.com', 'password': 'secreta123456'})
    assert login.status_code == 403


def test_registro_validaciones(client):
    casos = [
        {'nombre': 'A', 'email': 'a@b.com', 'password': 'secreta123'},
        {'nombre': 'Ana Ruiz', 'email': 'no-es-email', 'password': 'secreta123'},
        {'nombre': 'Ana Ruiz', 'email': 'ana@demo.com', 'password': '123'},
    ]
    for cuerpo in casos:
        respuesta = client.post('/api/auth/register', json=cuerpo)
        assert respuesta.status_code == 400, cuerpo
        assert 'error' in respuesta.get_json()


def test_login_requiere_verificar_email(app, client):
    from extensions import db
    from models import Usuario

    with app.app_context():
        usuario = Usuario.query.filter_by(email='cliente@demo.com').first()
        usuario.email_verificado_en = None
        db.session.commit()
    respuesta = client.post('/api/auth/login', json={'email': 'cliente@demo.com', 'password': 'cliente123'})
    assert respuesta.status_code == 403
    assert 'confirmá tu correo' in respuesta.get_json()['error'].lower()


def test_login_exige_2fa_admin(app, client, monkeypatch):
    codigos = []
    def capturar_correo(destinatario, asunto, texto, html=None):
        import re
        coincidencia = re.search(r'\b(\d{6})\b', texto)
        if coincidencia:
            codigos.append(coincidencia.group(1))
    monkeypatch.setattr('services.correo_service.enviar_correo', capturar_correo)
    app.config['MFA_ENFORCE_ADMINS'] = True
    respuesta = client.post('/api/auth/login', json={'email': 'admin@lingerieluxury.com', 'password': 'admin123'})
    assert respuesta.status_code == 403
    assert respuesta.get_json()['mfa_requerido'] is True
    assert respuesta.get_json()['metodo_mfa'] == 'email'
    assert len(codigos) == 1

    correcto = client.post(
        '/api/auth/mfa/verify-login',
        json={'email': 'admin@lingerieluxury.com', 'codigo': codigos[0]},
    )
    assert correcto.status_code == 200
    assert correcto.get_json()['usuario']['rol'] == 'ADMIN'


def test_login_usa_cookie_http_only_y_revoca_sesion(app, client):
    from extensions import db
    from models import Usuario

    respuesta = client.post('/api/auth/login', json={'email': 'cliente@demo.com', 'password': 'cliente123'})
    assert respuesta.status_code == 200
    cookie = respuesta.headers['Set-Cookie']
    assert 'HttpOnly' in cookie and 'SameSite=Lax' in cookie
    assert 'token' not in respuesta.get_json()
    token = cookie.split(';', 1)[0].split('=', 1)[1]
    assert client.get('/api/auth/me', headers={'Authorization': f'Bearer {token}'}).status_code == 200
    with app.app_context():
        usuario = Usuario.query.filter_by(email='cliente@demo.com').first()
        usuario.sesion_version += 1
        db.session.commit()
    assert client.get('/api/auth/me', headers={'Authorization': f'Bearer {token}'}).status_code == 401


def test_mfa_totp_y_codigo_respaldo_unico(app):
    import pyotp
    from extensions import db
    from models import Usuario
    from services.auth_security_service import codigos_respaldo, consumir_codigo_respaldo, verificar_totp, _cifrar_secreto

    with app.app_context():
        usuario = Usuario.query.filter_by(email='admin@lingerieluxury.com').first()
        secreto = pyotp.random_base32()
        usuario.mfa_secreto = _cifrar_secreto(secreto)
        usuario.mfa_habilitado = True
        codigos, hashes = codigos_respaldo()
        usuario.mfa_backup_hashes = hashes
        db.session.commit()
        assert verificar_totp(usuario.mfa_secreto, pyotp.TOTP(secreto).now())
        assert consumir_codigo_respaldo(usuario, codigos[0])
        assert not consumir_codigo_respaldo(usuario, codigos[0])


def test_verificacion_email_token_unico(app, client):
    from datetime import datetime, timedelta, timezone
    from extensions import db
    from models import TokenUnico, Usuario
    from services.auth_security_service import _hash

    with app.app_context():
        usuario = Usuario(nombre='Nueva', email='nueva@example.com', password='hash', rol='CLIENTE', activo=True)
        db.session.add(usuario)
        db.session.flush()
        token_crudo = 'x' * 43
        db.session.add(TokenUnico(usuario_id=usuario.id, token_hash=_hash(token_crudo), proposito='VERIFY_EMAIL', expira_en=datetime.now(timezone.utc) + timedelta(hours=1)))
        db.session.commit()
    respuesta = client.post('/api/auth/verify-email', json={'token': token_crudo})
    assert respuesta.status_code == 200
    with app.app_context():
        usuario = Usuario.query.filter_by(email='nueva@example.com').first()
        assert usuario.email_verificado_en is not None
        assert TokenUnico.query.filter_by(usuario_id=usuario.id, proposito='VERIFY_EMAIL').count() == 0
    assert client.post('/api/auth/verify-email', json={'token': token_crudo}).status_code == 400


def test_perfil_requiere_token(client):
    sin_token = client.get('/api/auth/me')
    assert sin_token.status_code == 401

    token_invalido = client.get('/api/auth/me', headers={'Authorization': 'Bearer token.falso.aca'})
    assert token_invalido.status_code == 401

    sin_bearer = client.get('/api/auth/me', headers={'Authorization': 'abc'})
    assert sin_bearer.status_code == 401


def test_cuenta_inactiva_no_puede_ingresar(app, client):
    from extensions import db
    from models import Usuario

    with app.app_context():
        usuario = Usuario.query.filter_by(email='cliente@demo.com').first()
        usuario.activo = False
        db.session.commit()

    login = client.post('/api/auth/login', json={'email': 'cliente@demo.com', 'password': 'cliente123'})
    assert login.status_code == 403
    assert 'desactivada' in login.get_json()['error'].lower()
