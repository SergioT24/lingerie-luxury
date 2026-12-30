# Lingerie Luxury

Tienda online de lencería con una estética editorial inspirada en tiendas de moda argentinas. Frontend en React/Vite y API en Flask; los productos, precios, variantes y fotos se administran desde el panel.

## Requisitos

- Node.js 20.19+ (Vite 8).
- Python 3.12 recomendado.
- PostgreSQL para trabajar con datos persistentes (o SQLite solo en tests).

## Primer inicio

1. En `backend/`, copiá `.env.example` como `.env` y completá `DATABASE_URL` y una `SECRET_KEY` larga y aleatoria. No subas `.env` al repositorio. Para desarrollo local sin correo configurado, agregá `MFA_ENFORCE_ADMINS=false` y `SESSION_COOKIE_SECURE=false` (ver **Seguridad de cuentas**).
2. Instalá dependencias del backend: `python -m venv venv`, activá el entorno y ejecutá `pip install -r requirements.txt`.
3. Desde `backend/`, aplicá la base: `flask --app app db upgrade`; para cargar el catálogo de muestra ejecutá `python seed.py`.
4. En `frontend/`, instalá dependencias con `npm install`. Para la administración persistente, creá `frontend/.env.local` con `VITE_DEMO=false` y `VITE_API_URL=http://localhost:5000`. Usá `localhost` (no `127.0.0.1`) en ambos lados: la sesión es una cookie `SameSite=Lax` y el navegador bloquea cookies entre `localhost` y `127.0.0.1` por considerarlos sitios distintos.
5. En dos terminales, iniciá la API (`python app.py`, dentro de `backend/`) y la web (`npm run dev`, dentro de `frontend/`).

El modo demo (`VITE_DEMO=true`) permite recorrer la tienda y probar el panel sin API, pero sus cambios son temporales: productos y fotos no persisten al recargar. Usá `VITE_DEMO=false` para guardar en PostgreSQL y en `backend/media/`.

## Administrar catálogo

- Abrí `/login` e iniciá sesión con un usuario de rol `ADMIN`; luego entrá en `/admin`.
- En **Productos**, creá o editá nombre, categoría, precio, descripción, talles, colores, stock y visibilidad.
- Para una promoción, cargá el precio de lista y elegí un porcentaje en **Aplicar descuento rápido**. El panel calcula el precio final; también podés escribir manualmente el precio actual y el precio anterior tachado. La tienda muestra el porcentaje OFF y el Outlet incluye los productos cuyo precio anterior sea mayor.
- En **Imágenes**, subí JPG, PNG, WebP o AVIF (máximo 8 MB). El servidor las convierte a WebP y limita el lado mayor a 1600 px. Elegí la principal, ordená la galería y completá textos alternativos descriptivos.
- Dar de baja un producto lo oculta sin eliminar su historial. Se puede reactivar desde la misma lista.

## Seguridad de cuentas

- El alta real guarda el usuario en la base de datos y requiere confirmar el correo con un enlace de un solo uso (24 h). El backend guarda el hash del token, nunca el enlace reutilizable.
- El ingreso requiere email verificado. Con `MFA_ENFORCE_ADMINS=true`, los administradores deben activar TOTP (Google Authenticator, 1Password u otra app) desde su enlace de configuración; luego el login pide el código y ofrece códigos de recuperación de un solo uso. Ese enlace y el QR se envían por correo, así que **sin `SMTP_*` configurado el alta de 2FA no puede completarse**. Para trabajar en local sin SMTP, configurar `MFA_ENFORCE_ADMINS=false` en `backend/.env` desactiva la exigencia solo en ese entorno; en producción debe quedar en `true` junto con `SMTP_*`, `FERNET_KEY` y HTTPS.
- Usuarios de ejemplo del seed (solo desarrollo local): `admin@lingerieluxury.com / admin123` (ADMIN), `cliente@demo.com / cliente123` (CLIENTE) y `sofia.fernandez@email.com / sofia123` (CLIENTE). En modo demo (`VITE_DEMO=true`) el login no verifica correo ni pide 2FA; usá los mismos dos primeros usuarios.
- Las contraseñas se almacenan como hash Werkzeug (scrypt según la versión actual); mínimo 12 caracteres. Nunca se devuelve contraseña ni hash.
- Sesiones breves en cookie `HttpOnly`, `SameSite=Lax`; `Secure` se activa obligatoriamente en producción. No se persiste JWT en localStorage. Los cambios de contraseña incrementan la versión de sesión para revocar tokens existentes.
- El login aplica límite de intentos por cuenta/IP y mensajes indistintos. Los endpoints privados se protegen por usuario y rol en el backend; ocultar páginas en el frontend no reemplaza esos controles.
- La recuperación de contraseña requiere token de un solo uso (30 min), revoca sesiones; no desactiva el 2FA del administrador.
- Correo transaccional requiere configurar `SMTP_*`, `PUBLIC_APP_URL` y el dominio de remitente. Sin SMTP, el alta no se completa (no se muestra un éxito ficticio).

Antes de producción, revisá también permisos de PostgreSQL, backups cifrados y probados, HTTPS, firewall, rotación de secretos, SPF/DKIM/DMARC, alertas, políticas de retención/privacidad y rate limiting compartido (Redis/API gateway) si hay varias instancias. El límite incluido en DB es básico; necesita limpieza/retención y protección perimetral en un despliegue real.

Los ejemplos de acceso del seed son solo para desarrollo local; cambiá las credenciales antes de publicar. Configurá `FRONTEND_ORIGINS`, `SECRET_KEY`, HTTPS, base de datos y almacenamiento según el entorno de producción. No se incluye un proveedor de pagos real.

## Chat flotante de WhatsApp

El botón con el logo de WhatsApp aparece en todas las páginas de la tienda (abajo a la derecha) y se configura desde `frontend/.env`:

```env
VITE_WHATSAPP_NUMERO=5491150157955
VITE_WHATSAPP_MENSAJE=Hola, tengo una consulta sobre Lingerie Luxury
```

El número va en formato internacional, sin `+` ni espacios. El mismo valor se usa en el footer y en la página de contacto (`frontend/src/data/contacto.js`). Según el dispositivo:

- **PC**: abre `https://web.whatsapp.com/send?phone=<numero>&text=<mensaje>` (WhatsApp Web).
- **Celular**: abre `https://wa.me/<numero>?text=<mensaje>`, el enlace universal que abre la **app de WhatsApp** si está instalada y cae a la web si no lo está.

## Publicación en GitHub Pages

El sitio online está en **https://sergiot24.github.io/lingerie-luxury/** (mismo esquema que `dysmediagroup`). La compilación usa `VITE_DEMO=true` y `VITE_BASE_PATH=/lingerie-luxury/`, con `frontend/public/404.html` para que las rutas profundas funcionen al recargar. Hay dos vías configuradas:

- **Rama `gh-pages` (fuente actual de Pages)**: contiene el build estático listo para servir. Para actualizarlo después de cambios en el frontend, desde `frontend/` ejecutá con `VITE_DEMO=true` y `VITE_BASE_PATH=/lingerie-luxury/` un `npm run build` y subí el contenido de `dist/` a `gh-pages`.
- **`.github/workflows/deploy-pages.yml`**: compila y publica automáticamente en cada push a `main` (o manualmente con *Run workflow*). Si se ejecuta, GitHub Pages pasa a usar el artefacto del workflow en vez de la rama `gh-pages`.

GitHub Pages **solo sirve archivos estáticos**: esa versión online muestra la tienda completa con el catálogo de `catalogo.json`, el carrito, favoritos, el botón de WhatsApp y el panel admin en memoria (los cambios no persisten al recargar). Para el sitio con base de datos, pedidos reales y panel persistente hay que correr el backend Flask + PostgreSQL en un host con servidor (y apuntar `VITE_API_URL` a esa API HTTPS).

## Documentación y guías

- `docs/ESTRUCTURA.md` — mapa de carpetas y equivalencia con el esqueleto de Cuesta Blanca.
- `docs/ARQUITECTURA.md` — capas, autenticación/2FA, pedidos e imágenes.
- `docs/IMAGENES.md` — cómo cambiar fotos, banners y logo sin romper la caché ni recompilar.

## Pruebas y compilación

- Backend: `python -m pytest` desde `backend/` (usa SQLite y media temporales, no toca la base real).
- Frontend: `npm run build` desde `frontend/`.
- Revisión estática frontend: `npm run lint` desde `frontend/`.

## Mapa rápido del código

- `frontend/src/pages/` contiene páginas públicas y panel.
- `frontend/src/api/` centraliza llamadas de la web y administración.
- `backend/routes/` declara endpoints; `backend/services/` valida reglas y procesa operaciones.
- `backend/models/` define los datos; `backend/utils/serializers.py` prepara las respuestas JSON.
- `backend/migrations/` contiene cambios versionados de esquema.

Los endpoints públicos están bajo `/api` y no requieren sesión; los endpoints `/api/admin/*` requieren una sesión con rol ADMIN. `GET /api/salud` sirve para comprobar que la API está en línea.
