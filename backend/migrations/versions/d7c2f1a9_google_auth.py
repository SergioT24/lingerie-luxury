"""Google OAuth identity for users

Revision ID: d7c2f1a9
Revises: a17d9c4e62b1
Create Date: 2026-12-29
"""
from alembic import op
import sqlalchemy as sa


revision = 'd7c2f1a9'
down_revision = 'a17d9c4e62b1'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('usuarios', sa.Column('google_subject', sa.String(length=255), nullable=True))
    op.create_index('ix_usuarios_google_subject', 'usuarios', ['google_subject'], unique=True)


def downgrade():
    op.drop_index('ix_usuarios_google_subject', table_name='usuarios')
    op.drop_column('usuarios', 'google_subject')
