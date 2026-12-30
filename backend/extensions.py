"""Extensiones de Flask compartidas por la app y los modelos.

Viven en su propio módulo para evitar imports circulares entre app.py,
modelos y rutas.
"""
from flask_cors import CORS
from flask_migrate import Migrate
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import MetaData

# Nombres explícitos y estables para restricciones/índices en PostgreSQL y SQLite.
metadata = MetaData(naming_convention={
    'ix': 'ix_%(column_0_label)s',
    'uq': 'uq_%(table_name)s_%(column_0_name)s',
    'ck': 'ck_%(table_name)s_%(constraint_name)s',
    'fk': 'fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s',
    'pk': 'pk_%(table_name)s',
})
db = SQLAlchemy(metadata=metadata)
migrate = Migrate()
cors = CORS()
