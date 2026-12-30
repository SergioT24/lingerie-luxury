"""Punto de entrada del backend de Lingerie Luxury (Flask + PostgreSQL).

Comandos habituales (desde la carpeta backend/ con el venv activado):
    flask --app app db upgrade          # aplica las migraciones
    python seed.py                      # carga los datos de ejemplo
    python app.py                       # levanta la API en http://127.0.0.1:5000
    flask --app app run --debug         # alternativa con el CLI de Flask
"""
import mimetypes
import os
import re
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory
from werkzeug.exceptions import HTTPException

import models  # noqa: F401  (registra todos los modelos antes de init_app / migraciones)
from config import Config
from extensions import cors, db, migrate

# En algunos Windows el registro de tipos MIME no conoce WebP/AVIF y /media los serviría
# como application/octet-stream. Los registramos para que viajen con su Content-Type correcto.
mimetypes.add_type('image/webp', '.webp')
mimetypes.add_type('image/avif', '.avif')


def _origenes_cors(app):
    """Orígenes permitidos: los del .env + localhost en cualquier puerto (Vite cambia de puerto si está ocupado)."""
    origenes = list(app.config.get('FRONTEND_ORIGINS') or [])
    if app.config.get('APP_ENV') != 'production':
        origenes.append(re.compile(r'^https?://(localhost|127\.0\.0\.1)(:\d+)?$'))
    return origenes


def create_app(configuracion=None):
    """Fábrica de la aplicación. `configuracion` (dict) pisa valores para tests."""
    app = Flask(__name__)
    app.config.from_object(Config)
    if configuracion:
        app.config.update(configuracion)
    if app.config.get('APP_ENV') == 'production':
        app.config['SESSION_COOKIE_SECURE'] = True

    if app.config.get('APP_ENV') == 'production':
        clave = app.config.get('SECRET_KEY') or ''
        if len(clave) < 32 or clave == 'dev-cambiar-esta-clave-en-produccion' or clave.startswith('CAMBIAR_POR_'):
            raise RuntimeError('En producción, SECRET_KEY debe tener al menos 32 caracteres aleatorios.')
        if not app.config.get('SESSION_COOKIE_SECURE'):
            raise RuntimeError('En producción, SESSION_COOKIE_SECURE debe estar activado (HTTPS).')
        if not app.config.get('FRONTEND_ORIGINS'):
            raise RuntimeError('Configurá FRONTEND_ORIGINS explícitamente en producción.')
        if not all((app.config.get('SMTP_HOST'), app.config.get('SMTP_FROM_EMAIL'), app.config.get('PUBLIC_APP_URL', '').startswith('https://'))):
            raise RuntimeError('Producción requiere SMTP y PUBLIC_APP_URL con HTTPS para verificar cuentas.')
        if app.config.get('JWT_EXPIRACION_MINUTOS', 60) > 60:
            raise RuntimeError('JWT_EXPIRACION_MINUTOS no puede superar 60 minutos.')
        try:
            from cryptography.fernet import Fernet
            Fernet(app.config.get('FERNET_KEY', '').encode('ascii'))
        except Exception as exc:
            raise RuntimeError('Producción requiere una FERNET_KEY válida para cifrar los secretos MFA.') from exc

    # Los JSON salen con acentos reales (Categoría, Corpiño) en lugar de \u00ed.
    app.json.ensure_ascii = False

    if not app.config.get('SQLALCHEMY_DATABASE_URI'):
        raise RuntimeError(
            'Falta DATABASE_URL. Copiá backend/.env.example a backend/.env y completá la conexión a PostgreSQL.'
        )
    if not app.config.get('SECRET_KEY'):
        raise RuntimeError('Falta SECRET_KEY en backend/.env.')
    if app.config.get('APP_ENV') == 'production' and len(app.config['SECRET_KEY']) < 32:
        raise RuntimeError('SECRET_KEY debe tener al menos 32 caracteres en producción.')

    # Carpeta de medios (imágenes subidas y las de ejemplo copiadas por seed.py).
    media_dir = Path(app.config['MEDIA_DIR'])
    for subcarpeta in ('', 'productos', 'categorias', 'banners'):
        (media_dir / subcarpeta).mkdir(parents=True, exist_ok=True)
    app.config['MEDIA_DIR'] = str(media_dir.resolve())

    # Extensiones.
    db.init_app(app)
    migrate.init_app(app, db)
    origenes = _origenes_cors(app)
    cors.init_app(
        app,
        resources={
            r'/api/*': {'origins': origenes},
            r'/media/*': {'origins': origenes},
        },
        supports_credentials=True,
        vary_header=True,
        allow_headers=['Content-Type', 'Authorization', 'X-Requested-With'],
        methods=['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    )

    # Blueprints (rutas).
    from routes.admin_routes import admin_bp
    from routes.auth_routes import auth_bp
    from routes.pedidos_routes import pedidos_bp
    from routes.public_routes import public_bp

    app.register_blueprint(public_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(pedidos_bp)
    app.register_blueprint(admin_bp)

    # ------------------------------------------------------------------
    # Rutas base
    # ------------------------------------------------------------------

    @app.get('/api/salud')
    def salud():
        """Chequeo rápido de que la API está arriba."""
        respuesta = jsonify({'estado': 'ok', 'servicio': 'Lingerie Luxury API'})
        respuesta.headers['Cache-Control'] = 'no-store'
        return respuesta

    @app.get('/media/<path:ruta>')
    def archivos_media(ruta):
        """Sirve las imágenes guardadas en backend/media (send_from_directory impide salir de la carpeta)."""
        return send_from_directory(app.config['MEDIA_DIR'], ruta, max_age=3600, conditional=True)

    @app.after_request
    def cabeceras_seguridad(respuesta):
        """Cabeceras defensivas; CSP se limita a la API para no romper el frontend de desarrollo."""
        respuesta.headers.setdefault('X-Content-Type-Options', 'nosniff')
        respuesta.headers.setdefault('X-Frame-Options', 'DENY')
        respuesta.headers.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
        respuesta.headers.setdefault('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
        if request.path.startswith('/api/'):
            respuesta.headers.setdefault('Cache-Control', 'no-store')
        if app.config.get('APP_ENV') == 'production':
            respuesta.headers.setdefault('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
        if request.path.startswith('/admin/seguridad') or request.path.startswith('/verificar-email') or request.path.startswith('/restablecer-contrasena'):
            respuesta.headers['Referrer-Policy'] = 'no-referrer'
            respuesta.headers['Cache-Control'] = 'no-store'
        return respuesta

    # ------------------------------------------------------------------
    # Errores siempre en JSON (el frontend lee data.error)
    # ------------------------------------------------------------------

    @app.errorhandler(404)
    def no_encontrado(_error):
        if request.path.startswith('/media/'):
            return jsonify({'error': 'No encontramos ese archivo.'}), 404
        return jsonify({'error': 'No encontramos ese recurso.'}), 404

    @app.errorhandler(405)
    def metodo_no_permitido(_error):
        return jsonify({'error': 'Método no permitido para esta dirección.'}), 405

    @app.errorhandler(413)
    def archivo_demasiado_grande(_error):
        maximo_mb = max(1, int(app.config.get('MAX_CONTENT_LENGTH') or 0) // (1024 * 1024))
        return jsonify({'error': f'El archivo es demasiado grande. El máximo permitido es {maximo_mb} MB.'}), 413

    @app.errorhandler(Exception)
    def error_inesperado(error):
        if isinstance(error, HTTPException):
            return jsonify({'error': error.description or 'Error en la solicitud.'}), error.code or 500
        db.session.rollback()
        app.logger.exception('Error no controlado en %s %s', request.method, request.path)
        if request.path.startswith('/api/auth/'):
            return jsonify({'error': 'No pudimos completar la solicitud. Revisá la configuración del servicio y probá nuevamente.'}), 503
        return jsonify({'error': 'Ocurrió un error inesperado. Intentá nuevamente en unos minutos.'}), 500

    return app


app = create_app()


if __name__ == '__main__':
    puerto = int(os.getenv('PORT', '5000'))
    debug = os.getenv('FLASK_DEBUG', 'true').strip().lower() in ('1', 'true', 'si', 'sí', 'on')
    # host 127.0.0.1 = solo accesible desde esta PC (lo normal en desarrollo).
    app.run(host='127.0.0.1', port=puerto, debug=debug)
