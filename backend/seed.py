"""Carga (o actualiza) los datos de ejemplo de Lingerie Luxury. Es idempotente.

Uso (desde backend/, con el venv activado, después de `flask --app app db upgrade`):
    python seed.py

Qué crea:
  - Usuarios demo: admin@lingerieluxury.com / admin123 (ADMIN) y cliente@demo.com / cliente123 (CLIENTE),
    más una clienta de ejemplo para el primer pedido.
  - Categorías, banners y productos tomados de frontend/src/data/catalogo.json.
  - Copia las imágenes de backend/seed_assets/ a backend/media/:
      * SVG  -> se copian tal cual (misma ruta relativa).
      * JPG/PNG/WebP/AVIF -> se convierten a WebP (lado máximo 1600 px) con el mismo nombre y extensión .webp.
  - 3 pedidos demo, solo si la tabla de pedidos todavía está vacía.

Re-ejecutarlo NO duplica nada: busca por slug / SKU / email y actualiza los campos de ejemplo.
Las imágenes que hayas subido desde el panel no se borran.
"""
import json
import secrets
import sys
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

from PIL import Image, ImageOps
from sqlalchemy import inspect
from werkzeug.security import check_password_hash, generate_password_hash

from app import create_app
from extensions import db
from models import Banner, Categoria, Pedido, PedidoItem, Producto, ProductoImagen, Usuario, Variante

FORMATOS_RASTER = {'.jpg', '.jpeg', '.png', '.webp', '.avif'}
LADO_MAXIMO = 1600
CALIDAD_WEBP = 82

USUARIOS_DEMO = [
    {'nombre': 'Admin Demo', 'email': 'admin@lingerieluxury.com', 'password': 'admin123', 'rol': 'ADMIN'},
    {'nombre': 'Sergio Daniel', 'email': 'tojosergiodaniel@gmail.com', 'password': None, 'rol': 'ADMIN'},
    {'nombre': 'Clienta Demo', 'email': 'cliente@demo.com', 'password': 'cliente123', 'rol': 'CLIENTE'},
    {'nombre': 'Sofía Fernández', 'email': 'sofia.fernandez@email.com', 'password': 'sofia123', 'rol': 'CLIENTE'},
]

# Mismos pedidos de ejemplo que muestra el panel en modo demo (VITE_DEMO=true).
PEDIDOS_DEMO = [
    {
        'estado': 'PENDIENTE',
        'dias_atras': 0.4,
        'usuario': 'sofia.fernandez@email.com',
        'cliente': {
            'nombre': 'Sofía Fernández',
            'email': 'sofia.fernandez@email.com',
            'telefono': '11 5555-1234',
            'direccion': 'Av. Santa Fe 1234, piso 5 B',
            'ciudad': 'Buenos Aires',
            'provincia': 'Ciudad Autónoma de Buenos Aires',
            'codigo_postal': '1059',
            'medio_pago': 'tarjeta',
            'notas': 'Entregar por la tarde después de las 15 h.',
        },
        'items': [
            ('conjunto-encaje-noir', 'M', 'Negro', 1),
            ('bombacha-seamless-nude', 'M', 'Nude', 2),
        ],
    },
    {
        'estado': 'PREPARANDO',
        'dias_atras': 1.2,
        'usuario': None,
        'cliente': {
            'nombre': 'Valentina Gómez',
            'email': 'valen.gomez@email.com',
            'telefono': '341 555-7788',
            'direccion': 'Bv. Oroño 540',
            'ciudad': 'Rosario',
            'provincia': 'Santa Fe',
            'codigo_postal': '2000',
            'medio_pago': 'mercadopago',
            'notas': '',
        },
        'items': [('pijama-saten-champagne', 'S', 'Champagne', 1)],
    },
    {
        'estado': 'ENTREGADO',
        'dias_atras': 3.5,
        'usuario': None,
        'cliente': {
            'nombre': 'Camila Ruiz',
            'email': 'camila.ruiz@email.com',
            'telefono': '261 555-9012',
            'direccion': 'San Martín 880',
            'ciudad': 'Mendoza',
            'provincia': 'Mendoza',
            'codigo_postal': '5500',
            'medio_pago': 'transferencia',
            'notas': 'Factura B.',
        },
        'items': [
            ('body-encaje-etoile', 'S', 'Vino', 1),
            ('set-medias-velvet', 'Asnico', 'Negro', 1),
        ],
    },
]


# ---------------------------------------------------------------------------
# Imágenes
# ---------------------------------------------------------------------------


def _convertir_a_webp(origen: Path, destino: Path) -> None:
    """Convierte una imagen raster a WebP optimizado (respeta orientación EXIF y achica si hace falta)."""
    with Image.open(origen) as original:
        original.load()
        imagen = ImageOps.exif_transpose(original)
        tiene_transparencia = imagen.mode in ('RGBA', 'LA') or (
            imagen.mode == 'P' and 'transparency' in imagen.info
        )
        imagen = imagen.convert('RGBA' if tiene_transparencia else 'RGB')
        if max(imagen.size) > LADO_MAXIMO:
            imagen.thumbnail((LADO_MAXIMO, LADO_MAXIMO), Image.Resampling.LANCZOS)
        destino.parent.mkdir(parents=True, exist_ok=True)
        imagen.save(destino, format='WEBP', quality=CALIDAD_WEBP, method=4)


def preparar_archivo(archivo_json: str, seed_assets: Path, media_dir: Path) -> str:
    """Copia/convierte una imagen de seed_assets a media y devuelve su ruta relativa a media/.

    El nombre de destino es determinista (misma ruta; los raster pasan a .webp), así
    re-ejecutar el seed actualiza el archivo en lugar de duplicarlo.
    """
    seed_assets = Path(seed_assets)
    media_dir = Path(media_dir)
    origen = seed_assets / archivo_json
    if not origen.is_file():
        raise FileNotFoundError(f'No existe la imagen de ejemplo: {origen}')

    sufijo = origen.suffix.lower()
    if sufijo == '.svg':
        relativo = Path(archivo_json).as_posix()
        destino = media_dir / relativo
        destino.parent.mkdir(parents=True, exist_ok=True)
        datos = origen.read_bytes()
        if not destino.is_file() or destino.read_bytes() != datos:
            destino.write_bytes(datos)
        return relativo

    if sufijo in FORMATOS_RASTER:
        relativo = Path(archivo_json).with_suffix('.webp').as_posix()
        _convertir_a_webp(origen, media_dir / relativo)
        return relativo

    raise ValueError(f'Formato de imagen no soportado en seed_assets: {origen}')


# ---------------------------------------------------------------------------
# Seed
# ---------------------------------------------------------------------------


def sembrar_usuarios():
    creados = actualizados = 0
    usuarios = {}
    for datos in USUARIOS_DEMO:
        usuario = Usuario.query.filter(Usuario.email == datos['email']).first()
        if usuario is None:
            password = datos['password'] or secrets.token_urlsafe(48)
            usuario = Usuario(email=datos['email'], password=generate_password_hash(password))
            db.session.add(usuario)
            creados += 1
        else:
            actualizados += 1
        usuario.nombre = datos['nombre']
        usuario.rol = datos['rol']
        usuario.activo = True
        usuario.email_verificado_en = datetime.now(timezone.utc)
        # No re-hasheamos en cada ejecución si la contraseña ya es la de ejemplo.
        if datos['password'] and not check_password_hash(usuario.password, datos['password']):
            usuario.password = generate_password_hash(datos['password'])
        usuarios[datos['email']] = usuario
    db.session.flush()
    return usuarios, creados, actualizados


def sembrar_categorias(catalogo, seed_assets: Path, media_dir: Path):
    creadas = actualizadas = 0
    categorias = {}
    for datos in catalogo['categorias']:
        categoria = Categoria.query.filter_by(slug=datos['slug']).first()
        if categoria is None:
            categoria = Categoria(slug=datos['slug'])
            db.session.add(categoria)
            creadas += 1
        else:
            actualizadas += 1
        categoria.nombre = datos['nombre']
        categoria.descripcion = datos.get('descripcion') or ''
        categoria.orden = int(datos.get('orden') or 0)
        categoria.activo = True
        if datos.get('imagen'):
            try:
                categoria.imagen = preparar_archivo(datos['imagen'], seed_assets, media_dir)
            except FileNotFoundError as exc:
                print(f'  ! {exc} (se omite la imagen de la categoría)')
        categorias[datos['slug']] = categoria
    db.session.flush()
    return categorias, creadas, actualizadas


def sembrar_productos(catalogo, categorias, seed_assets: Path, media_dir: Path):
    creados = actualizados = imagenes_total = 0
    productos = {}

    for datos in catalogo['productos']:
        categoria = categorias.get(datos['categoria_slug'])
        if categoria is None:
            print(f'  ! {datos["slug"]}: categoría desconocida "{datos["categoria_slug"]}" (se omite)')
            continue

        producto = Producto.query.filter_by(slug=datos['slug']).first()
        if producto is None:
            producto = Producto(slug=datos['slug'], sku=datos['sku'], nombre=datos['nombre'], categoria_id=categoria.id)
            db.session.add(producto)
            creados += 1
        else:
            actualizados += 1

        producto.nombre = datos['nombre']
        producto.sku = datos['sku']
        producto.categoria_id = categoria.id
        producto.precio = Decimal(str(datos['precio'])).quantize(Decimal('0.01'))
        precio_anterior = datos.get('precio_anterior')
        producto.precio_anterior = (
            Decimal(str(precio_anterior)).quantize(Decimal('0.01')) if precio_anterior is not None else None
        )
        producto.descripcion_corta = datos.get('descripcion_corta') or None
        producto.descripcion = datos.get('descripcion') or None
        producto.destacado = bool(datos.get('destacado'))
        producto.nuevo = bool(datos.get('nuevo'))
        producto.activo = datos.get('activo') is not False
        db.session.flush()

        # --- Variantes: se actualizan por (talle, color) conservando sus IDs; se quitan las que sobran. ---
        existentes = {(v.talle, v.color): v for v in producto.variantes}
        claves_deseadas = set()
        for variante_json in datos.get('variantes', []):
            clave = (variante_json['talle'], variante_json['color'])
            claves_deseadas.add(clave)
            variante = existentes.get(clave)
            if variante is None:
                variante = Variante(talle=clave[0], color=clave[1], stock=0, color_hex='#1c1917')
                producto.variantes.append(variante)
            variante.color_hex = variante_json.get('color_hex') or '#1c1917'
            variante.stock = int(variante_json.get('stock') or 0)
        for clave, sobrante in existentes.items():
            if clave not in claves_deseadas:
                db.session.delete(sobrante)

        # --- Imágenes: se sincronizan por archivo; las subidas desde el panel se conservan. ---
        imagenes_json = sorted(datos.get('imagenes', []), key=lambda img: (img.get('orden') or 0))
        imagenes_existentes = {img.archivo: img for img in producto.imagenes}
        for imagen in producto.imagenes:
            imagen.es_principal = False
        principal_json = next((img for img in imagenes_json if img.get('principal')), None)
        if principal_json is None and imagenes_json:
            principal_json = imagenes_json[0]

        principal_marcada = False
        for indice, imagen_json in enumerate(imagenes_json, start=1):
            try:
                relativo = preparar_archivo(imagen_json['archivo'], seed_assets, media_dir)
            except FileNotFoundError as exc:
                print(f'  ! {exc} (se omite en {producto.slug})')
                continue
            imagen = imagenes_existentes.get(relativo)
            if imagen is None:
                imagen = ProductoImagen(archivo=relativo)
                producto.imagenes.append(imagen)
            imagen.alt_texto = (imagen_json.get('alt') or producto.nombre)[:200]
            imagen.orden = indice
            if imagen_json is principal_json:
                imagen.es_principal = True
                principal_marcada = True

        # Si la imagen principal del JSON no se pudo copiar, la primera disponible queda como principal.
        if not principal_marcada and producto.imagenes:
            ordenadas = sorted(producto.imagenes, key=lambda img: (img.orden or 0, img.id or 0))
            ordenadas[0].es_principal = True

        db.session.flush()
        imagenes_total += len(imagenes_json)
        productos[producto.slug] = producto

    return productos, creados, actualizados, imagenes_total


def sembrar_banners(catalogo, seed_assets: Path, media_dir: Path):
    creados = actualizados = 0
    for datos in catalogo['banners']:
        try:
            desktop = preparar_archivo(datos['imagen_desktop'], seed_assets, media_dir)
            mobile = (
                preparar_archivo(datos['imagen_mobile'], seed_assets, media_dir)
                if datos.get('imagen_mobile')
                else desktop
            )
        except FileNotFoundError as exc:
            print(f'  ! {exc} (se omite el banner "{datos["titulo"]}")')
            continue

        # Clave natural del banner: ubicación + título (no hay slug ni código único).
        banner = Banner.query.filter_by(ubicacion=datos['ubicacion'], titulo=datos['titulo']).first()
        if banner is None:
            banner = Banner(ubicacion=datos['ubicacion'], titulo=datos['titulo'])
            db.session.add(banner)
            creados += 1
        else:
            actualizados += 1
        banner.subtitulo = datos.get('subtitulo') or None
        banner.imagen_desktop = desktop
        banner.imagen_mobile = mobile
        banner.enlace = datos.get('enlace') or None
        banner.texto_boton = datos.get('texto_boton') or None
        banner.orden = int(datos.get('orden') or 1)
        banner.activo = True
    db.session.flush()
    return creados, actualizados


def sembrar_pedidos_demo(app, usuarios, productos):
    """Crea los 3 pedidos de ejemplo solo si todavía no hay ningún pedido en la base."""
    if Pedido.query.count() > 0:
        return None

    ahora = datetime.now(timezone.utc)
    monto_gratis = Decimal(str(app.config['MONTO_ENVIO_GRATIS'])).quantize(Decimal('0.01'))
    costo_envio = Decimal(str(app.config['COSTO_ENVIO'])).quantize(Decimal('0.01'))
    creados = 0

    for definicion in PEDIDOS_DEMO:
        cliente = definicion['cliente']
        pedido = Pedido(
            usuario_id=usuarios[definicion['usuario']].id if definicion.get('usuario') else None,
            estado=definicion['estado'],
            nombre=cliente['nombre'],
            email=cliente['email'],
            telefono=cliente['telefono'],
            direccion=cliente['direccion'],
            ciudad=cliente['ciudad'],
            provincia=cliente['provincia'],
            codigo_postal=cliente['codigo_postal'],
            medio_pago=cliente['medio_pago'],
            notas=cliente.get('notas') or None,
            subtotal=Decimal('0.00'),
            envio=Decimal('0.00'),
            total=Decimal('0.00'),
            creado_en=ahora - timedelta(days=definicion['dias_atras']),
        )

        subtotal = Decimal('0.00')
        for slug, talle, color, cantidad in definicion['items']:
            producto = productos.get(slug)
            if producto is None or not producto.variantes:
                print(f'  ! Pedido demo: no se encontró el producto "{slug}" (se omite el ítem)')
                continue
            variante = next((v for v in producto.variantes if v.talle == talle and v.color == color), None)
            if variante is None:
                variante = producto.variantes[0]
                print(f'  ! Pedido demo: no existe {talle}/{color} en "{slug}"; se usa {variante.talle}/{variante.color}')
            precio = Decimal(producto.precio).quantize(Decimal('0.01'))
            subtotal_item = (precio * cantidad).quantize(Decimal('0.01'))
            subtotal += subtotal_item
            pedido.items.append(
                PedidoItem(
                    producto_id=producto.id,
                    variante_id=variante.id,
                    nombre_producto=producto.nombre,
                    talle=variante.talle,
                    color=variante.color,
                    cantidad=cantidad,
                    precio_unitario=precio,
                    subtotal=subtotal_item,
                )
            )

        if not pedido.items:
            continue

        # Misma regla de envío que services/pedidos_service.py (los pedidos demo NO descuentan stock).
        pedido.subtotal = subtotal
        pedido.envio = Decimal('0.00') if subtotal >= monto_gratis else costo_envio
        pedido.total = pedido.subtotal + pedido.envio

        db.session.add(pedido)
        db.session.flush()  # asigna el id para armar el número LL-000001
        pedido.numero = f'LL-{pedido.id:06d}'
        creados += 1

    db.session.flush()
    return creados


def main() -> int:
    app = create_app()

    with app.app_context():
        inspector = inspect(db.engine)
        if not inspector.has_table('productos'):
            print('Las tablas todavía no existen en la base.')
            print('Ejecutá primero (desde backend/):  flask --app app db upgrade')
            return 1

        catalogo_path = Path(app.config['CATALOGO_DEMO'])
        seed_assets = Path(app.config['SEED_ASSETS_DIR'])
        media_dir = Path(app.config['MEDIA_DIR'])
        catalogo = json.loads(catalogo_path.read_text(encoding='utf-8'))

        try:
            usuarios, usuarios_creados, usuarios_actualizados = sembrar_usuarios()
            categorias, categorias_creadas, categorias_actualizadas = sembrar_categorias(
                catalogo, seed_assets, media_dir
            )
            productos, productos_creados, productos_actualizados, imagenes_total = sembrar_productos(
                catalogo, categorias, seed_assets, media_dir
            )
            banners_creados, banners_actualizados = sembrar_banners(catalogo, seed_assets, media_dir)
            pedidos_creados = sembrar_pedidos_demo(app, usuarios, productos)
            db.session.commit()
        except Exception:
            db.session.rollback()
            raise

        print()
        print('=' * 64)
        print('  Lingerie Luxury · datos de ejemplo cargados')
        print('=' * 64)
        print(f'  Usuarios:    {len(usuarios)} (creados: {usuarios_creados}, actualizados: {usuarios_actualizados})')
        print(
            f'  Categorías:  {len(categorias)} (creadas: {categorias_creadas}, actualizadas: {categorias_actualizadas})'
        )
        print(
            f'  Productos:   {len(productos)} (creados: {productos_creados}, actualizados: {productos_actualizados})'
        )
        print(f'  Imágenes de producto: {imagenes_total}')
        print(f'  Banners:     {banners_creados + banners_actualizados} (creados: {banners_creados}, actualizados: {banners_actualizados})')
        if pedidos_creados is None:
            print('  Pedidos demo: no se crearon porque la base ya tiene pedidos.')
        else:
            print(f'  Pedidos demo: {pedidos_creados}')
        print()
        print('  Panel de administración:  http://localhost:5173/login')
        print('    Admin:    admin@lingerieluxury.com / admin123')
        print('    Clienta:  cliente@demo.com / cliente123')
        print()

    return 0


if __name__ == '__main__':
    sys.exit(main())
