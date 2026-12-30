"""Tokens efímeros y límites de acceso; solo se persisten hashes, nunca tokens crudos."""
from extensions import db
from models.usuario import ahora_utc


class TokenUnico(db.Model):
    __tablename__ = 'auth_tokens'

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey('usuarios.id', ondelete='CASCADE'), nullable=False, index=True)
    token_hash = db.Column(db.String(64), nullable=False, unique=True, index=True)
    proposito = db.Column(db.String(24), nullable=False, index=True)  # VERIFY_EMAIL | PASSWORD_RESET | MFA_SETUP
    expira_en = db.Column(db.DateTime(timezone=True), nullable=False, index=True)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=ahora_utc)


class IntentoLogin(db.Model):
    __tablename__ = 'auth_intentos'

    id = db.Column(db.Integer, primary_key=True)
    clave_hash = db.Column(db.String(64), nullable=False, index=True)
    intentado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=ahora_utc, index=True)
