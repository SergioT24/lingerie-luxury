"""Rutas públicas del catálogo. No requieren sesión."""
from flask import Blueprint, jsonify, request
from sqlalchemy import or_
from sqlalchemy.orm import selectinload

from models import Banner, Categoria, Subcategoria, Producto
from utils.serializers import serializar_banner, serializar_categoria, serializar_producto

public_bp = Blueprint('public', __name__, url_prefix='/api')

_VERDADEROS = ('true', '1', 'si', 'sí', 'on')


@public_bp.get('/categorias')
def listar_categorias():
    categorias = (
        Categoria.query.filter(Categoria.activo.is_(True))
        .order_by(Categoria.orden.asc(), Categoria.id.asc())
        .all()
    )
    return jsonify({'categorias': [serializar_categoria(categoria) for categoria in categorias]})


@public_bp.get('/productos')
def listar_productos():
    """Lista productos activos. Filtros opcionales: categoria, promos, nuevo, destacado, q."""
    # Carga fotos y variantes por lote para que listar el catálogo no dispare consultas por producto.
    consulta = Producto.query.options(
        selectinload(Producto.imagenes),
        selectinload(Producto.variantes),
        selectinload(Producto.categoria),
        selectinload(Producto.subcategoria),
        selectinload(Producto.subcategoria),
    ).filter(Producto.activo.is_(True))

    categoria_slug = (request.args.get('categoria') or '').strip()
    if categoria_slug and categoria_slug != 'todo':
        consulta = consulta.join(Categoria).filter(Categoria.slug == categoria_slug)

    subcategoria_slug = (request.args.get('subcategoria') or '').strip()
    if subcategoria_slug and subcategoria_slug != 'todo':
        consulta = consulta.join(Subcategoria, Producto.subcategoria_id == Subcategoria.id).filter(
            Subcategoria.slug == subcategoria_slug,
            Subcategoria.activo.is_(True),
            Subcategoria.categoria_id == Categoria.id,
        )

    if (request.args.get('promos') or request.args.get('outlet') or '').strip().lower() in _VERDADEROS:
        consulta = consulta.filter(Producto.precio_anterior.isnot(None), Producto.precio_anterior > Producto.precio)

    if (request.args.get('nuevo') or '').strip().lower() in _VERDADEROS:
        consulta = consulta.filter(Producto.nuevo.is_(True))

    if (request.args.get('destacado') or '').strip().lower() in _VERDADEROS:
        consulta = consulta.filter(Producto.destacado.is_(True))

    q = (request.args.get('q') or '').strip()[:80]
    if q:
        patron = f'%{q}%'
        consulta = consulta.filter(
            or_(
                Producto.nombre.ilike(patron),
                Producto.descripcion_corta.ilike(patron),
                Producto.sku.ilike(patron),
                Producto.categoria.has(Categoria.nombre.ilike(patron)),
            )
        )

    productos = consulta.order_by(Producto.id.asc()).all()
    return jsonify({'productos': [serializar_producto(producto) for producto in productos]})


@public_bp.get('/productos/<string:slug>')
def obtener_producto(slug):
    producto = (
        Producto.query.options(
            selectinload(Producto.imagenes),
            selectinload(Producto.variantes),
            selectinload(Producto.categoria),
        )
        .filter(Producto.slug == slug, Producto.activo.is_(True))
        .first()
    )
    if not producto:
        return jsonify({'error': 'No encontramos ese producto.'}), 404
    return jsonify({'producto': serializar_producto(producto)})


@public_bp.get('/banners')
def listar_banners():
    """Banners activos. Filtro opcional: ubicacion (home_hero | home_editorial | home_outlet)."""
    consulta = Banner.query.filter(Banner.activo.is_(True))
    ubicacion = (request.args.get('ubicacion') or '').strip()
    if ubicacion:
        consulta = consulta.filter(Banner.ubicacion == ubicacion)
    banners = consulta.order_by(Banner.ubicacion.asc(), Banner.orden.asc(), Banner.id.asc()).all()
    return jsonify({'banners': [serializar_banner(banner) for banner in banners]})
