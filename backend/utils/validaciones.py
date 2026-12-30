"""Funciones chicas de validación y normalización de texto/números."""
import re
import unicodedata
from decimal import Decimal, InvalidOperation

PATRON_EMAIL = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
PATRON_SLUG = re.compile(r'^[a-z0-9]+(?:-[a-z0-9]+)*$')
PATRON_HEX = re.compile(r'^#[0-9a-fA-F]{6}$')


def slugify(texto):
    """'Conjunto Encaje Rosé' -> 'conjunto-encaje-rose'."""
    normalizado = unicodedata.normalize('NFD', str(texto or ''))
    sin_acentos = ''.join(c for c in normalizado if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'^-+|-+$', '', re.sub(r'[^a-z0-9]+', '-', sin_acentos))


def email_valido(email):
    return bool(PATRON_EMAIL.match(str(email or '').strip()))


def a_decimal(valor):
    """Convierte un número (o string numérico) a Decimal de 2 decimales.

    Lanza ValueError si el valor está vacío o no es un número finito.
    """
    if valor is None or isinstance(valor, bool) or (isinstance(valor, str) and not valor.strip()):
        raise ValueError('valor vacío')
    try:
        numero = Decimal(str(valor).strip().replace(',', '.'))
    except (InvalidOperation, ValueError) as exc:
        raise ValueError('no es un número') from exc
    if not numero.is_finite():
        raise ValueError('no es un número finito')
    return numero.quantize(Decimal('0.01'))


def a_entero(valor, minimo=None, maximo=None):
    """Convierte a entero estricto (acepta 3 o '3', no 3.5 ni True). Lanza ValueError."""
    if isinstance(valor, bool) or valor is None or valor == '':
        raise ValueError('no es un entero')
    if isinstance(valor, float) and not valor.is_integer():
        raise ValueError('no es un entero')
    try:
        numero = int(str(valor).strip()) if isinstance(valor, str) else int(valor)
    except (TypeError, ValueError) as exc:
        raise ValueError('no es un entero') from exc
    if minimo is not None and numero < minimo:
        raise ValueError('valor demasiado chico')
    if maximo is not None and numero > maximo:
        raise ValueError('valor demasiado grande')
    return numero


def texto(valor, maximo=None, por_defecto=''):
    """Normaliza a string limpio (sin espacios sobrantes) y recorta si hace falta."""
    if valor is None:
        limpio = por_defecto
    else:
        limpio = str(valor).strip()
    if maximo is not None:
        limpio = limpio[:maximo]
    return limpio
