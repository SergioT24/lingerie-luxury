from datetime import datetime, timezone

from extensions import db


def ahora_utc():
    return datetime.now(timezone.utc)


class Usuario(db.Model):
    __tablename__ = 'usuarios'

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(160), nullable=False, unique=True, index=True)
    # Guarda el hash (Werkzeug), nunca la contraseña en texto plano.
    password = db.Column(db.String(255), nullable=False)
    rol = db.Column(db.String(20), nullable=False, default='CLIENTE')  # ADMIN | CLIENTE
    activo = db.Column(db.Boolean, nullable=False, default=True)
    email_verificado_en = db.Column(db.DateTime(timezone=True))
    google_subject = db.Column(db.String(255), unique=True, index=True)
    # El secreto TOTP se guarda cifrado con FERNET_KEY en producción.
    mfa_secreto = db.Column(db.String(255))
    mfa_habilitado = db.Column(db.Boolean, nullable=False, default=False, server_default='0')
    mfa_backup_hashes = db.Column(db.JSON, nullable=False, default=list)
    sesion_version = db.Column(db.Integer, nullable=False, default=1, server_default='1')
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=ahora_utc, server_default=db.func.now())

    pedidos = db.relationship('Pedido', back_populates='usuario', lazy='select')

    def __repr__(self):
        return f'<Usuario {self.email} ({self.rol})>'
