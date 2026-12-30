from extensions import db
from models.usuario import ahora_utc

ESTADOS_PEDIDO = ('PENDIENTE', 'PAGADO', 'PREPARANDO', 'ENVIADO', 'ENTREGADO', 'CANCELADO')
MEDIOS_PAGO = ('tarjeta', 'mercadopago', 'transferencia')


class Pedido(db.Model):
    __tablename__ = 'pedidos'

    id = db.Column(db.Integer, primary_key=True)
    # Se completa después del flush como LL-000001 (único).
    numero = db.Column(db.String(20), unique=True, index=True)
    usuario_id = db.Column(
        db.Integer, db.ForeignKey('usuarios.id', ondelete='SET NULL'), nullable=True, index=True
    )
    estado = db.Column(db.String(20), nullable=False, default='PENDIENTE', index=True)

    # Datos de contacto y envío (se guardan como snapshot del momento de la compra).
    nombre = db.Column(db.String(160), nullable=False)
    email = db.Column(db.String(160), nullable=False)
    telefono = db.Column(db.String(40), nullable=False)
    direccion = db.Column(db.String(200), nullable=False)
    ciudad = db.Column(db.String(100), nullable=False)
    provincia = db.Column(db.String(100), nullable=False)
    codigo_postal = db.Column(db.String(12), nullable=False)
    medio_pago = db.Column(db.String(30), nullable=False)
    notas = db.Column(db.Text)

    # Importes calculados SIEMPRE en el servidor.
    subtotal = db.Column(db.Numeric(10, 2), nullable=False)
    envio = db.Column(db.Numeric(10, 2), nullable=False)
    total = db.Column(db.Numeric(10, 2), nullable=False)

    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=ahora_utc, server_default=db.func.now())
    actualizado_en = db.Column(
        db.DateTime(timezone=True), nullable=False, default=ahora_utc, onupdate=ahora_utc, server_default=db.func.now()
    )

    usuario = db.relationship('Usuario', back_populates='pedidos')
    items = db.relationship(
        'PedidoItem', back_populates='pedido', cascade='all, delete-orphan', order_by='PedidoItem.id'
    )

    def __repr__(self):
        return f'<Pedido {self.numero} ({self.estado})>'


class PedidoItem(db.Model):
    __tablename__ = 'pedido_items'

    id = db.Column(db.Integer, primary_key=True)
    pedido_id = db.Column(db.Integer, db.ForeignKey('pedidos.id', ondelete='CASCADE'), nullable=False, index=True)
    # Si el producto o la variante se borran en el futuro, el pedido conserva su histórico.
    producto_id = db.Column(db.Integer, db.ForeignKey('productos.id', ondelete='SET NULL'), nullable=True)
    variante_id = db.Column(db.Integer, db.ForeignKey('variantes.id', ondelete='SET NULL'), nullable=True)

    nombre_producto = db.Column(db.String(140), nullable=False)
    talle = db.Column(db.String(20), nullable=False)
    color = db.Column(db.String(40), nullable=False)
    cantidad = db.Column(db.Integer, nullable=False)
    precio_unitario = db.Column(db.Numeric(10, 2), nullable=False)
    subtotal = db.Column(db.Numeric(10, 2), nullable=False)

    pedido = db.relationship('Pedido', back_populates='items')

    def __repr__(self):
        return f'<PedidoItem {self.cantidad} x {self.nombre_producto}>'
