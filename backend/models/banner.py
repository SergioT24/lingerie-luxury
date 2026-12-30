from extensions import db

UBICACIONES_BANNER = ('home_hero', 'home_editorial', 'home_outlet')


class Banner(db.Model):
    __tablename__ = 'banners'

    id = db.Column(db.Integer, primary_key=True)
    titulo = db.Column(db.String(140), nullable=False)
    subtitulo = db.Column(db.String(255))
    # Rutas relativas a media/ (ej.: banners/hero-01-desktop.svg) o URLs absolutas.
    imagen_desktop = db.Column(db.String(255), nullable=False)
    imagen_mobile = db.Column(db.String(255))
    enlace = db.Column(db.String(255))
    texto_boton = db.Column(db.String(60))
    ubicacion = db.Column(db.String(30), nullable=False, index=True)  # home_hero | home_editorial | home_outlet
    orden = db.Column(db.Integer, nullable=False, default=1)
    activo = db.Column(db.Boolean, nullable=False, default=True)

    def __repr__(self):
        return f'<Banner {self.ubicacion} #{self.orden}>'
