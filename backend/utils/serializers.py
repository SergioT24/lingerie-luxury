"""Convierte modelos SQLAlchemy en diccionarios JSON con la forma que espera el frontend."""
from decimal import Decimal


def url_media(archivo):
    """'productos/x/abc.webp' -> '/media/productos/x/abc.webp'.

    Si ya es una URL absoluta (http...) o una ruta /media/..., se devuelve tal cual.
    """
    if not archivo:
        return None
    archivo = str(archivo).strip()
    if archivo.startswith(('http://', 'https://', '/media/', 'data:')):
        return archivo
    return f"/media/{archivo.lstrip('/')}"


def numero(valor):
    """Decimal -> float para que viaje como número JSON (no como string)."""
    if valor is None:
        return None
    if isinstance(valor, Decimal):
        return float(valor)
    return valor


# ---------------------------------------------------------------------------
# Catálogo
# ---------------------------------------------------------------------------


def serializar_categoria(categoria):
    return {
        'id': categoria.id,
        'nombre': categoria.nombre,
        'slug': categoria.slug,
        'descripcion': categoria.descripcion or '',
        'imagen': url_media(categoria.imagen),
        'orden': categoria.orden,
        'subcategorias': [
            {
                'id': subcategoria.id,
                'nombre': subcategoria.nombre,
                'slug': subcategoria.slug,
                'descripcion': subcategoria.descripcion or '',
                'orden': subcategoria.orden,
                'activo': bool(subcategoria.activo),
            }
            for subcategoria in categoria.subcategorias
            if subcategoria.activo
        ],
    }


def serializar_imagen(imagen):
    return {
        'id': imagen.id,
        'url': url_media(imagen.archivo),
        'alt': imagen.alt_texto or '',
        'orden': imagen.orden,
        'es_principal': bool(imagen.es_principal),
    }


def serializar_producto(producto):
    """Ficha completa del producto (misma forma que el catálogo demo)."""
    imagenes = [serializar_imagen(imagen) for imagen in producto.imagenes]
    principal = producto.imagen_principal
    hover = producto.imagen_hover

    colores = []
    talles = []
    variantes = []
    for variante in producto.variantes:
        if not any(color['nombre'] == variante.color for color in colores):
            colores.append({'nombre': variante.color, 'hex': variante.color_hex})
        if variante.talle not in talles:
            talles.append(variante.talle)
        variantes.append(
            {
                'id': variante.id,
                'talle': variante.talle,
                'color': variante.color,
                'color_hex': variante.color_hex,
                'stock': variante.stock,
            }
        )

    categoria = producto.categoria
    subcategoria = producto.subcategoria
    return {
        'id': producto.id,
        'nombre': producto.nombre,
        'slug': producto.slug,
        'sku': producto.sku,
        'categoria': (
            {'id': categoria.id, 'nombre': categoria.nombre, 'slug': categoria.slug} if categoria else None
        ),
        'categoria_id': producto.categoria_id,
        'subcategoria': (
            {'id': subcategoria.id, 'nombre': subcategoria.nombre, 'slug': subcategoria.slug}
            if subcategoria else None
        ),
        'subcategoria_id': producto.subcategoria_id,
        'precio': numero(producto.precio),
        'precio_anterior': numero(producto.precio_anterior),
        'en_oferta': bool(producto.en_oferta),
        'descripcion_corta': producto.descripcion_corta or '',
        'descripcion': producto.descripcion or '',
        'destacado': bool(producto.destacado),
        'nuevo': bool(producto.nuevo),
        'activo': bool(producto.activo),
        'imagen_principal': url_media(principal.archivo) if principal else None,
        'imagen_hover': url_media(hover.archivo) if hover else None,
        'imagenes': imagenes,
        'colores': colores,
        'talles': talles,
        'variantes': variantes,
    }


def serializar_producto_lista_admin(producto):
    """Fila de la tabla del panel de administración."""
    principal = producto.imagen_principal
    colores_sin_stock = []
    for variante in producto.variantes:
        if variante.stock <= 0 and not any(
            color['nombre'].lower() == variante.color.lower()
            for color in colores_sin_stock
        ):
            colores_sin_stock.append({
                'nombre': variante.color,
                'hex': variante.color_hex,
            })
    return {
        'id': producto.id,
        'nombre': producto.nombre,
        'slug': producto.slug,
        'sku': producto.sku,
        'categoria': producto.categoria.nombre if producto.categoria else 'Sin categoría',
        'subcategoria': producto.subcategoria.nombre if producto.subcategoria else None,
        'subcategoria_id': producto.subcategoria_id,
        'precio': numero(producto.precio),
        'precio_anterior': numero(producto.precio_anterior),
        'activo': bool(producto.activo),
        'nuevo': bool(producto.nuevo),
        'destacado': bool(producto.destacado),
        'imagen_principal': url_media(principal.archivo) if principal else None,
        'stock_total': producto.stock_total,
        'tiene_stock_agotado': any(variante.stock <= 0 for variante in producto.variantes),
        'colores_sin_stock': colores_sin_stock,
    }


def serializar_banner(banner):
    return {
        'id': banner.id,
        'titulo': banner.titulo,
        'subtitulo': banner.subtitulo or '',
        'imagen_desktop': url_media(banner.imagen_desktop),
        'imagen_mobile': url_media(banner.imagen_mobile or banner.imagen_desktop),
        'enlace': banner.enlace or '',
        'texto_boton': banner.texto_boton or '',
        'ubicacion': banner.ubicacion,
        'orden': banner.orden,
    }


# ---------------------------------------------------------------------------
# Usuarios y pedidos
# ---------------------------------------------------------------------------


def serializar_usuario(usuario):
    """Nunca incluye la contraseña ni el hash."""
    return {
        'id': usuario.id,
        'nombre': usuario.nombre,
        'email': usuario.email,
        'rol': usuario.rol,
    }


def serializar_pedido(pedido):
    return {
        'id': pedido.id,
        'numero': pedido.numero,
        'estado': pedido.estado,
        'usuario_id': pedido.usuario_id,
        'nombre': pedido.nombre,
        'email': pedido.email,
        'telefono': pedido.telefono,
        'direccion': pedido.direccion,
        'ciudad': pedido.ciudad,
        'provincia': pedido.provincia,
        'codigo_postal': pedido.codigo_postal,
        'medio_pago': pedido.medio_pago,
        'notas': pedido.notas or '',
        'subtotal': numero(pedido.subtotal),
        'envio': numero(pedido.envio),
        'total': numero(pedido.total),
        'creado_en': pedido.creado_en.isoformat() if pedido.creado_en else None,
        'items': [
            {
                'id': item.id,
                'producto_id': item.producto_id,
                'nombre_producto': item.nombre_producto,
                'talle': item.talle,
                'color': item.color,
                'cantidad': item.cantidad,
                'precio_unitario': numero(item.precio_unitario),
                'subtotal': numero(item.subtotal),
            }
            for item in pedido.items
        ],
    }
