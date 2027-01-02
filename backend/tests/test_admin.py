"""Panel de administración: permisos, productos, imágenes (subida/orden/principal/borrado) y pedidos."""
import json
from io import BytesIO
from pathlib import Path

import pytest
from PIL import Image

from conftest import payload_producto_nuevo, png_de_prueba


def _categorias(client):
    return client.get('/api/categorias').get_json()['categorias']


def _crear_producto(client, admin_headers, **cambios):
    datos = payload_producto_nuevo(_categorias(client), **cambios)
    respuesta = client.post('/api/admin/productos', json=datos, headers=admin_headers)
    return respuesta, datos


def _subir_imagen(client, headers, producto_id, datos_bytes=png_de_prueba(), nombre='foto.png', **form):
    data = {'archivo': (BytesIO(datos_bytes), nombre), **form}
    return client.post(
        f'/api/admin/productos/{producto_id}/imagenes',
        data=data,
        headers=headers,
        content_type='multipart/form-data',
    )


def _ruta_media(app, url):
    return Path(app.config['MEDIA_DIR']) / url.removeprefix('/media/')


# ---------------------------------------------------------------------------
# Permisos
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    ('metodo', 'ruta'),
    [
        ('get', '/api/admin/resumen'),
        ('get', '/api/admin/productos'),
        ('get', '/api/admin/productos/1'),
        ('post', '/api/admin/productos'),
        ('put', '/api/admin/productos/1'),
        ('delete', '/api/admin/productos/1'),
        ('post', '/api/admin/productos/1/imagenes'),
        ('put', '/api/admin/imagenes/1'),
        ('delete', '/api/admin/imagenes/1'),
        ('get', '/api/admin/pedidos'),
        ('put', '/api/admin/pedidos/1'),
        ('get', '/api/admin/usuarios'),
        ('patch', '/api/admin/usuarios/1'),
        ('delete', '/api/admin/usuarios/1'),
        ('get', '/api/admin/banners'),
        ('put', '/api/admin/banners/1'),
    ],
)
def test_admin_exige_sesion_y_rol(client, cliente_headers, metodo, ruta):
    sin_sesion = getattr(client, metodo)(ruta, json={})
    assert sin_sesion.status_code in (401, 403)

    como_cliente = getattr(client, metodo)(ruta, json={}, headers=cliente_headers)
    assert como_cliente.status_code == 403
    assert 'permisos' in como_cliente.get_json()['error'].lower()


def test_token_invalido_en_admin(client):
    respuesta = client.get('/api/admin/resumen', headers={'Authorization': 'Bearer roto'})
    assert respuesta.status_code == 401


# ---------------------------------------------------------------------------
# Resumen
# ---------------------------------------------------------------------------


def test_resumen(client, admin_headers, catalogo):
    respuesta = client.get('/api/admin/resumen', headers=admin_headers)
    assert respuesta.status_code == 200
    resumen = respuesta.get_json()['resumen']
    sin_stock = sum(1 for p in catalogo['productos'] for v in p['variantes'] if int(v['stock']) <= 0)
    productos_sin_stock = sum(
        1 for p in catalogo['productos']
        if any(int(v['stock']) <= 0 for v in p['variantes'])
    )
    assert resumen == {
        'productos_activos': 12,
        'productos_totales': 12,
        'categorias': 6,
        'pedidos_pendientes': 1,
        'pedidos_totales': 3,
        'usuarios': 4,
        'variantes_sin_stock': sin_stock,
        'productos_sin_stock': productos_sin_stock,
    }


def test_banners_admin_pueden_editarse(client, app, admin_headers):
    listado = client.get('/api/admin/banners', headers=admin_headers)
    assert listado.status_code == 200
    banners = listado.get_json()['banners']
    assert {banner['ubicacion'] for banner in banners} >= {'home_hero', 'home_editorial', 'home_outlet'}

    hero = next(banner for banner in banners if banner['ubicacion'] == 'home_hero')
    cambiado = client.put(
        f"/api/admin/banners/{hero['id']}",
        json={'titulo': 'Nueva temporada', 'texto_boton': 'Ver colección'},
        headers=admin_headers,
    )
    assert cambiado.status_code == 200
    assert cambiado.get_json()['banner']['titulo'] == 'Nueva temporada'

    con_imagen = client.put(
        f"/api/admin/banners/{hero['id']}",
        data={'imagen_desktop': (BytesIO(png_de_prueba(80, 100)), 'nuevo-hero.png')},
        headers=admin_headers,
        content_type='multipart/form-data',
    )
    assert con_imagen.status_code == 200


def test_control_usuarios(app, client, admin_headers):
    from models import Usuario

    with app.app_context():
        gmail = Usuario.query.filter_by(email='tojosergiodaniel@gmail.com').first()
        assert gmail is not None
        gmail_id = gmail.id

    listado = client.get('/api/admin/usuarios', headers=admin_headers)
    assert listado.status_code == 200
    assert any(usuario['email'] == 'tojosergiodaniel@gmail.com' and usuario['rol'] == 'ADMIN'
               for usuario in listado.get_json()['usuarios'])

    desactivado = client.patch(
        f'/api/admin/usuarios/{gmail_id}',
        json={'activo': False},
        headers=admin_headers,
    )
    assert desactivado.status_code == 200
    assert desactivado.get_json()['usuario']['activo'] is False

    eliminado = client.delete(f'/api/admin/usuarios/{gmail_id}', headers=admin_headers)
    assert eliminado.status_code == 200


# ---------------------------------------------------------------------------
# Productos
# ---------------------------------------------------------------------------


def test_listado_y_detalle_admin(client, admin_headers):
    lista = client.get('/api/admin/productos', headers=admin_headers).get_json()['productos']
    assert len(lista) == 12
    fila = next(p for p in lista if p['slug'] == 'conjunto-encaje-noir')
    assert fila['categoria'] == 'Conjuntos'
    assert fila['imagen_principal'].startswith('/media/')
    assert fila['stock_total'] == sum(v['stock'] for v in _detalle_publico(client, 'conjunto-encaje-noir')['variantes'])
    assert isinstance(fila['colores_sin_stock'], list)
    assert all(set(color) == {'nombre', 'hex'} for color in fila['colores_sin_stock'])
    publicas = _detalle_publico(client, 'conjunto-encaje-noir')['variantes']
    colores_esperados = {
        variante['color'] for variante in publicas if int(variante['stock']) <= 0
    }
    assert {color['nombre'] for color in fila['colores_sin_stock']} == colores_esperados

    detalle = client.get(f"/api/admin/productos/{fila['id']}", headers=admin_headers)
    assert detalle.status_code == 200
    producto = detalle.get_json()['producto']
    assert producto['categoria_id'] == producto['categoria']['id']
    assert producto['sku'] == 'LL-CON-001'
    assert len(producto['variantes']) == 6
    assert all('id' in v for v in producto['variantes'])
    assert [img['orden'] for img in producto['imagenes']] == [1, 2, 3]

    assert client.get('/api/admin/productos/99999', headers=admin_headers).status_code == 404


def _detalle_publico(client, slug):
    return client.get(f'/api/productos/{slug}').get_json()['producto']


def test_carga_masiva_crea_producto_por_imagen(client, admin_headers):
    categorias = _categorias(client)
    categoria = categorias[0]
    filas = [{
        'nombre': 'Conjunto carga masiva',
        'descripcion': 'Conjunto cargado desde una imagen',
        'precio': 45500,
        'stock': 3,
        'talle': 'M',
        'color': 'Negro',
    }]
    respuesta = client.post(
        '/api/admin/productos/carga-masiva',
        data={
            'categoria_id': str(categoria['id']),
            'productos': json.dumps(filas),
            'imagenes': (BytesIO(png_de_prueba()), 'conjunto-carga-masiva.png'),
        },
        headers=admin_headers,
        content_type='multipart/form-data',
    )
    assert respuesta.status_code == 201, respuesta.get_json()
    producto = respuesta.get_json()['productos'][0]
    assert producto['nombre'] == 'Conjunto carga masiva'
    assert producto['categoria']['id'] == categoria['id']
    assert producto['descripcion'] == 'Conjunto cargado desde una imagen'
    assert producto['variantes'][0]['stock'] == 3
    assert producto['imagenes'][0]['alt'] == 'Conjunto cargado desde una imagen'


def test_subcategorias_admin_y_producto(client, admin_headers):
    categorias = client.get('/api/admin/categorias', headers=admin_headers).get_json()['categorias']
    categoria = categorias[0]
    creada = client.post(
        f"/api/admin/categorias/{categoria['id']}/subcategorias",
        json={'nombre': 'Prueba masiva', 'slug': 'prueba-masiva', 'orden': 1, 'activo': True},
        headers=admin_headers,
    )
    assert creada.status_code == 201
    subcategoria = creada.get_json()['subcategoria']

    respuesta, datos = _crear_producto(client, admin_headers)
    assert respuesta.status_code == 201
    producto = respuesta.get_json()['producto']

    detalle = client.get(f"/api/admin/productos/{producto['id']}", headers=admin_headers).get_json()['producto']
    payload = {clave: detalle[clave] for clave in (
        'nombre', 'slug', 'sku', 'precio', 'precio_anterior', 'descripcion_corta',
        'descripcion', 'destacado', 'nuevo', 'activo', 'variantes',
    )}
    payload['categoria_id'] = detalle['categoria_id']
    payload['subcategoria_id'] = subcategoria['id']
    actualizado = client.put(
        f"/api/admin/productos/{producto['id']}",
        json=payload,
        headers=admin_headers,
    )
    assert actualizado.status_code == 200
    assert actualizado.get_json()['producto']['subcategoria']['id'] == subcategoria['id']

    filtrados = client.get(
        f"/api/admin/productos",
        headers=admin_headers,
    ).get_json()['productos']
    fila = next(item for item in filtrados if item['id'] == producto['id'])
    assert fila['subcategoria'] == 'Prueba masiva'


def test_alta_de_producto(client, admin_headers):
    respuesta, datos = _crear_producto(client, admin_headers)
    assert respuesta.status_code == 201, respuesta.get_json()
    producto = respuesta.get_json()['producto']

    assert producto['slug'] == 'conjunto-encaje-luna'  # generado desde el nombre
    assert producto['sku'].startswith('LL-') and len(producto['sku']) == 9  # generado
    assert producto['precio'] == 45500.0
    assert producto['en_oferta'] is True
    assert producto['imagen_principal'] is None
    assert producto['imagenes'] == []
    assert len(producto['variantes']) == 2
    assert producto['categoria']['slug'] == 'conjuntos'

    # Ya aparece en la tienda y en el resumen.
    publico = _detalle_publico(client, 'conjunto-encaje-luna')
    assert publico['nombre'] == 'Conjunto Encaje Luna'
    resumen = client.get('/api/admin/resumen', headers=admin_headers).get_json()['resumen']
    assert resumen['productos_activos'] == 13
    assert resumen['productos_totales'] == 13

    # Con SKU y slug explícitos (el SKU se guarda en mayúsculas).
    respuesta2, _ = _crear_producto(
        client, admin_headers, nombre='Body Otra Cosa', slug='body-otra-cosa', sku='ll-test-01', categoria_id=_categorias(client)[3]['id']
    )
    assert respuesta2.status_code == 201
    assert respuesta2.get_json()['producto']['sku'] == 'LL-TEST-01'


def test_alta_validaciones(client, admin_headers):
    categorias = _categorias(client)

    # Precio anterior menor o igual al precio de venta.
    for precio_anterior in (45000, 45500):
        respuesta, _ = _crear_producto(client, admin_headers, precio_anterior=precio_anterior)
        assert respuesta.status_code == 400
        assert 'precio_anterior' in respuesta.get_json()['errores']

    # Sin variantes / variantes inválidas / duplicadas.
    for variantes in (
        [],
        None,
        [{'talle': 'S', 'color': '', 'stock': 1}],
        [{'talle': 'S', 'color': 'Negro', 'stock': -1}],
        [{'talle': 'S', 'color': 'Negro', 'stock': 'mucho'}],
        [
            {'talle': 'S', 'color': 'Negro', 'stock': 1},
            {'talle': 's', 'color': 'negro', 'stock': 2},
        ],
    ):
        respuesta, _ = _crear_producto(client, admin_headers, variantes=variantes)
        assert respuesta.status_code == 400, variantes
        assert 'variantes' in respuesta.get_json()['errores']

    # Categoría inexistente, precio inválido, nombre vacío.
    respuesta, _ = _crear_producto(client, admin_headers, categoria_id=9999)
    assert respuesta.status_code == 400 and 'categoria_id' in respuesta.get_json()['errores']
    for precio in (0, -10, 'abc', None):
        respuesta, _ = _crear_producto(client, admin_headers, precio=precio)
        assert respuesta.status_code == 400 and 'precio' in respuesta.get_json()['errores']
    respuesta, _ = _crear_producto(client, admin_headers, precio=45500.25)
    assert respuesta.status_code == 400 and 'precio' in respuesta.get_json()['errores']
    respuesta, _ = _crear_producto(client, admin_headers, precio_anterior=52000.25)
    assert respuesta.status_code == 400 and 'precio_anterior' in respuesta.get_json()['errores']
    respuesta, _ = _crear_producto(client, admin_headers, nombre='   ')
    assert respuesta.status_code == 400 and 'nombre' in respuesta.get_json()['errores']

    # Slug repetido (de un producto existente del seed).
    respuesta, _ = _crear_producto(client, admin_headers, slug='conjunto-encaje-noir')
    assert respuesta.status_code == 400 and 'slug' in respuesta.get_json()['errores']

    # Slug con formato inválido.
    respuesta, _ = _crear_producto(client, admin_headers, slug='Con Espacios!')
    assert respuesta.status_code == 400 and 'slug' in respuesta.get_json()['errores']

    # SKU repetido.
    respuesta, _ = _crear_producto(client, admin_headers, sku='LL-CON-001')
    assert respuesta.status_code == 400 and 'sku' in respuesta.get_json()['errores']

    # Cuerpo que no es JSON.
    no_json = client.post('/api/admin/productos', data='x', content_type='text/plain', headers=admin_headers)
    assert no_json.status_code == 400

    # Nada de esto creó productos.
    lista = client.get('/api/admin/productos', headers=admin_headers).get_json()['productos']
    assert len(lista) == 12
    assert categorias  # usado


def test_precio_en_pesos_enteros(client, admin_headers):
    respuesta, _ = _crear_producto(client, admin_headers, precio=45500.5, precio_anterior=52000.5)
    assert respuesta.status_code == 400
    errores = respuesta.get_json()['errores']
    assert 'precio' in errores
    assert 'precio_anterior' in errores

    valida, _ = _crear_producto(client, admin_headers, precio=45500, precio_anterior=52000)
    assert valida.status_code == 201, valida.get_json()


def test_edicion_reemplaza_variantes(client, admin_headers):
    respuesta, _ = _crear_producto(client, admin_headers)
    producto = respuesta.get_json()['producto']
    ids_originales = {v['id'] for v in producto['variantes']}

    # Mismo talle/color (no debe chocar con la restricción única) + una variante nueva.
    detalle = client.get(f"/api/admin/productos/{producto['id']}", headers=admin_headers).get_json()['producto']
    payload = {
        'nombre': 'Conjunto Encaje Luna II',
        'slug': 'conjunto-encaje-luna',
        'sku': producto['sku'],
        'categoria_id': detalle['categoria_id'],
        'precio': 47000,
        'precio_anterior': None,
        'descripcion_corta': 'Actualizado',
        'descripcion': 'Nueva descripción',
        'destacado': False,
        'nuevo': False,
        'activo': True,
        'variantes': [
            {'talle': 'S', 'color': 'Negro', 'color_hex': '#000000', 'stock': 10},
            {'talle': 'L', 'color': 'Vino', 'color_hex': '#7d2340', 'stock': 4},
        ],
    }
    actualizado = client.put(f"/api/admin/productos/{producto['id']}", json=payload, headers=admin_headers)
    assert actualizado.status_code == 200, actualizado.get_json()
    nuevos = actualizado.get_json()['producto']
    assert nuevos['nombre'] == 'Conjunto Encaje Luna II'
    assert nuevos['precio'] == 47000.0
    assert nuevos['precio_anterior'] is None
    assert nuevos['en_oferta'] is False
    assert len(nuevos['variantes']) == 2
    assert {(v['talle'], v['color'], v['stock']) for v in nuevos['variantes']} == {
        ('S', 'Negro', 10),
        ('L', 'Vino', 4),
    }
    # Las variantes se reemplazaron: ya no está la combinación M/Negro que tenía el producto.
    assert ('M', 'Negro') not in {(v['talle'], v['color']) for v in nuevos['variantes']}
    assert ids_originales  # había variantes antes de editar

    # No existe -> 404.
    assert client.put('/api/admin/productos/99999', json=payload, headers=admin_headers).status_code == 404


def test_baja_logica_y_reactivacion(client, admin_headers):
    producto = next(p for p in client.get('/api/productos').get_json()['productos'] if p['slug'] == 'bata-encaje-bianca')
    detalle = client.get(f"/api/admin/productos/{producto['id']}", headers=admin_headers).get_json()['producto']

    baja = client.delete(f"/api/admin/productos/{producto['id']}", headers=admin_headers)
    assert baja.status_code == 200
    assert baja.get_json()['producto']['activo'] is False

    # Desaparece de la tienda pero sigue en el panel.
    assert client.get('/api/productos/bata-encaje-bianca').status_code == 404
    slugs_tienda = {p['slug'] for p in client.get('/api/productos').get_json()['productos']}
    assert 'bata-encaje-bianca' not in slugs_tienda
    fila = next(
        p for p in client.get('/api/admin/productos', headers=admin_headers).get_json()['productos'] if p['id'] == producto['id']
    )
    assert fila['activo'] is False

    # Reactivar = PUT con el detalle completo y activo=True.
    payload = {
        'nombre': detalle['nombre'],
        'slug': detalle['slug'],
        'sku': detalle['sku'],
        'categoria_id': detalle['categoria_id'],
        'precio': detalle['precio'],
        'precio_anterior': detalle['precio_anterior'],
        'descripcion_corta': detalle['descripcion_corta'],
        'descripcion': detalle['descripcion'],
        'destacado': detalle['destacado'],
        'nuevo': detalle['nuevo'],
        'activo': True,
        'variantes': detalle['variantes'],
    }
    reactivado = client.put(f"/api/admin/productos/{producto['id']}", json=payload, headers=admin_headers)
    assert reactivado.status_code == 200
    assert reactivado.get_json()['producto']['activo'] is True
    assert client.get('/api/productos/bata-encaje-bianca').status_code == 200

    assert client.delete('/api/admin/productos/99999', headers=admin_headers).status_code == 404


# ---------------------------------------------------------------------------
# Imágenes
# ---------------------------------------------------------------------------


def test_subir_imagenes_y_reglas_de_principal(client, app, admin_headers):
    producto = _crear_producto(client, admin_headers)[0].get_json()['producto']
    pid = producto['id']

    # Primera imagen: queda principal y en orden 1 aunque no se pida.
    primera = _subir_imagen(client, admin_headers, pid, alt_texto='Frente')
    assert primera.status_code == 201, primera.get_json()
    img1 = primera.get_json()['imagen']
    assert img1['es_principal'] is True
    assert img1['orden'] == 1
    assert img1['alt'] == 'Frente'
    assert img1['url'].startswith(f'/media/productos/{producto["slug"]}/')
    assert img1['url'].endswith('.webp')
    archivo1 = _ruta_media(app, img1['url'])
    assert archivo1.is_file()
    with Image.open(archivo1) as convertida:
        assert convertida.format == 'WEBP'
        assert convertida.size == (40, 50)
    assert archivo1.name != 'foto.png'  # nombre único (uuid)

    # Segunda imagen: no es principal; si no se manda alt usa el nombre del producto.
    segunda = _subir_imagen(client, admin_headers, pid, nombre='espalda.png')
    assert segunda.status_code == 201
    img2 = segunda.get_json()['imagen']
    assert img2['es_principal'] is False
    assert img2['orden'] == 2
    assert img2['alt'] == 'Conjunto Encaje Luna'

    # Tercera con es_principal=true: pasa a ser la principal y la anterior deja de serlo.
    tercera = _subir_imagen(client, admin_headers, pid, es_principal='true', alt_texto='Detalle')
    assert tercera.status_code == 201
    img3 = tercera.get_json()['imagen']
    assert img3['es_principal'] is True
    assert img3['orden'] == 3

    detalle = client.get(f'/api/admin/productos/{pid}', headers=admin_headers).get_json()['producto']
    assert [(i['id'], i['orden'], i['es_principal']) for i in detalle['imagenes']] == [
        (img1['id'], 1, False),
        (img2['id'], 2, False),
        (img3['id'], 3, True),
    ]
    assert detalle['imagen_principal'] == img3['url']
    assert detalle['imagen_hover'] == img1['url']
    # La tienda pública ve la misma ficha.
    assert _detalle_publico(client, producto['slug'])['imagen_principal'] == img3['url']


def test_subir_imagen_convierte_y_achica(client, app, admin_headers):
    producto = _crear_producto(client, admin_headers)[0].get_json()['producto']
    grande = png_de_prueba(2400, 1800, (20, 120, 200))
    respuesta = _subir_imagen(client, admin_headers, producto['id'], datos_bytes=grande, nombre='grande.png')
    assert respuesta.status_code == 201
    archivo = _ruta_media(app, respuesta.get_json()['imagen']['url'])
    with Image.open(archivo) as convertida:
        assert convertida.format == 'WEBP'
        assert max(convertida.size) == 1600
        assert convertida.size == (1600, 1200)  # mantiene proporción 4:3

    # PNG con transparencia (RGBA) también se convierte bien.
    buffer = BytesIO()
    Image.new('RGBA', (100, 125), (200, 100, 100, 128)).save(buffer, format='PNG')
    rgba = _subir_imagen(client, admin_headers, producto['id'], datos_bytes=buffer.getvalue(), nombre='rgba.png')
    assert rgba.status_code == 201
    with Image.open(_ruta_media(app, rgba.get_json()['imagen']['url'])) as convertida:
        assert convertida.format == 'WEBP'


def test_subir_imagen_errores(client, app, admin_headers):
    producto = _crear_producto(client, admin_headers)[0].get_json()['producto']
    pid = producto['id']

    # Extensión no permitida.
    r = _subir_imagen(client, admin_headers, pid, datos_bytes=b'hola', nombre='archivo.txt')
    assert r.status_code == 400 and 'formato' in r.get_json()['error'].lower()

    # Extensión permitida pero contenido corrupto.
    r = _subir_imagen(client, admin_headers, pid, datos_bytes=b'esto no es un png', nombre='roto.png')
    assert r.status_code == 400 and 'imagen válida' in r.get_json()['error']

    # Sin archivo.
    r = client.post(
        f'/api/admin/productos/{pid}/imagenes',
        data={'alt_texto': 'sin archivo'},
        headers=admin_headers,
        content_type='multipart/form-data',
    )
    assert r.status_code == 400

    # Producto inexistente.
    r = _subir_imagen(client, admin_headers, 99999)
    assert r.status_code == 404

    # Pedido demasiado grande (413 en JSON).
    maximo_original = app.config['MAX_CONTENT_LENGTH']
    app.config['MAX_CONTENT_LENGTH'] = 600
    try:
        r = _subir_imagen(client, admin_headers, pid, datos_bytes=b'x' * 2000, nombre='grande.png')
        assert r.status_code == 413
        assert r.is_json and 'error' in r.get_json()
    finally:
        app.config['MAX_CONTENT_LENGTH'] = maximo_original

    # Ninguna de las fallas dejó imágenes ni archivos en la carpeta del producto.
    detalle = client.get(f'/api/admin/productos/{pid}', headers=admin_headers).get_json()['producto']
    assert detalle['imagenes'] == []
    carpeta = Path(app.config['MEDIA_DIR']) / 'productos' / producto['slug']
    assert not any(carpeta.glob('*')) if carpeta.exists() else True


def test_ordenar_alt_y_principal_de_imagenes(client, admin_headers):
    producto = _crear_producto(client, admin_headers)[0].get_json()['producto']
    pid = producto['id']
    img1 = _subir_imagen(client, admin_headers, pid).get_json()['imagen']
    img2 = _subir_imagen(client, admin_headers, pid).get_json()['imagen']
    img3 = _subir_imagen(client, admin_headers, pid).get_json()['imagen']
    assert img1['es_principal'] is True

    detalle = lambda: client.get(f'/api/admin/productos/{pid}', headers=admin_headers).get_json()['producto']  # noqa: E731

    # Mover la tercera a la posición 1: se renumeran todas 1..n.
    movida = client.put(f"/api/admin/imagenes/{img3['id']}", json={'orden': 1}, headers=admin_headers)
    assert movida.status_code == 200
    assert [i['id'] for i in detalle()['imagenes']] == [img3['id'], img1['id'], img2['id']]
    assert [i['orden'] for i in detalle()['imagenes']] == [1, 2, 3]
    # Mover no cambia cuál es la principal.
    assert next(i['id'] for i in detalle()['imagenes'] if i['es_principal']) == img1['id']

    # Posición más allá del final: queda última.
    client.put(f"/api/admin/imagenes/{img3['id']}", json={'orden': 99}, headers=admin_headers)
    assert [i['id'] for i in detalle()['imagenes']] == [img1['id'], img2['id'], img3['id']]

    # Posición inválida.
    assert client.put(f"/api/admin/imagenes/{img1['id']}", json={'orden': 0}, headers=admin_headers).status_code == 400
    assert client.put(f"/api/admin/imagenes/{img1['id']}", json={'orden': 'x'}, headers=admin_headers).status_code == 400

    # Cambiar alt y marcar como principal en un solo PUT.
    cambio = client.put(
        f"/api/admin/imagenes/{img2['id']}",
        json={'alt': 'Vista trasera', 'es_principal': True},
        headers=admin_headers,
    )
    assert cambio.status_code == 200
    assert cambio.get_json()['imagen']['alt'] == 'Vista trasera'
    principales = [i['id'] for i in detalle()['imagenes'] if i['es_principal']]
    assert principales == [img2['id']]
    assert detalle()['imagen_principal'] == img2['url']

    # Quitar la principal: otra pasa a serlo automáticamente (exactamente una principal).
    quitar = client.put(f"/api/admin/imagenes/{img2['id']}", json={'es_principal': False}, headers=admin_headers)
    assert quitar.status_code == 200
    assert quitar.get_json()['imagen']['es_principal'] is False
    principales = [i['id'] for i in detalle()['imagenes'] if i['es_principal']]
    assert len(principales) == 1 and principales[0] != img2['id']

    # Alt demasiado largo.
    largo = client.put(f"/api/admin/imagenes/{img1['id']}", json={'alt': 'a' * 201}, headers=admin_headers)
    assert largo.status_code == 400 and 'alt' in largo.get_json()['errores']

    # Imagen inexistente / cuerpo inválido.
    assert client.put('/api/admin/imagenes/99999', json={'alt': 'x'}, headers=admin_headers).status_code == 404
    assert client.put(f"/api/admin/imagenes/{img1['id']}", data='x', headers=admin_headers).status_code == 400


def test_reemplazar_imagen_conserva_posicion(client, app, admin_headers):
    producto = _crear_producto(client, admin_headers)[0].get_json()['producto']
    pid = producto['id']
    img1 = _subir_imagen(client, admin_headers, pid, nombre='primera.png').get_json()['imagen']
    img2 = _subir_imagen(client, admin_headers, pid, nombre='segunda.png').get_json()['imagen']
    url_anterior = img1['url']

    reemplazo = client.put(
        f"/api/admin/imagenes/{img1['id']}",
        data={'archivo': (BytesIO(png_de_prueba(60, 70, (20, 40, 60))), 'reemplazo.png')},
        headers=admin_headers,
        content_type='multipart/form-data',
    )

    assert reemplazo.status_code == 200
    detalle = client.get(f'/api/admin/productos/{pid}', headers=admin_headers).get_json()['producto']
    assert detalle['imagenes'][0]['id'] == img1['id']
    assert detalle['imagenes'][1]['id'] == img2['id']
    assert detalle['imagenes'][0]['orden'] == 1
    assert detalle['imagenes'][0]['url'] != url_anterior
    assert not _ruta_media(app, url_anterior).exists()


def test_eliminar_imagenes(client, app, admin_headers):
    producto = _crear_producto(client, admin_headers)[0].get_json()['producto']
    pid = producto['id']
    img1 = _subir_imagen(client, admin_headers, pid).get_json()['imagen']
    img2 = _subir_imagen(client, admin_headers, pid).get_json()['imagen']
    img3 = _subir_imagen(client, admin_headers, pid).get_json()['imagen']
    detalle = lambda: client.get(f'/api/admin/productos/{pid}', headers=admin_headers).get_json()['producto']  # noqa: E731

    # Borrar una imagen que no es la principal: la principal no cambia y el archivo se elimina.
    r = client.delete(f"/api/admin/imagenes/{img2['id']}", headers=admin_headers)
    assert r.status_code == 200
    assert not _ruta_media(app, img2['url']).exists()
    assert [i['id'] for i in detalle()['imagenes']] == [img1['id'], img3['id']]
    assert detalle()['imagen_principal'] == img1['url']

    # Borrar la principal: la primera restante pasa a serlo.
    r = client.delete(f"/api/admin/imagenes/{img1['id']}", headers=admin_headers)
    assert r.status_code == 200
    assert not _ruta_media(app, img1['url']).exists()
    restantes = detalle()['imagenes']
    assert [i['id'] for i in restantes] == [img3['id']]
    assert restantes[0]['es_principal'] is True
    assert detalle()['imagen_principal'] == img3['url']

    # Borrar la última: el producto queda sin imágenes.
    assert client.delete(f"/api/admin/imagenes/{img3['id']}", headers=admin_headers).status_code == 200
    final = detalle()
    assert final['imagenes'] == []
    assert final['imagen_principal'] is None
    assert final['imagen_hover'] is None

    assert client.delete('/api/admin/imagenes/99999', headers=admin_headers).status_code == 404


def test_eliminar_imagen_no_borra_archivos_de_otros(client, app, admin_headers):
    """Una imagen de ejemplo (compartida por el seed) se borra sin tocar otros archivos."""
    producto = _producto_admin(client, admin_headers, 'bombacha-encaje-noir')
    img = producto['imagenes'][0]
    r = client.delete(f"/api/admin/imagenes/{img['id']}", headers=admin_headers)
    assert r.status_code == 200
    assert not _ruta_media(app, img['url']).exists()
    # Las imágenes de otros productos siguen ahí.
    assert _ruta_media(app, '/media/productos/conjunto-encaje-noir/01-principal.svg').is_file()


def _producto_admin(client, admin_headers, slug):
    lista = client.get('/api/admin/productos', headers=admin_headers).get_json()['productos']
    pid = next(p['id'] for p in lista if p['slug'] == slug)
    return client.get(f'/api/admin/productos/{pid}', headers=admin_headers).get_json()['producto']


# ---------------------------------------------------------------------------
# Pedidos
# ---------------------------------------------------------------------------


def test_pedidos_admin_listar_y_cambiar_estado(client, admin_headers):
    lista = client.get('/api/admin/pedidos', headers=admin_headers)
    assert lista.status_code == 200
    pedidos = lista.get_json()['pedidos']
    assert len(pedidos) == 3
    assert {p['estado'] for p in pedidos} == {'PENDIENTE', 'PREPARANDO', 'ENTREGADO'}
    assert all(p['numero'].startswith('LL-') for p in pedidos)
    assert all(len(p['items']) >= 1 for p in pedidos)
    for pedido in pedidos:
        assert pedido['total'] == round(pedido['subtotal'] + pedido['envio'], 2)
        suma = sum(item['subtotal'] for item in pedido['items'])
        assert suma == pedido['subtotal']

    pendiente = next(p for p in pedidos if p['estado'] == 'PENDIENTE')
    cambio = client.put(f"/api/admin/pedidos/{pendiente['id']}", json={'estado': 'pagado'}, headers=admin_headers)
    assert cambio.status_code == 200
    assert cambio.get_json()['pedido']['estado'] == 'PAGADO'

    resumen = client.get('/api/admin/resumen', headers=admin_headers).get_json()['resumen']
    assert resumen['pedidos_pendientes'] == 0
    assert resumen['pedidos_totales'] == 3

    invalido = client.put(f"/api/admin/pedidos/{pendiente['id']}", json={'estado': 'ENVIADO_A_MARTE'}, headers=admin_headers)
    assert invalido.status_code == 400
    assert 'inválido' in invalido.get_json()['error'].lower()

    assert client.put('/api/admin/pedidos/99999', json={'estado': 'PAGADO'}, headers=admin_headers).status_code == 404


def test_pedido_creado_desde_la_tienda_aparece_en_admin(client, admin_headers):
    producto = client.get('/api/productos/bombacha-encaje-noir').get_json()['producto']
    variante = next(v for v in producto['variantes'] if v['stock'] > 0)
    payload = {
        'items': [
            {'producto_id': producto['id'], 'talle': variante['talle'], 'color': variante['color'], 'cantidad': 1}
        ],
        'nombre': 'Ana López',
        'email': 'ana@demo.com',
        'telefono': '11 4444-5555',
        'direccion': 'Calle Falsa 123',
        'ciudad': 'La Plata',
        'provincia': 'Buenos Aires',
        'codigo_postal': '1900',
        'medio_pago': 'transferencia',
    }
    creado = client.post('/api/pedidos', json=payload)
    assert creado.status_code == 201
    numero = creado.get_json()['pedido']['numero']

    pedidos = client.get('/api/admin/pedidos', headers=admin_headers).get_json()['pedidos']
    assert len(pedidos) == 4
    assert numero in [p['numero'] for p in pedidos]
    assert pedidos[0]['numero'] == numero  # el más nuevo primero
    assert pedidos[0]['items'][0]['nombre_producto'] == 'Bombacha Encaje Noir'
