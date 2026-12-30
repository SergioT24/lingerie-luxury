# Arquitectura y reglas de negocio

## Backend (Flask)

- **App factory** (`app.py` → `create_app(configuracion=None)`): carga `Config`, aplica overrides para tests, configura CORS (orígenes del `.env` + `localhost`/`127.0.0.1` en cualquier puerto en desarrollo), registra los 4 blueprints, sirve `/media/<path:ruta>` con `send_from_directory` y devuelve siempre errores en JSON.
- **Capas**: `routes/` valida la request y la respuesta HTTP → `services/` contiene las reglas de negocio y transacciones → `models/` (SQLAlchemy 2.0.59 + `psycopg2`) define el esquema → `utils/serializers.py` arma el JSON compartido con el frontend.
- **Migraciones**: `flask --app app db upgrade` aplica `migrations/versions/`. Están versionados tanto el esquema inicial como el agregado de verificación de correo, 2FA, tokens de un uso y sesiones.
- **Seed** (`seed.py`): determinista e idempotente. Usa `frontend/src/data/catalogo.json` como fuente de categorías, productos, variantes, imágenes y banners; copia/convierte `backend/seed_assets/` a `backend/media/` con nombres fijos y sin borrar imágenes subidas desde el panel. Crea 4 usuarios demo y 3 pedidos demo (solo si no hay pedidos). Re-ejecutarlo restaura stock, activos y contraseñas de ejemplo.

### Autenticación y seguridad

- Contraseñas hasheadas con Werkzeug (`scrypt`); mínimo 12 caracteres.
- Login con rate limit por cuenta/IP y mensajes indistintos para no filtrar cuentas.
- Registro real requiere verificar el correo con un token de un solo uso (24 h, guardado como hash).
- **2FA admin**: con `MFA_ENFORCE_ADMINS=true`, un `ADMIN` debe activar TOTP desde un enlace de configuración enviado al correo (requiere `SMTP_*` y `FERNET_KEY`). Después, el login pide el código de 6 dígitos o un código de respaldo de un solo uso.
- **Desarrollo local sin SMTP**: poner `MFA_ENFORCE_ADMINS=false` en `backend/.env` permite ingresar al panel sin 2FA. En producción debe quedar en `true` junto con `SMTP_*`, `FERNET_KEY`, `PUBLIC_APP_URL` HTTPS y `SESSION_COOKIE_SECURE=true`.
- Google Sign-In opcional (`VITE_GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_ID`): `GOOGLE_ADMIN_EMAILS` define qué correos obtienen rol `ADMIN`.
- Sesión en cookie `HttpOnly`, `SameSite=Lax`, `Secure` en producción; expira en `JWT_EXPIRACION_MINUTOS` (máximo 60 en producción). Cambiar la contraseña incrementa `sesion_version` y revoca sesiones anteriores.

### Pedidos

`services/pedidos_service.py` calcula **en el servidor** subtotal, envío y total: envío gratis desde `MONTO_ENVIO_GRATIS` (80000) y `COSTO_ENVIO` (6990) en caso contrario. Valida provincias argentinas, código postal de 4 dígitos y medio de pago; agrupa líneas repetidas; bloquea la variante con `with_for_update()` y guarda un snapshot (nombre, precio, talle, color) en `PedidoItem`. El número de pedido se genera `LL-000001` y las bajas de producto son lógicas (`activo=False`) para no romper el historial.

### Imágenes

`services/imagenes_service.py` acepta JPG/PNG/WebP/AVIF hasta 8 MB, las convierte a WebP (calidad 82, lado máximo 1600 px) y las guarda en `backend/media/productos/<slug>/<uuid>.webp`. La ruta resultante se guarda en `ProductoImagen`, junto con `alt_texto`, `orden` y `es_principal`. Borrar la principal reasigna la primera restante y elimina el archivo.

## Frontend (React 19 + Vite 8 + Tailwind v4)

- **Sin `tailwind.config.js`**: tokens en `@theme` dentro de `src/index.css` (paleta `cream`, `shell`, `blush`, `sand`, `ink`, `wine`, `gold`; fuentes `Cormorant Garamond` + `Jost`).
- **Dos capas de datos** en `src/api/`: si `MODO_DEMO` es `true`, devuelven datos de `catalogo.json` o arreglos en memoria; si es `false`, llaman a la API real con `axios` (`src/api/client.js` usa `withCredentials: true` para la cookie de sesión). Ambas capas exponen la misma forma de datos, así que las páginas no saben en qué modo están.
- **Contextos**: `AuthProvider` (sesión; en demo usa `localStorage`), `CarritoProvider` (bolsa persistida), `FavoritosProvider`.
- **Code splitting**: todo `/admin` se carga con `React.lazy` + `Suspense` para que la tienda no descargue el código del panel.
- **Chat flotante**: `components/layout/WhatsappFlotante.jsx` detecta celular vs PC y arma el enlace con `src/data/contacto.js` (`VITE_WHATSAPP_NUMERO` / `VITE_WHATSAPP_MENSAJE`).
