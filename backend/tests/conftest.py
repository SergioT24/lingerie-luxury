"""Configuración común de los tests: app Flask aislada (SQLite temporal + media temporal).

Los tests NO tocan la base PostgreSQL real ni backend/media: todo vive en tmp_path.
"""
import json
from cryptography.fernet import Fernet
from decimal import Decimal

import pytest

from app import create_app
from extensions import db
from models import Banner, Categoria, Pedido, PedidoItem, Producto, ProductoImagen, Usuario, Variante
from seed import (
    PEDIDOS_DEMO,
    sembrar_banners,
    sembrar_categorias,
    sembrar_pedidos_demo,
    sembrar_productos,
    sembrar_usuarios,
)
from werkzeug.security import generate_password_hash


@pytest.fixture()
def app(tmp_path):
    application = create_app(
        {
            'TESTING': True,
            'SQLALCHEMY_DATABASE_URI': f"sqlite:///{(tmp_path / 'test.db').as_posix()}",
            'MEDIA_DIR': str(tmp_path / 'media'),
            'SECRET_KEY': 'clave-de-prueba-solo-para-tests-de-32-o-mas-caracteres',
            'FRONTEND_ORIGINS': ['http://localhost:5173'],
            'MFA_ENFORCE_ADMINS': False,
            'AUTH_RATE_LIMIT': 100,
            'JWT_EXPIRACION_MINUTOS': 60,
            'JWT_ISSUER': 'test-issuer',
            'JWT_AUDIENCE': 'test-audience',
            'SESSION_COOKIE_SECURE': False,
            'SMTP_HOST': '',
            'SMTP_FROM_EMAIL': '',
            'FERNET_KEY': Fernet.generate_key().decode('ascii'),
        }
    )
    catalogo_path = application.config['CATALOGO_DEMO']
    seed_assets = application.config['SEED_ASSETS_DIR']

    with application.app_context():
        db.create_all()
        catalogo = json.loads(open(catalogo_path, encoding='utf-8').read())
        usuarios, *_ = sembrar_usuarios()
        for usuario in usuarios.values():
            from datetime import datetime, timezone
            usuario.email_verificado_en = datetime.now(timezone.utc)
            contrasenas_demo = {'admin@lingerieluxury.com': 'admin123', 'cliente@demo.com': 'cliente123', 'sofia.fernandez@email.com': 'sofia123'}
            if usuario.email in contrasenas_demo:
                usuario.password = generate_password_hash(contrasenas_demo[usuario.email], method='scrypt:32768:8:1')
        db.session.flush()
        categorias, *_ = sembrar_categorias(catalogo, seed_assets, application.config['MEDIA_DIR'])
        productos, *_ = sembrar_productos(catalogo, categorias, seed_assets, application.config['MEDIA_DIR'])
        sembrar_banners(catalogo, seed_assets, application.config['MEDIA_DIR'])
        sembrar_pedidos_demo(application, usuarios, productos)
        db.session.commit()

    yield application

    with application.app_context():
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def catalogo(app):
    return json.loads(open(app.config['CATALOGO_DEMO'], encoding='utf-8').read())


def _login(client, email, password):
    respuesta = client.post('/api/auth/login', json={'email': email, 'password': password})
    assert respuesta.status_code == 200, respuesta.get_json()
    return respuesta.headers.get('Set-Cookie', '').split(';', 1)[0].split('=', 1)[1]


@pytest.fixture()
def admin_headers(client):
    return {'Authorization': f"Bearer {_login(client, 'admin@lingerieluxury.com', 'admin123')}", 'Origin': 'http://localhost:5173'}


@pytest.fixture()
def cliente_headers(client):
    return {'Authorization': f"Bearer {_login(client, 'cliente@demo.com', 'cliente123')}", 'Origin': 'http://localhost:5173'}


def payload_producto_nuevo(categorias, **cambios):
    datos = {
        'nombre': 'Conjunto Encaje Luna',
        'categoria_id': categorias[0]['id'],
        'precio': 45500,
        'precio_anterior': 52000,
        'descripcion_corta': 'Conjunto de encaje con detalle de lazo.',
        'descripcion': 'Descripción de prueba.',
        'destacado': True,
        'nuevo': True,
        'activo': True,
        'variantes': [
            {'talle': 'S', 'color': 'Negro', 'color_hex': '#1c1917', 'stock': 3},
            {'talle': 'M', 'color': 'Negro', 'color_hex': '#1c1917', 'stock': 2},
        ],
    }
    datos.update(cambios)
    return datos


def png_de_prueba(ancho=40, alto=50, color=(180, 90, 110)):
    from io import BytesIO

    from PIL import Image

    buffer = BytesIO()
    Image.new('RGB', (ancho, alto), color).save(buffer, format='PNG')
    return buffer.getvalue()
