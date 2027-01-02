"""Validación y normalización del payload de productos (alta y edición del panel)."""
from decimal import Decimal, InvalidOperation
from uuid import uuid4

from extensions import db
from models import Categoria, Subcategoria, Producto
from utils.validaciones import PATRON_HEX, PATRON_SLUG, a_decimal, a_entero, slugify, texto

MAXIMO_VARIANTES = 200


def _a_booleano(valor, por_defecto=False):
    if valor is None:
        return por_defecto
    if isinstance(valor, bool):
        return valor
    if isinstance(valor, (int, float)):
        return bool(valor)
    return str(valor).strip().lower() in ('true', '1', 'on', 'si', 'sí', 'yes')


def _sku_unico(candidato, producto=None):
    consulta = Producto.query.filter(Producto.sku == candidato)
    if producto is not None:
        consulta = consulta.filter(Producto.id != producto.id)
    return consulta.first() is None


def _generar_sku(producto=None):
    for _ in range(20):
        candidato = f'LL-{uuid4().hex[:6].upper()}'
        if _sku_unico(candidato, producto):
            return candidato
    return f'LL-{uuid4().hex[:12].upper()}'


def validar_payload_producto(datos, producto=None):
    """Devuelve (datos_limpios, errores).

    `producto` es el Producto existente cuando se edita (None al crear).
    Si hay errores, datos_limpios es None.
    """
    if not isinstance(datos, dict):
        return None, {'general': 'El cuerpo de la solicitud debe ser JSON.'}

    errores = {}

    # ---------- Nombre ----------
    nombre = texto(datos.get('nombre'), maximo=140)
    if not nombre:
        errores['nombre'] = 'Ingresá el nombre del producto.'

    # ---------- Slug ----------
    slug_entrada = texto(datos.get('slug'), maximo=160).lower()
    if slug_entrada:
        slug = slug_entrada
        if not PATRON_SLUG.match(slug):
            errores['slug'] = 'El slug solo puede tener minúsculas, números y guiones (ej.: conjunto-encaje-noir).'
    else:
        slug = slugify(nombre)
        if nombre and not slug:
            errores['slug'] = 'No pudimos armar el slug con ese nombre. Escribilo a mano.'

    if 'slug' not in errores and slug:
        consulta = Producto.query.filter(Producto.slug == slug)
        if producto is not None:
            consulta = consulta.filter(Producto.id != producto.id)
        if consulta.first() is not None:
            errores['slug'] = 'Ya existe otro producto con ese slug (dirección web).'

    # ---------- SKU ----------
    sku = texto(datos.get('sku'), maximo=40).upper()
    if sku:
        if not _sku_unico(sku, producto):
            errores['sku'] = 'Ya existe otro producto con ese SKU.'
    else:
        sku = _generar_sku(producto)

    # ---------- Categoría ----------
    categoria = None
    try:
        categoria_id = a_entero(datos.get('categoria_id'), minimo=1)
        categoria = db.session.get(Categoria, categoria_id)
    except ValueError:
        categoria = None
    if categoria is None:
        errores['categoria_id'] = 'Elegí una categoría válida.'

    subcategoria = None
    subcategoria_cruda = datos.get('subcategoria_id')
    if subcategoria_cruda not in (None, ''):
        try:
            subcategoria_id = a_entero(subcategoria_cruda, minimo=1)
            subcategoria = db.session.get(Subcategoria, subcategoria_id)
        except ValueError:
            subcategoria = None
        if subcategoria is None:
            errores['subcategoria_id'] = 'Elegí una subcategoría válida.'
        elif categoria is not None and subcategoria.categoria_id != categoria.id:
            subcategoria = None
            errores['subcategoria_id'] = 'La subcategoría no pertenece a la categoría seleccionada.'

    # ---------- Precios ----------
    precio = None
    try:
        precio = a_decimal(datos.get('precio'))
        if precio <= 0:
            raise ValueError('precio no positivo')
    except ValueError:
        precio = None
        errores['precio'] = 'Ingresá un precio de venta mayor a cero.'

    precio_anterior = None
    if datos.get('precio_anterior') not in (None, ''):
        try:
            precio_anterior = a_decimal(datos.get('precio_anterior'))
            if precio_anterior <= 0:
                raise ValueError('precio anterior no positivo')
            if precio is not None and precio_anterior <= precio:
                errores['precio_anterior'] = 'El precio anterior debe ser mayor al precio de venta (o dejalo vacío).'
        except ValueError:
            precio_anterior = None
            errores['precio_anterior'] = 'Ingresá un número válido o dejalo vacío.'

    # Evita precios con fracciones de centavo, no representables en la carga rápida del panel.
    try:
        if precio is not None and precio != precio.quantize(Decimal('1')):
            errores['precio'] = 'Ingresá un precio en pesos enteros (sin centavos).'
        if precio_anterior is not None and precio_anterior != precio_anterior.quantize(Decimal('1')):
            errores['precio_anterior'] = 'Ingresá un precio en pesos enteros (sin centavos).'
    except InvalidOperation:
        errores['precio'] = 'El precio supera el máximo permitido.'

    # ---------- Textos ----------
    descripcion_corta_cruda = texto(datos.get('descripcion_corta'))
    if len(descripcion_corta_cruda) > 255:
        errores['descripcion_corta'] = 'La descripción corta no puede superar los 255 caracteres.'
    descripcion_corta = descripcion_corta_cruda[:255]

    descripcion_cruda = '' if datos.get('descripcion') is None else str(datos.get('descripcion')).strip()
    if len(descripcion_cruda) > 5000:
        errores['descripcion'] = 'La descripción no puede superar los 5000 caracteres.'
    descripcion = descripcion_cruda[:5000]

    # ---------- Variantes ----------
    variantes_entrada = datos.get('variantes')
    variantes = []
    if not isinstance(variantes_entrada, list) or len(variantes_entrada) == 0:
        errores['variantes'] = 'Agregá al menos una variante con talle, color y stock.'
    elif len(variantes_entrada) > MAXIMO_VARIANTES:
        errores['variantes'] = f'El producto no puede tener más de {MAXIMO_VARIANTES} variantes.'
    else:
        vistas = set()
        for indice, item in enumerate(variantes_entrada, start=1):
            if not isinstance(item, dict):
                errores['variantes'] = f'La variante #{indice} tiene un formato inválido.'
                break
            talle = texto(item.get('talle'), maximo=20)
            color = texto(item.get('color'), maximo=40)
            if not talle or not color:
                errores['variantes'] = f'Completá talle y color en la variante #{indice} (o quitala).'
                break
            try:
                stock = a_entero(item.get('stock'), minimo=0, maximo=1_000_000)
            except ValueError:
                errores['variantes'] = f'El stock de la variante #{indice} debe ser un entero mayor o igual a 0.'
                break
            color_hex = str(item.get('color_hex') or '').strip().lower()
            if not PATRON_HEX.match(color_hex):
                color_hex = '#1c1917'
            clave = (talle.lower(), color.lower())
            if clave in vistas:
                errores['variantes'] = f'La combinación {talle} / {color} está repetida.'
                break
            vistas.add(clave)
            variantes.append({'talle': talle, 'color': color, 'color_hex': color_hex, 'stock': stock})

    if errores:
        return None, errores

    limpio = {
        'nombre': nombre,
        'slug': slug,
        'sku': sku,
        'categoria_id': categoria.id,
        'subcategoria_id': subcategoria.id if subcategoria else None,
        'precio': precio,
        'precio_anterior': precio_anterior,
        'descripcion_corta': descripcion_corta or None,
        'descripcion': descripcion or None,
        'destacado': _a_booleano(datos.get('destacado'), False),
        'nuevo': _a_booleano(datos.get('nuevo'), False),
        'activo': _a_booleano(datos.get('activo'), True),
        'variantes': variantes,
    }
    return limpio, {}
