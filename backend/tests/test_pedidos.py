"""Pedidos: totales calculados en el servidor, stock, envío gratis y pedidos propios."""

CLIENTE_BASE = {
    'nombre': 'Sofía Fernández',
    'email': 'sofia@demo.com',
    'telefono': '11 5555-1234',
    'direccion': 'Av. Santa Fe 1234, piso 5 B',
    'ciudad': 'Buenos Aires',
    'provincia': 'Ciudad Autónoma de Buenos Aires',
    'codigo_postal': '1059',
    'medio_pago': 'tarjeta',
    'notas': 'Entregar por la tarde.',
}


def _producto(client, slug):
    return client.get(f'/api/productos/{slug}').get_json()['producto']


def _variante(producto, talle=None, color=None, con_stock=True):
    for variante in producto['variantes']:
        if talle and variante['talle'] != talle:
            continue
        if color and variante['color'] != color:
            continue
        if con_stock and variante['stock'] <= 0:
            continue
        return variante
    raise AssertionError('No se encontró la variante pedida')


def _payload(lineas, **cambios):
    datos = {**CLIENTE_BASE, 'items': lineas}
    datos.update(cambios)
    return datos


def _stock(cliente, producto_slug, talle, color):
    producto = _producto(cliente, producto_slug)
    return _variante(producto, talle, color, con_stock=False)['stock']


def test_pedido_invitada_calcula_totales_y_descuenta_stock(client, app):
    producto = _producto(client, 'conjunto-encaje-noir')
    variante = _variante(producto, 'S', 'Negro')
    stock_inicial = variante['stock']

    respuesta = client.post(
        '/api/pedidos',
        json=_payload(
            [{'producto_id': producto['id'], 'talle': 'S', 'color': 'Negro', 'cantidad': 1}],
            # El navegador manda totales falsos: el servidor los ignora.
            subtotal=1,
            envio=0,
            total=1,
            precio=1,
        ),
    )
    assert respuesta.status_code == 201, respuesta.get_json()
    pedido = respuesta.get_json()['pedido']

    assert pedido['numero'].startswith('LL-') and len(pedido['numero']) == 9
    assert respuesta.get_json()['notificaciones'] == {'email': False, 'whatsapp': False}
    assert pedido['estado'] == 'PENDIENTE'
    assert pedido['usuario_id'] is None
    assert pedido['subtotal'] == 54900.0
    assert pedido['envio'] == 6990.0
    assert pedido['total'] == 61890.0
    assert len(pedido['items']) == 1
    item = pedido['items'][0]
    assert item['nombre_producto'] == 'Conjunto Encaje Noir'
    assert item['precio_unitario'] == 54900.0
    assert item['subtotal'] == 54900.0
    assert item['cantidad'] == 1

    # El stock bajó exactamente 1.
    assert _stock(client, 'conjunto-encaje-noir', 'S', 'Negro') == stock_inicial - 1

    with app.app_context():
        from models import Pedido

        assert Pedido.query.filter_by(numero=pedido['numero']).first() is not None


def test_envio_gratis_desde_80000(client):
    producto = _producto(client, 'conjunto-encaje-noir')
    variante = _variante(producto, 'S', 'Negro')  # stock 8
    assert variante['stock'] >= 2

    # 2 x 54900 = 109800 >= 80000 -> envío gratis.
    respuesta = client.post(
        '/api/pedidos',
        json=_payload([{'producto_id': producto['id'], 'talle': 'S', 'color': 'Negro', 'cantidad': 2}]),
    )
    assert respuesta.status_code == 201
    pedido = respuesta.get_json()['pedido']
    assert pedido['subtotal'] == 109800.0
    assert pedido['envio'] == 0.0
    assert pedido['total'] == 109800.0


def test_envio_gratis_justo_en_el_limite(client, app):
    """Un subtotal de exactamente 80000 también tiene envío gratis."""
    with app.app_context():
        from extensions import db
        from models import Producto

        producto_db = Producto.query.filter_by(slug='bombacha-encaje-noir').first()
        producto_db.precio = 40000
        db.session.commit()

    producto = _producto(client, 'bombacha-encaje-noir')
    variante = _variante(producto, con_stock=True)
    cantidad = min(2, variante['stock'])
    assert cantidad == 2

    respuesta = client.post(
        '/api/pedidos',
        json=_payload(
            [{'producto_id': producto['id'], 'talle': variante['talle'], 'color': variante['color'], 'cantidad': 2}]
        ),
    )
    assert respuesta.status_code == 201
    pedido = respuesta.get_json()['pedido']
    assert pedido['subtotal'] == 80000.0
    assert pedido['envio'] == 0.0
    assert pedido['total'] == 80000.0


def test_lineas_repetidas_se_agrupan(client, app):
    producto = _producto(client, 'conjunto-encaje-noir')
    variante_s = _variante(producto, 'S', 'Negro')
    variante_l = _variante(producto, 'L', 'Negro')

    respuesta = client.post(
        '/api/pedidos',
        json=_payload(
            [
                {'producto_id': producto['id'], 'talle': 'S', 'color': 'Negro', 'cantidad': 1},
                {'producto_id': producto['id'], 'talle': 'S', 'color': 'Negro', 'cantidad': 2},
                {'producto_id': producto['id'], 'talle': 'L', 'color': 'Negro', 'cantidad': 1},
            ]
        ),
    )
    assert respuesta.status_code == 201
    pedido = respuesta.get_json()['pedido']
    items = {(i['talle'], i['color']): i for i in pedido['items']}
    assert len(items) == 2
    assert items[('S', 'Negro')]['cantidad'] == 3
    assert items[('S', 'Negro')]['subtotal'] == 54900.0 * 3
    assert items[('L', 'Negro')]['cantidad'] == 1
    assert pedido['subtotal'] == 54900.0 * 4
    assert _stock(client, 'conjunto-encaje-noir', 'S', 'Negro') == variante_s['stock'] - 3
    assert _stock(client, 'conjunto-encaje-noir', 'L', 'Negro') == variante_l['stock'] - 1

    with app.app_context():
        from models import Pedido

        # Un solo pedido creado (2 filas de items, no 3).
        ultimo = Pedido.query.order_by(Pedido.id.desc()).first()
        assert len(ultimo.items) == 2


def test_sin_stock_suficiente_no_modifica_nada(client, app):
    producto = _producto(client, 'conjunto-encaje-noir')
    variante_s = _variante(producto, 'S', 'Negro')  # stock 8

    # Primero un ítem válido y después uno sin stock: no debe quedar nada a medias.
    respuesta = client.post(
        '/api/pedidos',
        json=_payload(
            [
                {'producto_id': producto['id'], 'talle': 'S', 'color': 'Negro', 'cantidad': 1},
                {'producto_id': producto['id'], 'talle': 'M', 'color': 'Vino', 'cantidad': 1},  # stock 0
            ]
        ),
    )
    assert respuesta.status_code == 400
    assert 'agotado' in respuesta.get_json()['error'].lower()

    # El stock del primer ítem quedó intacto (rollback).
    assert _stock(client, 'conjunto-encaje-noir', 'S', 'Negro') == variante_s['stock']

    # Pedir más unidades de las disponibles tampoco descuenta.
    respuesta = client.post(
        '/api/pedidos',
        json=_payload([{'producto_id': producto['id'], 'talle': 'S', 'color': 'Negro', 'cantidad': 50}]),
    )
    assert respuesta.status_code == 400
    assert 'solo quedan' in respuesta.get_json()['error'].lower()
    assert _stock(client, 'conjunto-encaje-noir', 'S', 'Negro') == variante_s['stock']

    with app.app_context():
        from models import Pedido

        assert Pedido.query.count() == 3  # solo los demo del seed


def test_validaciones_de_pedido(client):
    producto = _producto(client, 'conjunto-encaje-noir')
    item = {'producto_id': producto['id'], 'talle': 'S', 'color': 'Negro', 'cantidad': 1}

    casos = [
        ('sin items', {'items': []}),
        ('items ausente', {'items': None}),
        ('provincia inválida', {'provincia': 'Narnia'}),
        ('cp de 3 dígitos', {'codigo_postal': '105'}),
        ('cp con letras', {'codigo_postal': 'C1059'}),
        ('medio de pago inválido', {'medio_pago': 'efectivo'}),
        ('email inválido', {'email': 'sofia'}), 
        ('nombre vacío', {'nombre': 'S'}),
        ('teléfono corto', {'telefono': '123'}),
        ('dirección corta', {'direccion': 'Av'}),
        ('ciudad vacía', {'ciudad': ''}),
    ]
    for nombre, cambios in casos:
        payload = _payload([item], **cambios)
        respuesta = client.post('/api/pedidos', json=payload)
        assert respuesta.status_code == 400, f'{nombre}: {respuesta.get_json()}'
        assert 'error' in respuesta.get_json(), nombre

    # Variante inexistente y producto inexistente.
    assert client.post(
        '/api/pedidos', json=_payload([{**item, 'talle': 'XXX'}])
    ).status_code == 400
    assert client.post('/api/pedidos', json=_payload([{**item, 'producto_id': 99999}])).status_code == 400
    # Cantidad inválida.
    assert client.post('/api/pedidos', json=_payload([{**item, 'cantidad': 0}])).status_code == 400
    assert client.post('/api/pedidos', json=_payload([{**item, 'cantidad': 'dos'}])).status_code == 400
    # Cuerpo que no es JSON.
    sin_json = client.post('/api/pedidos', data='texto', content_type='text/plain')
    assert sin_json.status_code == 400

    # Ninguno de los intentos descontó stock.
    assert _stock(client, 'conjunto-encaje-noir', 'S', 'Negro') == 8


def test_producto_dado_de_baja_no_se_puede_comprar(client, app, admin_headers):
    producto = _producto(client, 'bombacha-encaje-noir')
    variante = _variante(producto, con_stock=True)

    baja = client.delete(f"/api/admin/productos/{producto['id']}", headers=admin_headers)
    assert baja.status_code == 200

    respuesta = client.post(
        '/api/pedidos',
        json=_payload(
            [{'producto_id': producto['id'], 'talle': variante['talle'], 'color': variante['color'], 'cantidad': 1}]
        ),
    )
    assert respuesta.status_code == 400
    assert 'no está disponible' in respuesta.get_json()['error']


def test_pedido_con_sesion_aparece_en_mis_pedidos(app, client, cliente_headers):
    producto = _producto(client, 'conjunto-encaje-noir')
    variante = _variante(producto, 'S', 'Negro')

    # Invitada: no requiere token.
    invitada = client.post(
        '/api/pedidos',
        json=_payload([{'producto_id': producto['id'], 'talle': 'S', 'color': 'Negro', 'cantidad': 1}]),
    )
    assert invitada.status_code == 201
    from extensions import db
    with app.app_context():
        db.session.execute(db.text('UPDATE pedidos SET usuario_id = NULL WHERE numero = :numero'), {'numero': invitada.get_json()['pedido']['numero']})
        db.session.commit()

    # Con token: queda asociado a la clienta.
    propia = client.post(
        '/api/pedidos',
        json=_payload([{'producto_id': producto['id'], 'talle': 'S', 'color': 'Negro', 'cantidad': 1}]),
        headers=cliente_headers,
    )
    assert propia.status_code == 201
    pedido = propia.get_json()['pedido']
    assert pedido['usuario_id'] is not None

    mios = client.get('/api/pedidos/mios', headers=cliente_headers)
    assert mios.status_code == 200
    numeros = [p['numero'] for p in mios.get_json()['pedidos']]
    assert numeros == [pedido['numero']]

    client.post('/api/auth/logout', headers=cliente_headers)
    assert client.get('/api/pedidos/mios').status_code == 401

    # Un token vencido/inválido en el checkout no rompe: se toma como invitada.
    con_token_malo = client.post(
        '/api/pedidos',
        json=_payload([{'producto_id': producto['id'], 'talle': 'S', 'color': 'Negro', 'cantidad': 1}]),
        headers={'Authorization': 'Bearer token.invalido.xxx'},
    )
    assert con_token_malo.status_code == 201
    assert con_token_malo.get_json()['pedido']['usuario_id'] is None
