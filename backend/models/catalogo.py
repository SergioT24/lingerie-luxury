from sqlalchemy import UniqueConstraint

from extensions import db
from models.usuario import ahora_utc


class Categoria(db.Model):
    __tablename__ = 'categorias'

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(80), nullable=False)
    slug = db.Column(db.String(90), nullable=False, unique=True, index=True)
    descripcion = db.Column(db.Text)
    imagen = db.Column(db.String(255))
    orden = db.Column(db.Integer, nullable=False, default=0)
    activo = db.Column(db.Boolean, nullable=False, default=True)

    productos = db.relationship('Producto', back_populates='categoria', lazy='select')
    subcategorias = db.relationship(
        'Subcategoria',
        back_populates='categoria',
        cascade='all, delete-orphan',
        order_by='Subcategoria.orden, Subcategoria.nombre',
    )

    def __repr__(self):
        return f'<Categoria {self.slug}>'


class Subcategoria(db.Model):
    __tablename__ = 'subcategorias'

    id = db.Column(db.Integer, primary_key=True)
    categoria_id = db.Column(
        db.Integer, db.ForeignKey('categorias.id', ondelete='CASCADE'), nullable=False, index=True
    )
    nombre = db.Column(db.String(80), nullable=False)
    slug = db.Column(db.String(90), nullable=False, index=True)
    descripcion = db.Column(db.Text)
    activo = db.Column(db.Boolean, nullable=False, default=True)
    orden = db.Column(db.Integer, nullable=False, default=0)

    categoria = db.relationship('Categoria', back_populates='subcategorias')
    productos = db.relationship('Producto', back_populates='subcategoria', lazy='select')

    __table_args__ = (
        UniqueConstraint('categoria_id', 'slug', name='uq_subcategoria_categoria_slug'),
    )

    def __repr__(self):
        return f'<Subcategoria {self.slug}>'


class Producto(db.Model):
    __tablename__ = 'productos'

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(140), nullable=False)
    slug = db.Column(db.String(160), nullable=False, unique=True, index=True)
    sku = db.Column(db.String(40), nullable=False, unique=True)
    categoria_id = db.Column(
        db.Integer, db.ForeignKey('categorias.id', ondelete='RESTRICT'), nullable=False, index=True
    )
    subcategoria_id = db.Column(
        db.Integer, db.ForeignKey('subcategorias.id', ondelete='SET NULL'), nullable=True, index=True
    )
    precio = db.Column(db.Numeric(10, 2), nullable=False)
    precio_anterior = db.Column(db.Numeric(10, 2))
    descripcion_corta = db.Column(db.String(255))
    descripcion = db.Column(db.Text)
    destacado = db.Column(db.Boolean, nullable=False, default=False)
    nuevo = db.Column(db.Boolean, nullable=False, default=False)
    # Baja lógica: si es False no se muestra en la tienda, pero se conserva.
    activo = db.Column(db.Boolean, nullable=False, default=True)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=ahora_utc, server_default=db.func.now())
    actualizado_en = db.Column(
        db.DateTime(timezone=True), nullable=False, default=ahora_utc, onupdate=ahora_utc, server_default=db.func.now()
    )

    categoria = db.relationship('Categoria', back_populates='productos')
    subcategoria = db.relationship('Subcategoria', back_populates='productos')
    imagenes = db.relationship(
        'ProductoImagen',
        back_populates='producto',
        cascade='all, delete-orphan',
        order_by='ProductoImagen.orden, ProductoImagen.id',
    )
    variantes = db.relationship(
        'Variante', back_populates='producto', cascade='all, delete-orphan', order_by='Variante.id'
    )

    @property
    def en_oferta(self):
        return self.precio_anterior is not None and self.precio_anterior > self.precio

    @property
    def imagen_principal(self):
        if not self.imagenes:
            return None
        for imagen in self.imagenes:
            if imagen.es_principal:
                return imagen
        return self.imagenes[0]

    @property
    def imagen_hover(self):
        principal = self.imagen_principal
        for imagen in self.imagenes:
            if imagen is not principal:
                return imagen
        return None

    @property
    def stock_total(self):
        return sum((variante.stock or 0) for variante in self.variantes)

    def __repr__(self):
        return f'<Producto {self.slug}>'


class ProductoImagen(db.Model):
    __tablename__ = 'producto_imagenes'

    id = db.Column(db.Integer, primary_key=True)
    producto_id = db.Column(
        db.Integer, db.ForeignKey('productos.id', ondelete='CASCADE'), nullable=False, index=True
    )
    # Ruta relativa dentro de media/ (ej.: productos/conjunto-encaje-noir/abc123.webp)
    # o una URL absoluta si algún día se migra a un storage externo (S3, Cloudinary...).
    archivo = db.Column(db.String(255), nullable=False)
    alt_texto = db.Column(db.String(200))
    orden = db.Column(db.Integer, nullable=False, default=1)
    es_principal = db.Column(db.Boolean, nullable=False, default=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=ahora_utc, server_default=db.func.now())

    producto = db.relationship('Producto', back_populates='imagenes')

    def __repr__(self):
        return f'<ProductoImagen {self.id} ({self.archivo})>'


class Variante(db.Model):
    __tablename__ = 'variantes'

    id = db.Column(db.Integer, primary_key=True)
    producto_id = db.Column(
        db.Integer, db.ForeignKey('productos.id', ondelete='CASCADE'), nullable=False, index=True
    )
    talle = db.Column(db.String(20), nullable=False)
    color = db.Column(db.String(40), nullable=False)
    color_hex = db.Column(db.String(7), nullable=False, default='#1c1917')
    stock = db.Column(db.Integer, nullable=False, default=0)

    producto = db.relationship('Producto', back_populates='variantes')

    __table_args__ = (
        UniqueConstraint('producto_id', 'talle', 'color', name='uq_variante_producto_talle_color'),
        db.CheckConstraint('stock >= 0', name='ck_variante_stock_no_negativo'),
    )

    def __repr__(self):
        return f'<Variante {self.talle}/{self.color} stock={self.stock}>'
