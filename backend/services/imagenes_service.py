"""Procesamiento y guardado de imágenes del catálogo.

- Valida formato (JPG, PNG, WebP, AVIF) y tamaño máximo (8 MB por defecto).
- Corrige la orientación según el EXIF, redimensiona si supera los 1600 px de lado
  y convierte todo a WebP para que la tienda cargue rápido.
- Guarda con un nombre único (UUID) dentro de media/productos/<slug>/.
  Como el nombre cambia en cada subida, el navegador nunca muestra una foto vieja
  por culpa de la caché.
"""
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from flask import current_app
from PIL import Image, ImageOps, UnidentifiedImageError

EXTENSIONES_PERMITIDAS = {'.jpg', '.jpeg', '.png', '.webp', '.avif'}


class ErrorImagen(Exception):
    """Error de validación de imagen con un mensaje listo para mostrar al usuario."""


def procesar_imagen_a_webp(datos: bytes) -> bytes:
    """Convierte los bytes de una imagen al formato WebP optimizado."""
    try:
        with Image.open(BytesIO(datos)) as original:
            original.load()  # detecta archivos truncados o dañados antes de seguir

            # Respeta la rotación de las fotos sacadas con celular.
            imagen = ImageOps.exif_transpose(original)

            tiene_transparencia = imagen.mode in ('RGBA', 'LA') or (
                imagen.mode == 'P' and 'transparency' in imagen.info
            )
            if tiene_transparencia:
                imagen = imagen.convert('RGBA')
            elif imagen.mode != 'RGB':
                imagen = imagen.convert('RGB')

            lado_maximo = current_app.config['IMAGEN_LADO_MAXIMO']
            if max(imagen.size) > lado_maximo:
                # thumbnail achica manteniendo la proporción (nunca agranda).
                imagen.thumbnail((lado_maximo, lado_maximo), Image.Resampling.LANCZOS)

            salida = BytesIO()
            imagen.save(
                salida,
                format='WEBP',
                quality=current_app.config['IMAGEN_CALIDAD_WEBP'],
                method=4,
            )
            return salida.getvalue()
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as exc:
        raise ErrorImagen('El archivo no es una imagen válida o está dañado.') from exc


def guardar_imagen_producto(archivo, slug_producto: str) -> str:
    """Valida, optimiza y guarda una imagen subida para un producto.

    `archivo` es un FileStorage de Flask (request.files['archivo']).
    Devuelve la ruta relativa a media/ lista para guardar en la base:
    'productos/<slug>/<uuid>.webp'.
    """
    if archivo is None or not getattr(archivo, 'filename', ''):
        raise ErrorImagen('Elegí un archivo de imagen.')

    extension = Path(archivo.filename).suffix.lower()
    if extension not in EXTENSIONES_PERMITIDAS:
        raise ErrorImagen('Formato no permitido. Usá JPG, PNG, WebP o AVIF.')

    datos = archivo.read()
    if not datos:
        raise ErrorImagen('El archivo está vacío.')

    maximo = current_app.config['TAMANO_MAXIMO_IMAGEN']
    if len(datos) > maximo:
        raise ErrorImagen(f'La imagen no puede superar los {maximo // (1024 * 1024)} MB.')

    webp = procesar_imagen_a_webp(datos)

    media_dir = Path(current_app.config['MEDIA_DIR'])
    carpeta = media_dir / 'productos' / slug_producto
    carpeta.mkdir(parents=True, exist_ok=True)
    nombre_archivo = f'{uuid4().hex}.webp'
    (carpeta / nombre_archivo).write_bytes(webp)
    return f'productos/{slug_producto}/{nombre_archivo}'


def guardar_imagen_banner(archivo, ubicacion: str) -> str:
    """Procesa y guarda una imagen de banner en media/banners."""
    if archivo is None or not getattr(archivo, 'filename', ''):
        raise ErrorImagen('Elegí un archivo de imagen.')

    extension = Path(archivo.filename).suffix.lower()
    if extension not in EXTENSIONES_PERMITIDAS:
        raise ErrorImagen('Formato no permitido. Usá JPG, PNG, WebP o AVIF.')

    datos = archivo.read()
    if not datos:
        raise ErrorImagen('El archivo está vacío.')
    if len(datos) > current_app.config['TAMANO_MAXIMO_IMAGEN']:
        raise ErrorImagen(
            f"La imagen no puede superar los {current_app.config['TAMANO_MAXIMO_IMAGEN'] // (1024 * 1024)} MB."
        )

    webp = procesar_imagen_a_webp(datos)
    media_dir = Path(current_app.config['MEDIA_DIR'])
    carpeta = media_dir / 'banners'
    carpeta.mkdir(parents=True, exist_ok=True)
    nombre_archivo = f'{ubicacion}-{uuid4().hex}.webp'
    (carpeta / nombre_archivo).write_bytes(webp)
    return f'banners/{nombre_archivo}'


def eliminar_archivo_media(archivo_relativo: str) -> None:
    """Borra un archivo de media/ si existe y está dentro de la carpeta permitida.

    Ignora URLs externas (http...) y cualquier ruta que intente salir de media/.
    """
    if not archivo_relativo or str(archivo_relativo).startswith(('http://', 'https://', 'data:')):
        return
    base = Path(current_app.config['MEDIA_DIR']).resolve()
    ruta = (base / str(archivo_relativo).lstrip('/')).resolve()
    try:
        ruta.relative_to(base)
    except ValueError:
        return
    try:
        if ruta.is_file():
            ruta.unlink()
    except OSError:
        current_app.logger.warning('No se pudo eliminar el archivo %s', ruta)
