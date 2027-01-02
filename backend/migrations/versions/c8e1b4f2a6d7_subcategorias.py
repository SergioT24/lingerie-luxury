"""Subcategorías del catálogo y asignación opcional a productos

Revision ID: c8e1b4f2a6d7
Revises: d7c2f1a9
Create Date: 2026-12-31
"""
from alembic import op
import sqlalchemy as sa


revision = 'c8e1b4f2a6d7'
down_revision = 'd7c2f1a9'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'subcategorias',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('categoria_id', sa.Integer(), nullable=False),
        sa.Column('nombre', sa.String(length=80), nullable=False),
        sa.Column('slug', sa.String(length=90), nullable=False),
        sa.Column('descripcion', sa.Text(), nullable=True),
        sa.Column('activo', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('orden', sa.Integer(), nullable=False, server_default='0'),
        sa.ForeignKeyConstraint(['categoria_id'], ['categorias.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('categoria_id', 'slug', name='uq_subcategoria_categoria_slug'),
    )
    op.create_index('ix_subcategorias_categoria_id', 'subcategorias', ['categoria_id'], unique=False)
    op.add_column('productos', sa.Column('subcategoria_id', sa.Integer(), nullable=True))
    op.create_index('ix_productos_subcategoria_id', 'productos', ['subcategoria_id'], unique=False)
    op.create_foreign_key(
        'fk_productos_subcategoria_id',
        'productos',
        'subcategorias',
        ['subcategoria_id'],
        ['id'],
        ondelete='SET NULL',
    )


def downgrade():
    op.drop_constraint('fk_productos_subcategoria_id', 'productos', type_='foreignkey')
    op.drop_index('ix_productos_subcategoria_id', table_name='productos')
    op.drop_column('productos', 'subcategoria_id')
    op.drop_index('ix_subcategorias_categoria_id', table_name='subcategorias')
    op.drop_table('subcategorias')
