"""email verification, admin MFA, one-time tokens and versioned sessions

Revision ID: a17d9c4e62b1
Revises: f9136f89f5c9
Create Date: 2026-12-29
"""
from alembic import op
import sqlalchemy as sa


revision = 'a17d9c4e62b1'
down_revision = 'f9136f89f5c9'
branch_labels = None
depends_on = None


def upgrade():
    # Los usuarios existentes deben verificar correo antes del próximo ingreso; no se elevan privilegios.
    op.add_column('usuarios', sa.Column('email_verificado_en', sa.DateTime(timezone=True), nullable=True))
    op.add_column('usuarios', sa.Column('mfa_secreto', sa.String(length=255), nullable=True))
    op.add_column('usuarios', sa.Column('mfa_habilitado', sa.Boolean(), server_default=sa.false(), nullable=False))
    op.add_column('usuarios', sa.Column('mfa_backup_hashes', sa.JSON(), server_default='[]', nullable=False))
    op.add_column('usuarios', sa.Column('sesion_version', sa.Integer(), server_default='1', nullable=False))

    op.create_table(
        'auth_tokens',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('usuario_id', sa.Integer(), sa.ForeignKey('usuarios.id', ondelete='CASCADE'), nullable=False),
        sa.Column('token_hash', sa.String(length=64), nullable=False, unique=True),
        sa.Column('proposito', sa.String(length=24), nullable=False),
        sa.Column('expira_en', sa.DateTime(timezone=True), nullable=False),
        sa.Column('creado_en', sa.DateTime(timezone=True), nullable=False),
    )
    for columna in ('usuario_id', 'token_hash', 'proposito', 'expira_en'):
        op.create_index(f'ix_auth_tokens_{columna}', 'auth_tokens', [columna], unique=(columna == 'token_hash'))

    op.create_table(
        'auth_intentos',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('clave_hash', sa.String(length=64), nullable=False),
        sa.Column('intentado_en', sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index('ix_auth_intentos_clave_hash', 'auth_intentos', ['clave_hash'])
    op.create_index('ix_auth_intentos_intentado_en', 'auth_intentos', ['intentado_en'])


def downgrade():
    op.drop_index('ix_auth_intentos_intentado_en', table_name='auth_intentos')
    op.drop_index('ix_auth_intentos_clave_hash', table_name='auth_intentos')
    op.drop_table('auth_intentos')
    for columna in ('expira_en', 'proposito', 'token_hash', 'usuario_id'):
        op.drop_index(f'ix_auth_tokens_{columna}', table_name='auth_tokens')
    op.drop_table('auth_tokens')
    for columna in ('sesion_version', 'mfa_backup_hashes', 'mfa_habilitado', 'mfa_secreto', 'email_verificado_en'):
        op.drop_column('usuarios', columna)
