"""Panel de administración. Todas las rutas exigen sesión con rol ADMIN."""
import re
import unicodedata
from uuid import uuid4

from flask import Blueprint, current_app, jsonify, request
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload

from extensions import db
from models import (
    ESTADOS_PEDIDO,
    Banner,
    Categoria,
    Subcategoria,
    Pedido,
    Producto,
    ProductoImagen,
    Usuario,
    Variante,
)
from services.imagenes_service import (
    ErrorImagen,
    eliminar_archivo_media,
    guardar_imagen_banner,
    guardar_imagen_producto,
)
from services.productos_service import validar_payload_producto
from utils.auth import admin_required
from utils.serializers import (
    serializar_imagen,
    serializar_banner,
    serializar_pedido,
    serializar_producto,
    serializar_producto_lista_admin,
)
from utils.validaciones import a_entero, texto

admin_bp = Blueprint('admin', __name__, url_prefix='/api/admin')

_VERDADEROS = ('true', '1', 'on', 'si', 'sí')


def _error_validacion(errores, codigo=400):
    primero = next(iter(errores.values()), 'Revisá los datos ingresados.')
    return jsonify({'error': primero, 'errores': errores}), codigo


def _producto_o_404(producto_id):
    producto = db.session.get(Producto, producto_id)
    if not producto:
        return None, (jsonify({'error': 'No encontramos ese producto.'}), 404)
    return producto, None


def _imagen_o_404(imagen_id):
    imagen = db.session.get(ProductoImagen, imagen_id)
    if not imagen:
        return None, (jsonify({'error': 'No encontramos esa imagen.'}), 404)
    return imagen, None


def _slug(texto_slug):
    normalizado = unicodedata.normalize('NFKD', texto_slug or '')
    normalizado = ''.join(caracter for caracter in normalizado if not unicodedata.combining(caracter))
    return re.sub(r'[^a-z0-9]+', '-', normalizado.lower()).strip('-')


def _serializar_categoria_admin(categoria):
    return {
        'id': categoria.id,
        'nombre': categoria.nombre,
        'slug': categoria.slug,
        'descripcion': categoria.descripcion,
        'imagen': categoria.imagen,
        'orden': categoria.orden,
        'activo': bool(categoria.activo),
        'productos': Producto.query.filter_by(categoria_id=categoria.id).count(),
        'productos_activos': Producto.query.filter_by(categoria_id=categoria.id, activo=True).count(),
        'subcategorias': [
            {
                'id': subcategoria.id,
                'nombre': subcategoria.nombre,
                'slug': subcategoria.slug,
                'descripcion': subcategoria.descripcion or '',
                'activo': bool(subcategoria.activo),
                'orden': subcategoria.orden,
                'productos': Producto.query.filter_by(subcategoria_id=subcategoria.id).count(),
            }
            for subcategoria in categoria.subcategorias
        ],
    }


def _serializar_subcategoria(subcategoria):
    return {
        'id': subcategoria.id,
        'categoria_id': subcategoria.categoria_id,
        'nombre': subcategoria.nombre,
        'slug': subcategoria.slug,
        'descripcion': subcategoria.descripcion or '',
        'activo': bool(subcategoria.activo),
        'orden': subcategoria.orden,
        'productos': Producto.query.filter_by(subcategoria_id=subcategoria.id).count(),
    }


# ---------------------------------------------------------------------------
# Categorías
# ---------------------------------------------------------------------------


@admin_bp.get('/categorias')
@admin_required
def listar_categorias_admin(_usuario):
    categorias = Categoria.query.order_by(Categoria.orden.asc(), Categoria.nombre.asc()).all()
    return jsonify({'categorias': [_serializar_categoria_admin(categoria) for categoria in categorias]})


@admin_bp.post('/categorias')
@admin_required
def crear_categoria_admin(_usuario):
    datos = request.get_json(silent=True) or {}
    nombre = texto(datos.get('nombre'), maximo=80)
    if not nombre:
        return jsonify({'error': 'Ingresá el nombre de la categoría.'}), 400
    slug = _slug(texto(datos.get('slug'), maximo=90) or nombre)
    if not slug:
        return jsonify({'error': 'El nombre no permite generar una dirección válida.'}), 400
    if Categoria.query.filter(db.func.lower(Categoria.nombre) == nombre.lower()).first():
        return jsonify({'error': 'Ya existe una categoría con ese nombre.'}), 409
    if Categoria.query.filter_by(slug=slug).first():
        return jsonify({'error': 'Ya existe una categoría con esa dirección.'}), 409
    categoria = Categoria(
        nombre=nombre,
        slug=slug,
        descripcion=texto(datos.get('descripcion'), maximo=500) or None,
        imagen=texto(datos.get('imagen'), maximo=255) or None,
        orden=max(0, int(datos.get('orden') or 0)),
        activo=datos.get('activo') is not False,
    )
    db.session.add(categoria)
    db.session.commit()
    return jsonify({'mensaje': 'Categoría creada.', 'categoria': _serializar_categoria_admin(categoria)}), 201


@admin_bp.patch('/categorias/<int:categoria_id>')
@admin_required
def actualizar_categoria_admin(_usuario, categoria_id):
    categoria = db.session.get(Categoria, categoria_id)
    if not categoria:
        return jsonify({'error': 'No encontramos esa categoría.'}), 404
    datos = request.get_json(silent=True) or {}
    if 'nombre' in datos:
        nombre = texto(datos.get('nombre'), maximo=80)
        if not nombre:
            return jsonify({'error': 'El nombre no puede quedar vacío.'}), 400
        repetida = Categoria.query.filter(
            Categoria.id != categoria.id,
            db.func.lower(Categoria.nombre) == nombre.lower(),
        ).first()
        if repetida:
            return jsonify({'error': 'Ya existe una categoría con ese nombre.'}), 409
        categoria.nombre = nombre
    if 'slug' in datos:
        nuevo_slug = _slug(texto(datos.get('slug'), maximo=90))
        if not nuevo_slug:
            return jsonify({'error': 'La dirección no puede quedar vacía.'}), 400
        repetida = Categoria.query.filter(Categoria.id != categoria.id, Categoria.slug == nuevo_slug).first()
        if repetida:
            return jsonify({'error': 'Ya existe una categoría con esa dirección.'}), 409
        categoria.slug = nuevo_slug
    if 'descripcion' in datos:
        categoria.descripcion = texto(datos.get('descripcion'), maximo=500) or None
    if 'imagen' in datos:
        categoria.imagen = texto(datos.get('imagen'), maximo=255) or None
    if 'orden' in datos:
        try:
            categoria.orden = max(0, int(datos.get('orden')))
        except (TypeError, ValueError):
            return jsonify({'error': 'El orden debe ser un número.'}), 400
    if 'activo' in datos:
        categoria.activo = bool(datos.get('activo'))
    db.session.commit()
    return jsonify({'mensaje': 'Categoría actualizada.', 'categoria': _serializar_categoria_admin(categoria)})


@admin_bp.delete('/categorias/<int:categoria_id>')
@admin_required
def eliminar_categoria_admin(_usuario, categoria_id):
    categoria = db.session.get(Categoria, categoria_id)
    if not categoria:
        return jsonify({'error': 'No encontramos esa categoría.'}), 404
    cantidad = Producto.query.filter_by(categoria_id=categoria.id).count()
    if cantidad:
        return jsonify({
            'error': f'No se puede eliminar: contiene {cantidad} producto(s). Podés dejarla inactiva.',
            'productos': cantidad,
        }), 409
    db.session.delete(categoria)
    db.session.commit()
    return jsonify({'mensaje': 'Categoría eliminada.'})


@admin_bp.post('/categorias/<int:categoria_id>/subcategorias')
@admin_required
def crear_subcategoria_admin(_usuario, categoria_id):
    categoria = db.session.get(Categoria, categoria_id)
    if not categoria:
        return jsonify({'error': 'No encontramos esa categoría.'}), 404
    datos = request.get_json(silent=True) or {}
    nombre = texto(datos.get('nombre'), maximo=80)
    if not nombre:
        return jsonify({'error': 'Ingresá el nombre de la subcategoría.'}), 400
    slug = _slug(texto(datos.get('slug'), maximo=90) or nombre)
    if not slug:
        return jsonify({'error': 'La subcategoría no permite generar una dirección válida.'}), 400
    repetida = Subcategoria.query.filter_by(categoria_id=categoria.id, slug=slug).first()
    if repetida:
        return jsonify({'error': 'Ya existe una subcategoría con esa dirección en esta categoría.'}), 409
    subcategoria = Subcategoria(
        categoria_id=categoria.id,
        nombre=nombre,
        slug=slug,
        descripcion=texto(datos.get('descripcion'), maximo=500) or None,
        activo=datos.get('activo') is not False,
        orden=max(0, int(datos.get('orden') or 0)),
    )
    db.session.add(subcategoria)
    db.session.commit()
    return jsonify({'mensaje': 'Subcategoría creada.', 'subcategoria': _serializar_subcategoria(subcategoria)}), 201


@admin_bp.patch('/subcategorias/<int:subcategoria_id>')
@admin_required
def actualizar_subcategoria_admin(_usuario, subcategoria_id):
    subcategoria = db.session.get(Subcategoria, subcategoria_id)
    if not subcategoria:
        return jsonify({'error': 'No encontramos esa subcategoría.'}), 404
    datos = request.get_json(silent=True) or {}
    if 'nombre' in datos:
        nombre = texto(datos.get('nombre'), maximo=80)
        if not nombre:
            return jsonify({'error': 'El nombre no puede quedar vacío.'}), 400
        subcategoria.nombre = nombre
    if 'slug' in datos:
        slug = _slug(texto(datos.get('slug'), maximo=90))
        if not slug:
            return jsonify({'error': 'La dirección no puede quedar vacía.'}), 400
        repetida = Subcategoria.query.filter(
            Subcategoria.id != subcategoria.id,
            Subcategoria.categoria_id == subcategoria.categoria_id,
            Subcategoria.slug == slug,
        ).first()
        if repetida:
            return jsonify({'error': 'Ya existe una subcategoría con esa dirección en esta categoría.'}), 409
        subcategoria.slug = slug
    if 'descripcion' in datos:
        subcategoria.descripcion = texto(datos.get('descripcion'), maximo=500) or None
    if 'activo' in datos:
        subcategoria.activo = bool(datos.get('activo'))
    if 'orden' in datos:
        try:
            subcategoria.orden = max(0, int(datos.get('orden')))
        except (TypeError, ValueError):
            return jsonify({'error': 'El orden debe ser un número.'}), 400
    db.session.commit()
    return jsonify({'mensaje': 'Subcategoría actualizada.', 'subcategoria': _serializar_subcategoria(subcategoria)})


@admin_bp.delete('/subcategorias/<int:subcategoria_id>')
@admin_required
def eliminar_subcategoria_admin(_usuario, subcategoria_id):
    subcategoria = db.session.get(Subcategoria, subcategoria_id)
    if not subcategoria:
        return jsonify({'error': 'No encontramos esa subcategoría.'}), 404
    cantidad = Producto.query.filter_by(subcategoria_id=subcategoria.id).count()
    if cantidad:
        subcategoria.activo = False
        for producto in Producto.query.filter_by(subcategoria_id=subcategoria.id).all():
            producto.subcategoria_id = None
        db.session.commit()
        return jsonify({
            'mensaje': 'Subcategoría desactivada y quitada de los productos.',
            'productos_actualizados': cantidad,
        })
    db.session.delete(subcategoria)
    db.session.commit()
    return jsonify({'mensaje': 'Subcategoría eliminada.'})


# ---------------------------------------------------------------------------
# Resumen
# ---------------------------------------------------------------------------


@admin_bp.get('/resumen')
@admin_required
def resumen(_usuario):
    return jsonify(
        {
            'resumen': {
                'productos_activos': Producto.query.filter(Producto.activo.is_(True)).count(),
                'productos_totales': Producto.query.count(),
                'categorias': Categoria.query.count(),
                'pedidos_pendientes': Pedido.query.filter(Pedido.estado == 'PENDIENTE').count(),
                'pedidos_totales': Pedido.query.count(),
                'usuarios': Usuario.query.count(),
                'variantes_sin_stock': Variante.query.filter(Variante.stock <= 0).count(),
                'productos_sin_stock': Producto.query.filter(
                    Producto.variantes.any(Variante.stock <= 0)
                ).count(),
            }
        }
    )


# ---------------------------------------------------------------------------
# Banners del sitio
# ---------------------------------------------------------------------------


@admin_bp.get('/banners')
@admin_required
def listar_banners(_usuario):
    banners = Banner.query.order_by(Banner.ubicacion.asc(), Banner.orden.asc(), Banner.id.asc()).all()
    return jsonify({'banners': [serializar_banner(banner) for banner in banners]})


@admin_bp.put('/banners/<int:banner_id>')
@admin_required
def actualizar_banner(_usuario, banner_id):
    banner = db.session.get(Banner, banner_id)
    if not banner:
        return jsonify({'error': 'No encontramos ese banner.'}), 404

    datos = request.form if request.files else (request.get_json(silent=True) or {})
    if 'titulo' in datos:
        titulo = texto(datos.get('titulo'), maximo=140)
        if not titulo:
            return jsonify({'error': 'El título del banner no puede quedar vacío.'}), 400
        banner.titulo = titulo
    if 'subtitulo' in datos:
        banner.subtitulo = texto(datos.get('subtitulo'), maximo=255) or None
    if 'enlace' in datos:
        banner.enlace = texto(datos.get('enlace'), maximo=255) or None
    if 'texto_boton' in datos:
        banner.texto_boton = texto(datos.get('texto_boton'), maximo=60) or None
    if 'activo' in datos:
        valor = datos.get('activo')
        banner.activo = valor is True or str(valor).strip().lower() in _VERDADEROS

    for campo, actual in (
        ('imagen_desktop', banner.imagen_desktop),
        ('imagen_mobile', banner.imagen_mobile),
    ):
        archivo = request.files.get(campo)
        if archivo:
            try:
                nuevo = guardar_imagen_banner(archivo, banner.ubicacion)
            except ErrorImagen as exc:
                return jsonify({'error': str(exc)}), 400
            setattr(banner, campo, nuevo)
            if actual and actual != nuevo:
                eliminar_archivo_media(actual)

    db.session.commit()
    return jsonify({'banner': serializar_banner(banner)})


# ---------------------------------------------------------------------------
# Usuarios
# ---------------------------------------------------------------------------


@admin_bp.get('/usuarios')
@admin_required
def listar_usuarios(_usuario):
    usuarios = Usuario.query.order_by(Usuario.id.asc()).all()
    return jsonify({
        'usuarios': [
            {
                'id': usuario.id,
                'nombre': usuario.nombre,
                'email': usuario.email,
                'rol': usuario.rol,
                'activo': bool(usuario.activo),
                'google': bool(usuario.google_subject),
                'creado_en': usuario.creado_en.isoformat() if usuario.creado_en else None,
            }
            for usuario in usuarios
        ]
    })


@admin_bp.patch('/usuarios/<int:usuario_id>')
@admin_required
def actualizar_usuario(usuario_actual, usuario_id):
    usuario = db.session.get(Usuario, usuario_id)
    if not usuario:
        return jsonify({'error': 'No encontramos ese usuario.'}), 404

    datos = request.get_json(silent=True) or {}
    if 'activo' in datos:
        usuario.activo = bool(datos['activo'])
    if 'rol' in datos and datos['rol'] in ('ADMIN', 'CLIENTE'):
        usuario.rol = datos['rol']
    db.session.commit()
    return jsonify({'mensaje': 'Usuario actualizado.', 'usuario': {
        'id': usuario.id,
        'nombre': usuario.nombre,
        'email': usuario.email,
        'rol': usuario.rol,
        'activo': bool(usuario.activo),
        'google': bool(usuario.google_subject),
        'creado_en': usuario.creado_en.isoformat() if usuario.creado_en else None,
    }})


@admin_bp.delete('/usuarios/<int:usuario_id>')
@admin_required
def eliminar_usuario(usuario_actual, usuario_id):
    usuario = db.session.get(Usuario, usuario_id)
    if not usuario:
        return jsonify({'error': 'No encontramos ese usuario.'}), 404
    if usuario.id == usuario_actual.id:
        return jsonify({'error': 'No podés eliminar tu propia cuenta mientras estás conectado.'}), 400

    db.session.delete(usuario)
    db.session.commit()
    return jsonify({'mensaje': 'Usuario eliminado.'})


# ---------------------------------------------------------------------------
# Productos
# ---------------------------------------------------------------------------


@admin_bp.get('/productos')
@admin_required
def listar_productos(_usuario):
    """Lista productos para el panel; carga relaciones por lote para evitar consultas repetidas."""
    productos = (
        Producto.query.options(
            selectinload(Producto.imagenes),
            selectinload(Producto.variantes),
            selectinload(Producto.categoria),
            selectinload(Producto.subcategoria),
            selectinload(Producto.subcategoria),
        )
        .order_by(Producto.id.asc())
        .all()
    )
    return jsonify({'productos': [serializar_producto_lista_admin(producto) for producto in productos]})


@admin_bp.get('/productos/<int:producto_id>')
@admin_required
def obtener_producto(_usuario, producto_id):
    """Devuelve el detalle editable, con fotos y variantes cargadas en consultas agrupadas."""
    producto = (
        Producto.query.options(
            selectinload(Producto.imagenes),
            selectinload(Producto.variantes),
            selectinload(Producto.categoria),
        )
        .filter_by(id=producto_id)
        .first()
    )
    if not producto:
        return jsonify({'error': 'No encontramos ese producto.'}), 404
    return jsonify({'producto': serializar_producto(producto)})


@admin_bp.post('/productos')
@admin_required
def crear_producto(_usuario):
    limpio, errores = validar_payload_producto(request.get_json(silent=True))
    if errores:
        return _error_validacion(errores)

    producto = Producto(
        nombre=limpio['nombre'],
        slug=limpio['slug'],
        sku=limpio['sku'],
        categoria_id=limpio['categoria_id'],
        subcategoria_id=limpio['subcategoria_id'],
        precio=limpio['precio'],
        precio_anterior=limpio['precio_anterior'],
        descripcion_corta=limpio['descripcion_corta'],
        descripcion=limpio['descripcion'],
        destacado=limpio['destacado'],
        nuevo=limpio['nuevo'],
        activo=limpio['activo'],
    )
    for variante in limpio['variantes']:
        producto.variantes.append(Variante(**variante))

    try:
        db.session.add(producto)
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({'error': 'Ya existe un producto con ese slug o SKU. Revisá los datos.'}), 409

    return jsonify({'producto': serializar_producto(producto)}), 201


@admin_bp.post('/productos/carga-masiva')
@admin_required
def carga_masiva_productos(_usuario):
    datos_crudos = request.form.get('productos')
    if not datos_crudos:
        return jsonify({'error': 'No llegaron datos de los productos.'}), 400
    import json
    try:
        productos_carga = json.loads(datos_crudos)
    except json.JSONDecodeError:
        return jsonify({'error': 'Los datos de carga rápida tienen un formato inválido.'}), 400
    if not isinstance(productos_carga, list) or not productos_carga:
        return jsonify({'error': 'Seleccioná al menos una imagen.'}), 400

    archivos = request.files.getlist('imagenes')
    if len(archivos) != len(productos_carga):
        return jsonify({'error': 'Cada producto debe tener una imagen.'}), 400

    try:
        categoria_id = a_entero(request.form.get('categoria_id'), minimo=1)
    except ValueError:
        return jsonify({'error': 'Elegí una categoría válida.'}), 400
    categoria = db.session.get(Categoria, categoria_id)
    if categoria is None:
        return jsonify({'error': 'Elegí una categoría válida.'}), 400

    subcategoria_id_crudo = request.form.get('subcategoria_id')
    subcategoria = None
    if subcategoria_id_crudo:
        try:
            subcategoria_id = a_entero(subcategoria_id_crudo, minimo=1)
        except ValueError:
            return jsonify({'error': 'Elegí una subcategoría válida.'}), 400
        subcategoria = db.session.get(Subcategoria, subcategoria_id)
        if subcategoria is None or subcategoria.categoria_id != categoria.id:
            return jsonify({'error': 'La subcategoría no pertenece a la categoría seleccionada.'}), 400

    creados = []
    rutas_guardadas = []
    try:
        for indice, (fila, archivo) in enumerate(zip(productos_carga, archivos)):
            if not isinstance(fila, dict):
                raise ValueError('Formato inválido en una fila.')
            nombre = texto(fila.get('nombre'), maximo=140)
            if not nombre:
                raise ValueError(f'Ingresá el nombre del producto #{indice + 1}.')
            precio = a_entero(fila.get('precio'), minimo=1, maximo=100_000_000)
            stock = a_entero(fila.get('stock'), minimo=0, maximo=1_000_000)
            descripcion = str(fila.get('descripcion') or '').strip()[:5000]
            talle = texto(fila.get('talle') or 'Único', maximo=20) or 'Único'
            color = texto(fila.get('color') or 'Sin especificar', maximo=40) or 'Sin especificar'
            sku = texto(fila.get('sku'), maximo=40) or f'LL-{uuid4().hex[:8].upper()}'

            base_slug = _slug(texto(fila.get('slug'), maximo=160) or nombre) or f'producto-{uuid4().hex[:8]}'
            slug = base_slug
            sufijo = 2
            while Producto.query.filter_by(slug=slug).first():
                slug = f'{base_slug}-{sufijo}'
                sufijo += 1
            if Producto.query.filter_by(sku=sku).first():
                sku = f'LL-{uuid4().hex[:8].upper()}'

            producto = Producto(
                nombre=nombre,
                slug=slug,
                sku=sku,
                categoria_id=categoria.id,
                subcategoria_id=subcategoria.id if subcategoria else None,
                precio=precio,
                descripcion=descripcion or None,
                descripcion_corta=descripcion[:255] or None,
                destacado=False,
                nuevo=True,
                activo=fila.get('activo') is not False,
            )
            producto.variantes.append(Variante(talle=talle, color=color, color_hex='#1c1917', stock=stock))
            db.session.add(producto)
            db.session.flush()

            ruta = guardar_imagen_producto(archivo, producto.slug)
            rutas_guardadas.append(ruta)
            producto.imagenes.append(ProductoImagen(
                archivo=ruta,
                alt_texto=descripcion or nombre,
                orden=1,
                es_principal=True,
            ))
            db.session.flush()
            creados.append(serializar_producto(producto))

        db.session.commit()
        return jsonify({
            'mensaje': f'{len(creados)} producto(s) creado(s).',
            'productos': creados,
        }), 201
    except (ValueError, ErrorImagen) as exc:
        db.session.rollback()
        for ruta in rutas_guardadas:
            eliminar_archivo_media(ruta)
        return jsonify({'error': str(exc)}), 400
    except IntegrityError:
        db.session.rollback()
        for ruta in rutas_guardadas:
            eliminar_archivo_media(ruta)
        return jsonify({'error': 'Ya existe un slug o SKU. Revisá los datos.'}), 409


@admin_bp.put('/productos/<int:producto_id>')
@admin_required
def actualizar_producto(_usuario, producto_id):
    producto, error = _producto_o_404(producto_id)
    if error:
        return error

    limpio, errores = validar_payload_producto(request.get_json(silent=True), producto)
    if errores:
        return _error_validacion(errores)

    try:
        producto.nombre = limpio['nombre']
        producto.slug = limpio['slug']
        producto.sku = limpio['sku']
        producto.categoria_id = limpio['categoria_id']
        producto.subcategoria_id = limpio['subcategoria_id']
        producto.precio = limpio['precio']
        producto.precio_anterior = limpio['precio_anterior']
        producto.descripcion_corta = limpio['descripcion_corta']
        producto.descripcion = limpio['descripcion']
        producto.destacado = limpio['destacado']
        producto.nuevo = limpio['nuevo']
        producto.activo = limpio['activo']

        # Las variantes se reemplazan por las que vienen del formulario.
        # Los pedidos viejos conservan su histórico (pedido_items.variante_id queda en NULL).
        producto.variantes.clear()
        db.session.flush()
        for variante in limpio['variantes']:
            producto.variantes.append(Variante(**variante))
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({'error': 'Ya existe un producto con ese slug o SKU. Revisá los datos.'}), 409

    return jsonify({'producto': serializar_producto(producto)})


@admin_bp.delete('/productos/<int:producto_id>')
@admin_required
def dar_de_baja_producto(_usuario, producto_id):
    """Baja lógica: el producto deja de mostrarse en la tienda pero se conserva."""
    producto, error = _producto_o_404(producto_id)
    if error:
        return error

    producto.activo = False
    db.session.commit()
    return jsonify({'mensaje': 'Producto dado de baja.', 'producto': serializar_producto(producto)})


# ---------------------------------------------------------------------------
# Imágenes de productos
# ---------------------------------------------------------------------------


@admin_bp.post('/productos/<int:producto_id>/imagenes')
@admin_required
def subir_imagen(_usuario, producto_id):
    """Sube una imagen (multipart: archivo, alt_texto, es_principal) y la guarda como WebP."""
    producto, error = _producto_o_404(producto_id)
    if error:
        return error

    try:
        archivo_relativo = guardar_imagen_producto(request.files.get('archivo'), producto.slug)
    except ErrorImagen as exc:
        return jsonify({'error': str(exc)}), 400

    alt_texto = texto(request.form.get('alt_texto'))[:200] or producto.nombre[:200]
    es_principal = (request.form.get('es_principal') or '').strip().lower() in _VERDADEROS

    try:
        max_orden = max((imagen.orden or 0 for imagen in producto.imagenes), default=0)
        if es_principal or len(producto.imagenes) == 0:
            for imagen in producto.imagenes:
                imagen.es_principal = False
            es_principal = True

        nueva = ProductoImagen(
            producto_id=producto.id,
            archivo=archivo_relativo,
            alt_texto=alt_texto,
            orden=max_orden + 1,
            es_principal=es_principal,
        )
        db.session.add(nueva)
        db.session.commit()
    except Exception:  # noqa: BLE001 - si falla la base, no dejamos el archivo huérfano
        db.session.rollback()
        eliminar_archivo_media(archivo_relativo)
        current_app.logger.exception('No se pudo guardar la imagen del producto %s', producto_id)
        return jsonify({'error': 'No pudimos guardar la imagen. Intentá nuevamente.'}), 500

    return jsonify({'imagen': serializar_imagen(nueva)}), 201


@admin_bp.put('/imagenes/<int:imagen_id>')
@admin_required
def actualizar_imagen(_usuario, imagen_id):
    """Actualiza alt, es_principal y/o orden (posición 1..n) de una imagen."""
    imagen, error = _imagen_o_404(imagen_id)
    if error:
        return error

    archivo_nuevo = request.files.get('archivo')
    if archivo_nuevo is not None:
        producto = imagen.producto
        try:
            archivo_relativo = guardar_imagen_producto(archivo_nuevo, producto.slug)
        except ErrorImagen as exc:
            return jsonify({'error': str(exc)}), 400

        archivo_anterior = imagen.archivo
        imagen.archivo = archivo_relativo
        db.session.commit()
        eliminar_archivo_media(archivo_anterior)
        return jsonify({'imagen': serializar_imagen(imagen)})

    datos = request.get_json(silent=True)
    if not isinstance(datos, dict):
        return jsonify({'error': 'El cuerpo de la solicitud debe ser JSON.'}), 400

    producto = imagen.producto
    errores = {}

    if 'alt' in datos:
        alt_limpio = texto(datos.get('alt'))
        if len(alt_limpio) > 200:
            errores['alt'] = 'El texto alternativo no puede superar los 200 caracteres.'
        else:
            imagen.alt_texto = alt_limpio or None

    if 'es_principal' in datos:
        valor = datos.get('es_principal')
        quiere_principal = valor is True or (isinstance(valor, str) and valor.strip().lower() in _VERDADEROS)
        if quiere_principal:
            for hermana in producto.imagenes:
                hermana.es_principal = hermana.id == imagen.id
        elif imagen.es_principal:
            otra = next((hermana for hermana in producto.imagenes if hermana.id != imagen.id), None)
            if otra is not None:
                imagen.es_principal = False
                otra.es_principal = True

    if 'orden' in datos and datos.get('orden') is not None:
        try:
            posicion = a_entero(datos.get('orden'), minimo=1)
        except ValueError:
            errores['orden'] = 'El orden debe ser un número entero mayor o igual a 1.'
        else:
            ordenadas = sorted(producto.imagenes, key=lambda img: (img.orden or 0, img.id))
            if imagen in ordenadas:
                ordenadas.remove(imagen)
                indice = min(max(posicion - 1, 0), len(ordenadas))
                ordenadas.insert(indice, imagen)
                for numero_orden, hermana in enumerate(ordenadas, start=1):
                    hermana.orden = numero_orden

    if errores:
        db.session.rollback()
        return _error_validacion(errores)

    db.session.commit()
    return jsonify({'imagen': serializar_imagen(imagen)})


@admin_bp.delete('/imagenes/<int:imagen_id>')
@admin_required
def eliminar_imagen(_usuario, imagen_id):
    imagen, error = _imagen_o_404(imagen_id)
    if error:
        return error

    producto = imagen.producto
    era_principal = bool(imagen.es_principal)
    archivo = imagen.archivo
    restantes = [hermana for hermana in producto.imagenes if hermana.id != imagen.id]

    db.session.delete(imagen)
    db.session.flush()

    # Si se borró la principal, la primera de las que quedan pasa a serlo.
    if era_principal and restantes:
        restantes[0].es_principal = True

    db.session.commit()
    eliminar_archivo_media(archivo)
    return jsonify({'mensaje': 'Imagen eliminada.'})


# ---------------------------------------------------------------------------
# Pedidos
# ---------------------------------------------------------------------------


@admin_bp.get('/pedidos')
@admin_required
def listar_pedidos(_usuario):
    pedidos = (
        Pedido.query.options(selectinload(Pedido.items))
        .order_by(Pedido.creado_en.desc(), Pedido.id.desc())
        .all()
    )
    return jsonify({'pedidos': [serializar_pedido(pedido) for pedido in pedidos]})


@admin_bp.put('/pedidos/<int:pedido_id>')
@admin_required
def actualizar_estado_pedido(_usuario, pedido_id):
    pedido = db.session.get(Pedido, pedido_id)
    if not pedido:
        return jsonify({'error': 'No encontramos ese pedido.'}), 404

    datos = request.get_json(silent=True) or {}
    estado = texto(datos.get('estado')).upper()
    if estado not in ESTADOS_PEDIDO:
        return jsonify({'error': f'Estado inválido. Usá uno de: {", ".join(ESTADOS_PEDIDO)}.'}), 400

    pedido.estado = estado
    db.session.commit()
    return jsonify({'pedido': serializar_pedido(pedido)})
