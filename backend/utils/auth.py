"""Autenticación con JWT: generación de tokens y decoradores de rutas.

Uso en rutas:
    @token_required                 -> recibe `usuario` como primer argumento
    @admin_required                 -> igual, pero solo rol ADMIN (403 si no)
"""
from datetime import datetime, timedelta, timezone
from functools import wraps
import secrets

import jwt
from flask import current_app, g, jsonify, request

from extensions import db
from models import Usuario
from utils.serializers import serializar_usuario


def generar_token(usuario):
    ahora = datetime.now(timezone.utc)
    payload = {
        'user_id': usuario.id,
        'session_version': usuario.sesion_version,
        'jti': secrets.token_urlsafe(16),
        'iss': current_app.config.get('JWT_ISSUER', 'lingerie-luxury'),
        'aud': current_app.config.get('JWT_AUDIENCE', 'lingerie-luxury-web'),
        'iat': ahora,
        'exp': ahora + timedelta(minutes=min(current_app.config['JWT_EXPIRACION_MINUTOS'], 60)),
    }
    return jwt.encode(payload, current_app.config['SECRET_KEY'], algorithm='HS256')


def responder_sesion(usuario, status=200):
    """Emite JWT solo como cookie HttpOnly/Secure, nunca en JSON ni en localStorage."""
    respuesta = jsonify({'usuario': serializar_usuario(usuario)})
    respuesta.set_cookie(
        current_app.config['SESSION_COOKIE_NAME'],
        generar_token(usuario),
        max_age=min(current_app.config['JWT_EXPIRACION_MINUTOS'], 60) * 60,
        httponly=True,
        secure=current_app.config['SESSION_COOKIE_SECURE'],
        samesite='Lax',
        path='/',
    )
    respuesta.headers['Cache-Control'] = 'no-store'
    respuesta.headers['Pragma'] = 'no-cache'
    return respuesta, status


def _usuario_desde_request():
    """Devuelve (usuario, None) si el token es válido; (None, mensaje) si no."""
    encabezado = request.headers.get('Authorization', '')
    partes = encabezado.split()
    cookie_token = request.cookies.get(current_app.config.get('SESSION_COOKIE_NAME', 'll_session'))
    if len(partes) == 2 and partes[0].lower() == 'bearer':
        token = partes[1]
    elif cookie_token and not request.headers.get('Authorization'):
        token = cookie_token
    else:
        return None, 'Tenés que iniciar sesión para continuar.'

    try:
        datos = jwt.decode(
            token,
            current_app.config['SECRET_KEY'],
            algorithms=['HS256'],
            issuer=current_app.config.get('JWT_ISSUER', 'lingerie-luxury'),
            audience=current_app.config.get('JWT_AUDIENCE', 'lingerie-luxury-web'),
            options={'require': ['exp', 'iat', 'jti', 'iss', 'aud', 'user_id', 'session_version']},
        )
    except jwt.ExpiredSignatureError:
        return None, 'Tu sesión expiró. Volvé a iniciar sesión.'
    except jwt.InvalidTokenError:
        return None, 'Token inválido.'

    usuario = db.session.get(Usuario, datos.get('user_id'))
    if not usuario:
        return None, 'El usuario de esta sesión ya no existe.'
    if datos.get('session_version') != usuario.sesion_version:
        return None, 'La sesión ya no es válida. Volvé a iniciar sesión.'
    if not usuario.activo:
        return None, 'Tu cuenta está desactivada. Escribinos para reactivarla.'
    g.usuario_autenticado = usuario
    return usuario, None


def usuario_actual_opcional():
    """Usuario autenticado (o None) sin cortar la request. Sirve para checkout de invitadas."""
    usuario, _error = _usuario_desde_request()
    return usuario


def token_required(f):
    @wraps(f)
    def decorada(*args, **kwargs):
        usuario, error = _usuario_desde_request()
        if error:
            return jsonify({'error': error}), 401
        if request.cookies.get(current_app.config.get('SESSION_COOKIE_NAME', 'll_session')) and request.method not in ('GET', 'HEAD', 'OPTIONS'):
            origen = request.headers.get('Origin')
            permitidos = current_app.config.get('FRONTEND_ORIGINS') or []
            origen_valido = origen in permitidos or (not current_app.config.get('TESTING') and origen is None)
            if origen and not origen_valido:
                return jsonify({'error': 'Solicitud de origen no permitido.'}), 403
        return f(usuario, *args, **kwargs)

    return decorada


def role_required(*roles):
    """Exige sesión iniciada y que el rol del usuario esté en `roles`."""

    def decorador(f):
        @wraps(f)
        def decorada(*args, **kwargs):
            usuario, error = _usuario_desde_request()
            if error:
                return jsonify({'error': error}), 401
            if request.cookies.get(current_app.config.get('SESSION_COOKIE_NAME', 'll_session')) and request.method not in ('GET', 'HEAD', 'OPTIONS'):
                origen = request.headers.get('Origin')
                permitidos = current_app.config.get('FRONTEND_ORIGINS') or []
                origen_valido = origen in permitidos or (not current_app.config.get('TESTING') and origen is None)
                if origen and not origen_valido:
                    return jsonify({'error': 'Solicitud de origen no permitido.'}), 403
            if usuario.rol not in roles:
                return jsonify({'error': 'No tenés permisos para realizar esta acción.'}), 403
            return f(usuario, *args, **kwargs)

        return decorada

    return decorador


# Decorador listo para usar: @admin_required
admin_required = role_required('ADMIN')
