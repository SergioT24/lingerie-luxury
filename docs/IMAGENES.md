# Guía ideal para cambiar y gestionar imágenes

La regla principal: **las fotos del catálogo y los banners no son código**. No van dentro de `src/assets` ni requieren volver a compilar el frontend: se guardan como archivos en un directorio de medios y la base de datos guarda solo la ruta, el texto alternativo (`alt`), el orden y cuál es la principal. Así cualquier cambio se hace desde el panel y se ve al instante.

## 1. Separar las imágenes por rol

| Tipo | Dónde vive hoy | Cómo se cambia |
| --- | --- | --- |
| **Marca** (logo, favicon, íconos) | `frontend/public/images/marca/` (SVG) | Editando el archivo en el proyecto. Es la única imagen que sí puede formar parte del código/despliegue estático, porque identifica a la marca y casi no cambia. |
| **Banners y categorías de ejemplo** | `frontend/public/images/banners/` y `.../categorias/` (demo) · `backend/media/` (real) | En modo real, desde `/admin/imagenes` o cargando el archivo en `backend/media/`. En demo, reemplazando el archivo en `public/images/`. |
| **Fotos de producto** | `frontend/public/images/productos/<slug>/` (demo) · `backend/media/productos/<slug>/` (real) | Desde `/admin/productos` → botón de imagen → pestaña **Imágenes**. Se suben JPG/PNG/WebP/AVIF, se ordenan y se elige la principal. |
| **Imágenes de muestra del seed** | `backend/seed_assets/` | Solo para el catálogo de ejemplo: `seed.py` las copia/convierte a `backend/media/` con nombres deterministas. No son las fotos de producción. |

`backend/media/` está ignorado por `.gitignore` (se regenera con `python seed.py` o se llena desde el panel). `seed_assets/` y `public/images/` sí se versionan para que el proyecto arranque con contenido de muestra.

## 2. Flujo ideal de reemplazo (sin caché vieja)

1. **Subir un archivo nuevo, nunca pisar uno existente.** El backend ya lo hace: guarda `backend/media/productos/<slug>/<uuid>.webp` con nombre único. Si en cambio reemplazás un archivo estático con el mismo nombre (`01-principal.webp`), el navegador y los CDN pueden seguir mostrando la versión cacheada. Si tenés que pisar un estático, cambiá el nombre (`hero-2027-01.webp`) o agregá un parámetro de versión (`?v=2`) en la referencia.
2. **Convertir a WebP** (calidad ~82, lado máximo 1600 px). El backend convierte automáticamente al subir; para archivos estáticos podés exportar WebP desde Photoshop/Figma o usar `cwebp`/Squoosh. SVG queda reservado para logo, íconos e ilustraciones simples, nunca para fotografía.
3. **Elegir la principal y ordenar** en el panel: la principal se usa en la grilla, la home y el inicio de la ficha; la segunda aparece al pasar el mouse sobre la tarjeta; todas se muestran en la galería de la ficha en el orden definido.
4. **Completar el texto alternativo** (`alt`) de cada foto con una descripción real (“Corpiño de encaje negro con arco, vista frontal”), no con el nombre del archivo. Ayuda a accesibilidad y SEO.
5. **Verificar** en `/`, `/coleccion`, `/producto/<slug>` y `/admin` que se vea la nueva imagen. No hace falta `npm run build` ni reiniciar el servidor.

En modo demo las imágenes subidas se muestran con `URL.createObjectURL` (`blob:`) y se pierden al recargar; para probar cambios persistentes usá `VITE_DEMO=false` + backend.

## 3. Medidas y proporciones recomendadas

| Uso | Proporción | Tamaño sugerido | Observaciones |
| --- | --- | --- | --- |
| Foto de producto (principal y galería) | **4:5** (vertical) | **1200 × 1500 px** (mínimo 800 × 1000) | Las tarjetas usan `aspect-[4/5]` + `object-cover`; conviene dejar margen y no recortar la prenda. |
| Hero desktop | ~16:9 / 21:9 | **1920 × 900 px** | Texto superpuesto a la izquierda: dejá espacio limpio ahí. |
| Hero / editorial mobile | 4:5 | **1080 × 1350 px** | Un archivo por breakpoint si el recorte cambia mucho. |
| Banners editoriales y Outlet | 16:9 / 3:2 | **1600 × 900 px** y **1080 × 1350 px** | Composición similar a la_home de Cuesta Blanca. |
| Tiles de categoría | 4:5 | **800 × 1000 px** | Mismo encuadre que las tarjetas de producto. |
| Logo / favicon | vectorial | SVG (y PNG 180×180 para favicon) | Sin pixelado en pantallas retina. |

Peso objetivo: **100–250 KB por foto de producto** en WebP; los SVG de ejemplo pesan pocos KB. El backend limita el lado mayor a 1600 px, así que no hace falta subir originales de 4000 px.

## 4. Rendimiento y accesibilidad

- Usar `loading="lazy"` en grillas y galerías; el hero principal conviene cargarlo sin lazy (`loading="eager"` / `fetchPriority="high"`).
- Mantener `aspect-[4/5]` en el contenedor para evitar saltos de layout mientras carga (`CLS`).
- `alt` descriptivo en fotos de producto y `alt=""` en imágenes puramente decorativas.
- `GET /media/<ruta>` ya responde con `max_age=3600` y `conditional=True` (ETag/Last-Modified): si el archivo cambia de nombre, el navegador descarga la versión nueva sin servicio obsoleto.

## 5. Si el proyecto crece

Para producción con varias instancias o mucho tráfico, conviene sacar los archivos del disco local: subir directo a **S3 / Cloudflare R2 / Cloudinary / Google Cloud Storage** detrás de un **CDN**, y guardar en la tabla `producto_imagenes` únicamente la URL pública (más `alt`, `orden`, `es_principal`). El contrato de la API no cambia: el frontend sigue recibiendo la misma ruta en `imagen_principal` y `imagenes`. Mientras tanto, `backend/media/` + `GET /media` es suficiente para un despliegue simple en una sola máquina, con backup periódico de esa carpeta junto con la base.

## 6. Checklist rápido

- [ ] ¿Es logo o foto? Logo → `public/images/marca` (SVG). Foto → panel admin / `media/`.
- [ ] ¿Formato WebP y lado mayor ≤ 1600 px?
- [ ] ¿Nombre nuevo o único (sin pisar archivos cacheados)?
- [ ] ¿Proporción 4:5 en producto, 16:9 en banners desktop, 4:5 en mobile?
- [ ] ¿Principal elegida, orden definido y `alt` completos?
- [ ] ¿Probado en home, colección, ficha y panel?
