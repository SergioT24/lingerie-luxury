"""Rutas públicas: salud, catálogo, filtros, banners y archivos /media."""
from pathlib import Path


def test_salud(client):
    respuesta = client.get('/api/salud')
    assert respuesta.status_code == 200
    assert respuesta.get_json()['estado'] == 'ok'


def test_categorias_ordenadas(client):
    respuesta = client.get('/api/categorias')
    assert respuesta.status_code == 200
    categorias = respuesta.get_json()['categorias']
    assert len(categorias) == 6
    assert [c['orden'] for c in categorias] == [1, 2, 3, 4, 5, 6]
    assert categorias[0]['slug'] == 'conjuntos'
    assert categorias[0]['imagen'] == '/media/categorias/conjuntos.svg'


def test_productos_y_forma_json(client):
    respuesta = client.get('/api/productos')
    assert respuesta.status_code == 200
    productos = respuesta.get_json()['productos']
    assert len(productos) == 12

    primero = productos[0]
    for campo in (
        'id', 'nombre', 'slug', 'sku', 'categoria', 'categoria_id', 'precio', 'precio_anterior',
        'en_oferta', 'descripcion_corta', 'descripcion', 'destacado', 'nuevo', 'activo',
        'imagen_principal', 'imagen_hover', 'imagenes', 'colores', 'talles', 'variantes',
    ):
        assert campo in primero, f'falta {campo}'

    assert isinstance(primero['precio'], (int, float))
    assert primero['imagen_principal'].startswith('/media/productos/')
    assert primero['imagen_principal'] != primero['imagen_hover']
    assert primero['en_oferta'] is True  # Conjunto Encaje Noir tiene precio_anterior
    assert primero['imagenes'][0]['es_principal'] is True
    assert primero['imagenes'][0]['url'].startswith('/media/')
    assert all(v['stock'] >= 0 for v in primero['variantes'])
    assert {'nombre', 'hex'} == set(primero['colores'][0])


def test_filtros_productos(client):
    por_categoria = client.get('/api/productos?categoria=conjuntos').get_json()['productos']
    assert len(por_categoria) == 2
    assert {p['slug'] for p in por_categoria} == {'conjunto-encaje-noir', 'conjunto-saten-aurora'}

    assert len(client.get('/api/productos?categoria=todo').get_json()['productos']) == 12

    outlet = client.get('/api/productos?outlet=true').get_json()['productos']
    assert outlet and all(p['en_oferta'] for p in outlet)

    nuevos = client.get('/api/productos?nuevo=true').get_json()['productos']
    assert nuevos and all(p['nuevo'] for p in nuevos)

    destacados = client.get('/api/productos?destacado=true').get_json()['productos']
    assert destacados and all(p['destacado'] for p in destacados)

    busqueda = client.get('/api/productos', query_string={'q': 'satén'}).get_json()['productos']
    slugs = {p['slug'] for p in busqueda}
    assert 'conjunto-saten-aurora' in slugs and 'pijama-saten-champagne' in slugs

    # Busca también por nombre de categoría.
    por_categoria_texto = client.get('/api/productos', query_string={'q': 'pijamas'}).get_json()['productos']
    assert {p['slug'] for p in por_categoria_texto} == {'pijama-saten-champagne', 'pijama-algodon-perla'}

    por_sku = client.get('/api/productos?q=LL-BOM-001').get_json()['productos']
    assert [p['slug'] for p in por_sku] == ['bombacha-encaje-noir']

    assert client.get('/api/productos?categoria=inexistente').get_json()['productos'] == []


def test_detalle_producto(client):
    respuesta = client.get('/api/productos/conjunto-encaje-noir')
    assert respuesta.status_code == 200
    producto = respuesta.get_json()['producto']
    assert producto['nombre'] == 'Conjunto Encaje Noir'
    assert producto['categoria']['slug'] == 'conjuntos'
    assert len(producto['imagenes']) == 3

    no_existe = client.get('/api/productos/no-existe')
    assert no_existe.status_code == 404
    assert 'error' in no_existe.get_json()


def test_banners(client):
    todos = client.get('/api/banners').get_json()['banners']
    assert len(todos) == 4

    hero = client.get('/api/banners?ubicacion=home_hero').get_json()['banners']
    assert [b['orden'] for b in hero] == [1, 2]
    assert hero[0]['imagen_desktop'] == '/media/banners/hero-01-desktop.svg'
    assert hero[0]['imagen_mobile'] == '/media/banners/hero-01-mobile.svg'

    editorial = client.get('/api/banners?ubicacion=home_editorial').get_json()['banners']
    assert len(editorial) == 1
    # Si el banner no tiene imagen mobile propia, se usa la de escritorio.
    assert editorial[0]['imagen_mobile'] == editorial[0]['imagen_desktop']

    assert client.get('/api/banners?ubicacion=otra').get_json()['banners'] == []


def test_archivos_media(app, client):
    respuesta = client.get('/media/categorias/conjuntos.svg')
    assert respuesta.status_code == 200
    assert 'svg' in respuesta.content_type
    respuesta.close()

    producto_media = client.get('/media/productos/conjunto-encaje-noir/01-principal.svg')
    assert producto_media.status_code == 200
    producto_media.close()

    faltante = client.get('/media/productos/no-existe.webp')
    assert faltante.status_code == 404
    assert faltante.get_json() == {'error': 'No encontramos ese archivo.'}

    # No se puede salir de la carpeta media.
    traversal = client.get('/media/../.env')
    assert traversal.status_code == 404
    traversal.close()


def test_ruta_api_inexistente_es_json(client):
    respuesta = client.get('/api/no-existe')
    assert respuesta.status_code == 404
    assert respuesta.is_json
    assert 'error' in respuesta.get_json()


def test_cors_permite_origenes_configurados(client):
    respuesta = client.get('/api/salud', headers={'Origin': 'http://localhost:5173'})
    assert respuesta.headers.get('Access-Control-Allow-Origin') == 'http://localhost:5173'

    preflight = client.options(
        '/api/admin/productos',
        headers={
            'Origin': 'http://localhost:5173',
            'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'Authorization, Content-Type',
        },
    )
    assert preflight.status_code == 200
    assert 'POST' in preflight.headers.get('Access-Control-Allow-Methods', '')

    ajeno = client.get('/api/salud', headers={'Origin': 'https://sitio-ajeno.com'})
    assert ajeno.headers.get('Access-Control-Allow-Origin') is None
