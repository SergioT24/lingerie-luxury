"""Configuración del backend de Lingerie Luxury.

Lee las variables del archivo `.env` (misma carpeta que app.py) y deja valores
por defecto pensados para desarrollo local.
"""
import os
import warnings
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / '.env')

_CLAVE_POR_DEFECTO = 'dev-cambiar-esta-clave-en-produccion'
if os.getenv('SECRET_KEY') == _CLAVE_POR_DEFECTO or (os.getenv('SECRET_KEY') or '').startswith('CAMBIAR_POR_'):
    warnings.warn('SECRET_KEY usa la clave de desarrollo. Configurá una clave aleatoria antes de publicar.', RuntimeWarning)


def _lista(valor: str):
    return [item.strip() for item in (valor or '').split(',') if item.strip()]


class Config:
    # --- Seguridad ---
    # En producción SIEMPRE definí SECRET_KEY en el .env (texto largo y aleatorio).
    SECRET_KEY = os.getenv('SECRET_KEY') or 'dev-cambiar-esta-clave-en-produccion'
    JWT_EXPIRACION_MINUTOS = int(
        os.getenv('JWT_EXPIRACION_MINUTOS') or str(int(os.getenv('JWT_EXPIRACION_HORAS', '24')) * 60)
    )
    JWT_ISSUER = os.getenv('JWT_ISSUER', 'lingerie-luxury')
    JWT_AUDIENCE = os.getenv('JWT_AUDIENCE', 'lingerie-luxury-web')
    APP_ENV = os.getenv('APP_ENV', 'development').strip().lower()
    PUBLIC_APP_URL = os.getenv('PUBLIC_APP_URL', 'http://localhost:5173').rstrip('/')
    MFA_ENFORCE_ADMINS = os.getenv('MFA_ENFORCE_ADMINS', 'false').strip().lower() in ('1', 'true', 'yes', 'si')
    AUTH_RATE_LIMIT = int(os.getenv('AUTH_RATE_LIMIT', '8'))
    AUTH_RATE_WINDOW_SECONDS = int(os.getenv('AUTH_RATE_WINDOW_SECONDS', '900'))
    SMTP_HOST = os.getenv('SMTP_HOST', '')
    SMTP_PORT = int(os.getenv('SMTP_PORT', '587'))
    SMTP_USERNAME = os.getenv('SMTP_USERNAME', '')
    SMTP_PASSWORD = os.getenv('SMTP_PASSWORD', '')
    SMTP_FROM_EMAIL = os.getenv('SMTP_FROM_EMAIL', '')
    SMTP_USE_TLS = os.getenv('SMTP_USE_TLS', 'true').strip().lower() in ('1', 'true', 'yes', 'si')
    WHATSAPP_PROVIDER = os.getenv('WHATSAPP_PROVIDER', '').strip().lower()
    WHATSAPP_DESTINO = os.getenv('WHATSAPP_DESTINO', '5491150157955').strip()
    WHATSAPP_PHONE_NUMBER_ID = os.getenv('WHATSAPP_PHONE_NUMBER_ID', '').strip()
    WHATSAPP_ACCESS_TOKEN = os.getenv('WHATSAPP_ACCESS_TOKEN', '')
    WHATSAPP_API_VERSION = os.getenv('WHATSAPP_API_VERSION', 'v22.0').strip()
    TWILIO_ACCOUNT_SID = os.getenv('TWILIO_ACCOUNT_SID', '')
    TWILIO_AUTH_TOKEN = os.getenv('TWILIO_AUTH_TOKEN', '')
    TWILIO_WHATSAPP_FROM = os.getenv('TWILIO_WHATSAPP_FROM', '').strip()
    TOTP_ISSUER = os.getenv('TOTP_ISSUER', 'Lingerie Luxury')
    GOOGLE_CLIENT_ID = os.getenv('GOOGLE_CLIENT_ID', '541953160395-r4p63qmat0sku0utm2pp1ppjnohu83f5.apps.googleusercontent.com')
    GOOGLE_ADMIN_EMAILS = _lista(os.getenv('GOOGLE_ADMIN_EMAILS', 'tojosergiodaniel@gmail.com'))
    FERNET_KEY = os.getenv('FERNET_KEY', '')
    PREFERRED_URL_SCHEME = os.getenv('PREFERRED_URL_SCHEME', 'https' if os.getenv('APP_ENV') == 'production' else 'http')
    SESSION_COOKIE_SECURE = os.getenv('SESSION_COOKIE_SECURE', 'true').strip().lower() in ('1', 'true', 'yes', 'si')
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = 'Lax'
    SESSION_COOKIE_NAME = 'll_session'
    MAX_CONTENT_LENGTH = 10 * 1024 * 1024
    JSON_SORT_KEYS = False
    PASSWORD_HASH_METHOD = os.getenv('PASSWORD_HASH_METHOD', 'scrypt:32768:8:1')

    # --- Base de datos ---
    SQLALCHEMY_DATABASE_URI = os.getenv('DATABASE_URL', '')
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {'pool_pre_ping': True}

    # --- Archivos y medios ---
    MEDIA_DIR = os.getenv('MEDIA_DIR') or str(BASE_DIR / 'media')
    SEED_ASSETS_DIR = str(BASE_DIR / 'seed_assets')
    CATALOGO_DEMO = str(BASE_DIR.parent / 'frontend' / 'src' / 'data' / 'catalogo.json')
    MAX_CONTENT_LENGTH = 10 * 1024 * 1024  # 10 MB por request (la imagen máxima es 8 MB)
    TAMANO_MAXIMO_IMAGEN = 8 * 1024 * 1024
    IMAGEN_LADO_MAXIMO = 1600
    IMAGEN_CALIDAD_WEBP = 82

    # --- CORS ---
    FRONTEND_ORIGINS = _lista(
        os.getenv(
            'FRONTEND_ORIGINS',
            'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173',
        )
    )

    # --- Reglas comerciales (las usa el servidor para calcular pedidos) ---
    MONTO_ENVIO_GRATIS = float(os.getenv('MONTO_ENVIO_GRATIS', '80000'))
    COSTO_ENVIO = float(os.getenv('COSTO_ENVIO', '6990'))
