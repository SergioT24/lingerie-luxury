"""Pedidos: creación (invitada o clienta logueada) y listado de pedidos propios."""
from flask import Blueprint, jsonify, request
from sqlalchemy.orm import selectinload

from models import Pedido
from services.pedidos_service import ErrorPedido, crear_pedido
from services.notificaciones_pedido_service import enviar_confirmacion_pedido
from utils.auth import token_required, usuario_actual_opcional
from utils.serializers import serializar_pedido

pedidos_bp = Blueprint('pedidos', __name__, url_prefix='/api/pedidos')


@pedidos_bp.route('', methods=['POST'])
def crear():
    """Crea un pedido. El servidor calcula precios, envío y total; nunca confía en el navegador.

    Si viene un token válido, el pedido queda asociado a esa clienta; si no, se toma como invitada.
    """
    datos = request.get_json(silent=True)
    usuario = usuario_actual_opcional()
    try:
        pedido = crear_pedido(datos, usuario)
    except ErrorPedido as exc:
        return jsonify({'error': str(exc)}), 400
    notificaciones = enviar_confirmacion_pedido(pedido)
    return jsonify({
        'pedido': serializar_pedido(pedido),
        'notificaciones': notificaciones,
    }), 201


@pedidos_bp.get('/mios')
@token_required
def mis_pedidos(usuario):
    pedidos = (
        Pedido.query.options(selectinload(Pedido.items))
        .filter(Pedido.usuario_id == usuario.id)
        .order_by(Pedido.creado_en.desc(), Pedido.id.desc())
        .all()
    )
    return jsonify({'pedidos': [serializar_pedido(pedido) for pedido in pedidos]})
