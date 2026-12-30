"""Creación de pedidos: valida datos, stock y calcula TODOS los importes en el servidor."""
import re
from decimal import Decimal

from flask import current_app
from sqlalchemy import select

from extensions import db
from models import MEDIOS_PAGO, Pedido, PedidoItem, Producto, Variante
from utils.validaciones import a_entero, email_valido, texto

PROVINCIAS = {
    'Ciudad Autónoma de Buenos Aires',
    'Buenos Aires',
    'Catamarca',
    'Chaco',
    'Chubut',
    'Córdoba',
    'Corrientes',
    'Entre Ríos',
    'Formosa',
    'Jujuy',
    'La Pampa',
    'La Rioja',
    'Mendoza',
    'Misiones',
    'Neuquén',
    'Río Negro',
    'Salta',
    'San Juan',
    'San Luis',
    'Santa Cruz',
    'Santa Fe',
    'Santiago del Estero',
    'Tierra del Fuego',
    'Tucumán',
}

MAXIMO_UNIDADES_POR_VARIANTE = 99


class ErrorPedido(Exception):
    """Error de negocio con un mensaje listo para mostrarle a la clienta."""


def crear_pedido(datos, usuario=None) -> Pedido:
    """Crea un pedido pendiente, descuenta stock y devuelve el Pedido ya guardado.

    `datos`: dict con items[] + datos de contacto/envío/pago.
    `usuario`: Usuario autenticado o None (checkout de invitada).
    """
    if not isinstance(datos, dict):
        raise ErrorPedido('El cuerpo de la solicitud debe ser JSON.')

    # ---------- 1. Productos y cantidades ----------
    items = datos.get('items')
    if not isinstance(items, list) or len(items) == 0:
        raise ErrorPedido('Tu pedido no tiene productos.')
    if len(items) > 50:
        raise ErrorPedido('El pedido tiene demasiados productos distintos.')

    agrupados = {}
    for indice, item in enumerate(items, start=1):
        if not isinstance(item, dict):
            raise ErrorPedido(f'El producto #{indice} del pedido tiene un formato inválido.')
        try:
            producto_id = a_entero(item.get('producto_id'), minimo=1)
            cantidad = a_entero(item.get('cantidad'), minimo=1, maximo=MAXIMO_UNIDADES_POR_VARIANTE)
        except ValueError as exc:
            raise ErrorPedido(f'El producto #{indice} tiene un id o una cantidad inválidos.') from exc

        talle = texto(item.get('talle'), maximo=20)
        color = texto(item.get('color'), maximo=40)
        if not talle or not color:
            raise ErrorPedido(f'Elegí talle y color para el producto #{indice}.')

        clave = (producto_id, talle, color)
        if clave in agrupados:
            agrupados[clave]['cantidad'] += cantidad
        else:
            agrupados[clave] = {'producto_id': producto_id, 'talle': talle, 'color': color, 'cantidad': cantidad}
        if agrupados[clave]['cantidad'] > MAXIMO_UNIDADES_POR_VARIANTE:
            raise ErrorPedido(f'La cantidad máxima por variante es {MAXIMO_UNIDADES_POR_VARIANTE} unidades.')

    # ---------- 2. Datos de contacto, envío y pago ----------
    nombre = texto(datos.get('nombre'), maximo=160)
    email = texto(datos.get('email'), maximo=160).lower()
    telefono = texto(datos.get('telefono'), maximo=40)
    direccion = texto(datos.get('direccion'), maximo=200)
    ciudad = texto(datos.get('ciudad'), maximo=100)
    provincia = texto(datos.get('provincia'), maximo=100)
    codigo_postal = texto(datos.get('codigo_postal'), maximo=12)
    medio_pago = texto(datos.get('medio_pago'), maximo=30).lower()
    notas = texto(datos.get('notas'), maximo=1000)

    if len(nombre) < 2:
        raise ErrorPedido('Ingresá tu nombre y apellido.')
    if not email_valido(email):
        raise ErrorPedido('Ingresá un email válido.')
    if len(re.sub(r'\D', '', telefono)) < 8:
        raise ErrorPedido('Ingresá un teléfono de contacto válido.')
    if len(direccion) < 5:
        raise ErrorPedido('Ingresá la dirección de entrega (calle, número, piso y depto.).')
    if len(ciudad) < 2:
        raise ErrorPedido('Ingresá tu ciudad o localidad.')
    if provincia not in PROVINCIAS:
        raise ErrorPedido('Elegí una provincia válida.')
    if not re.fullmatch(r'\d{4}', codigo_postal):
        raise ErrorPedido('El código postal debe tener 4 dígitos.')
    if medio_pago not in MEDIOS_PAGO:
        raise ErrorPedido('Elegí un medio de pago válido.')

    # ---------- 3. Stock real y precios de la base (nunca del navegador) ----------
    pedido = Pedido(
        usuario_id=usuario.id if usuario else None,
        estado='PENDIENTE',
        nombre=nombre,
        email=email,
        telefono=telefono,
        direccion=direccion,
        ciudad=ciudad,
        provincia=provincia,
        codigo_postal=codigo_postal,
        medio_pago=medio_pago,
        notas=notas or None,
        subtotal=Decimal('0.00'),
        envio=Decimal('0.00'),
        total=Decimal('0.00'),
    )

    subtotal = Decimal('0.00')

    try:
        for linea in agrupados.values():
            producto = db.session.get(Producto, linea['producto_id'])
            if not producto or not producto.activo:
                raise ErrorPedido('Uno de los productos de tu pedido ya no está disponible.')

            # Bloquea la fila de la variante hasta terminar la transacción (evita sobreventa).
            variante = db.session.execute(
                select(Variante)
                .where(
                    Variante.producto_id == producto.id,
                    Variante.talle == linea['talle'],
                    Variante.color == linea['color'],
                )
                .with_for_update()
            ).scalar_one_or_none()

            if variante is None:
                raise ErrorPedido(
                    f'La combinación {linea["talle"]} / {linea["color"]} de "{producto.nombre}" ya no está disponible.'
                )

            if variante.stock < linea['cantidad']:
                if variante.stock <= 0:
                    raise ErrorPedido(f'"{producto.nombre}" ({linea["talle"]} / {linea["color"]}) está agotado.')
                raise ErrorPedido(
                    f'Solo quedan {variante.stock} unidades de "{producto.nombre}" '
                    f'en talle {linea["talle"]} color {linea["color"]}.'
                )

            precio = Decimal(producto.precio).quantize(Decimal('0.01'))
            subtotal_linea = (precio * linea['cantidad']).quantize(Decimal('0.01'))
            variante.stock -= linea['cantidad']
            subtotal += subtotal_linea

            pedido.items.append(
                PedidoItem(
                    producto_id=producto.id,
                    variante_id=variante.id,
                    nombre_producto=producto.nombre,
                    talle=variante.talle,
                    color=variante.color,
                    cantidad=linea['cantidad'],
                    precio_unitario=precio,
                    subtotal=subtotal_linea,
                )
            )

        monto_envio_gratis = Decimal(str(current_app.config['MONTO_ENVIO_GRATIS'])).quantize(Decimal('0.01'))
        costo_envio = Decimal(str(current_app.config['COSTO_ENVIO'])).quantize(Decimal('0.01'))
        envio = Decimal('0.00') if subtotal >= monto_envio_gratis else costo_envio

        pedido.subtotal = subtotal
        pedido.envio = envio
        pedido.total = subtotal + envio

        db.session.add(pedido)
        db.session.flush()  # asigna el id para armar el número de pedido
        pedido.numero = f'LL-{pedido.id:06d}'
        db.session.commit()
    except ErrorPedido:
        db.session.rollback()
        raise
    except Exception as exc:  # pragma: no cover - salvaguarda ante fallos inesperados
        db.session.rollback()
        current_app.logger.exception('Error al crear pedido: %s', exc)
        raise ErrorPedido('No pudimos registrar tu pedido. Intentá nuevamente en unos minutos.') from exc

    return pedido
