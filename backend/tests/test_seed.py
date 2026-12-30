"""Seed: idempotencia, totales de los pedidos demo, imágenes raster -> WebP y conservación de datos del panel."""
import json
from decimal import Decimal

import pytest
from PIL import Image

from extensions import db
from models import Banner, Categoria, Pedido, PedidoItem, Producto, ProductoImagen, Usuario, Variante
from seed import (
    PEDIDOS_DEMO,
    preparar_archivo,
    sembrar_banners,
    sembrar_categorias,
    sembrar_pedidos_demo,
    sembrar_productos,
    sembrar_usuarios,
)


def _contar():
    return {
        'usuarios': Usuario.query.count(),
        'categorias': Categoria.query.count(),
        'productos': Producto.query.count(),
        'imagenes': ProductoImagen.query.count(),
        'variantes': Variante.query.count(),
        'banners': Banner.query.count(),
        'pedidos': Pedido.query.count(),
        'items': PedidoItem.query.count(),
    }


def _ejecutar_seed(app):
    catalogo = json.loads(open(app.config['CATALOGO_DEMO'], encoding='utf-8').read())
    seed_assets = app.config['SEED_ASSETS_DIR']
    media_dir = app.config['MEDIA_DIR']
    usuarios, *_ = sembrar_usuarios()
    categorias, *_ = sembrar_categorias(catalogo, seed_assets, media_dir)
    productos, *_ = sembrar_productos(catalogo, categorias, seed_assets, media_dir)
    sembrar_banners(catalogo, seed_assets, media_dir)
    sembrar_pedidos_demo(app, usuarios, productos)


def test_seed_es_idempotente(app, catalogo):
    with app.app_context():
        antes = _contar()
        assert antes['usuarios'] == 4
        assert antes['categorias'] == 6
        assert antes['productos'] == 12
        assert antes['imagenes'] == sum(len(p['imagenes']) for p in catalogo['productos'])
        assert antes['variantes'] == sum(len(p['variantes']) for p in catalogo['productos'])
        assert antes['banners'] == 4
        assert antes['pedidos'] == 3

        variantes_antes = {v.id for v in Variante.query.all()}
        imagenes_antes = {i.id for i in ProductoImagen.query.all()}

        _ejecutar_seed(app)
        db.session.commit()

        despues = _contar()
        assert despues == antes
        assert {v.id for v in Variante.query.all()} == variantes_antes  # no se recrean las variantes
        assert {i.id for i in ProductoImagen.query.all()} == imagenes_antes  # ni las imágenes de ejemplo


def test_seed_pedidos_demo(app):
    with app.app_context():
        pedidos = Pedido.query.order_by(Pedido.id.asc()).all()
        assert [p.numero for p in pedidos] == ['LL-000001', 'LL-000002', 'LL-000003']
        assert [p.estado for p in pedidos] == [e['estado'] for e in PEDIDOS_DEMO]

        sofia = Usuario.query.filter_by(email='sofia.fernandez@email.com').first()
        assert pedidos[0].usuario_id == sofia.id
        assert pedidos[1].usuario_id is None and pedidos[2].usuario_id is None

        for pedido in pedidos:
            subtotal = sum(item.subtotal for item in pedido.items)
            assert subtotal == pedido.subtotal
            esperado = Decimal('0.00') if subtotal >= Decimal(str(app.config['MONTO_ENVIO_GRATIS'])) else Decimal(
                str(app.config['COSTO_ENVIO'])
            )
            assert pedido.envio == esperado
            assert pedido.total == pedido.subtotal + pedido.envio
            assert all(item.variante_id is not None and item.producto_id is not None for item in pedido.items)

        # Pedido 1: Conjunto Encaje Noir (54900) + 2 x Bombacha Seamless Nude.
        primero = pedidos[0]
        assert len(primero.items) == 2
        assert primero.items[0].precio_unitario == Decimal('54900.00')
        assert primero.items[1].cantidad == 2

        # Pedido 2: un solo ítem (Pijama Satén Champagne), por debajo del mínimo de envío gratis.
        segundo = pedidos[1]
        assert len(segundo.items) == 1
        assert segundo.subtotal == segundo.items[0].precio_unitario
        assert segundo.envio == Decimal(str(app.config['COSTO_ENVIO']))
        # Pedido 3: dos ítems distintos.
        assert len(pedidos[2].items) == 2


def test_seed_no_borra_imagenes_subidas_desde_el_panel(app):
    with app.app_context():
        producto = Producto.query.filter_by(slug='bata-encaje-bianca').first()
        manual = ProductoImagen(
            producto_id=producto.id,
            archivo='productos/bata-encaje-bianca/manual.webp',
            alt_texto='Subida desde el panel',
            orden=99,
            es_principal=False,
        )
        db.session.add(manual)
        db.session.commit()
        manual_id = manual.id

        _ejecutar_seed(app)
        db.session.commit()

        sigue = db.session.get(ProductoImagen, manual_id)
        assert sigue is not None
        assert sigue.archivo == 'productos/bata-encaje-bianca/manual.webp'
        # Las 2 imágenes de ejemplo de bata-encaje-bianca se mantienen y la subida desde el panel se conserva.
        assert ProductoImagen.query.filter_by(producto_id=producto.id).count() == 3
        assert next(i for i in producto.imagenes if i.es_principal).archivo.endswith('01-principal.svg')


def test_preparar_archivo_copia_svg_y_convierte_raster(tmp_path):
    seed_assets = tmp_path / 'seed_assets'
    media = tmp_path / 'media'
    (seed_assets / 'categorias').mkdir(parents=True)
    (seed_assets / 'productos' / 'demo').mkdir(parents=True)

    svg = b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>'
    (seed_assets / 'categorias' / 'gato.svg').write_bytes(svg)

    # JPG de 2400x1200 -> WebP de 1600 de lado mayor, mismo nombre base.
    jpg = seed_assets / 'productos' / 'demo' / '01-principal.jpg'
    Image.new('RGB', (2400, 1200), (150, 80, 90)).save(jpg, format='JPEG')

    rel_svg = preparar_archivo('categorias/gato.svg', seed_assets, media)
    assert rel_svg == 'categorias/gato.svg'
    assert (media / rel_svg).read_bytes() == svg

    rel_raster = preparar_archivo('productos/demo/01-principal.jpg', seed_assets, media)
    assert rel_raster == 'productos/demo/01-principal.webp'
    assert not (media / 'productos/demo/01-principal.jpg').exists()
    with Image.open(media / rel_raster) as convertida:
        assert convertida.format == 'WEBP'
        assert convertida.size == (1600, 800)

    with pytest.raises(FileNotFoundError):
        preparar_archivo('categorias/no-existe.svg', seed_assets, media)
    with pytest.raises(ValueError):
        (seed_assets / 'categorias' / 'raro.txt').write_text('x')
        preparar_archivo('categorias/raro.txt', seed_assets, media)
