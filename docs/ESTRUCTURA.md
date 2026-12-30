# Estructura del proyecto

Inspirada en el esqueleto de **Cuesta Blanca** (VTEX argentina: home editorial, colección/filtros, outlet, ficha de producto, carrito/checkout, páginas institucionales y panel de gestión), pero implementada con la stack de `proyecto_LL`: **React + Vite + Tailwind v4** en el frontend y **Flask + PostgreSQL** en el backend.

```text
Lingerie Luxury/
├── README.md                     Guía rápida de inicio y operación
├── .gitignore                    Excluye secretos, dependencias, builds y media subida
├── .vscode/                      Configuración para VS Code (extensiones, settings, launch)
├── docs/
│   ├── ESTRUCTURA.md             Este archivo
│   ├── ARQUITECTURA.md           Capas, contratos de API y reglas de negocio
│   └── IMAGENES.md               Guía para cambiar fotos, banners y marca
│
├── backend/
│   ├── app.py                    Fábrica create_app(), CORS, /api/salud, /media/<ruta>, errores JSON
│   ├── config.py                 Lee .env; seguridad, DB, media, CORS y reglas comerciales
│   ├── extensions.py             db, migrate, cors
│   ├── requirements.txt          Dependencias Python (SQLAlchemy pineada a 2.0.59)
│   ├── .env.example              Plantilla de configuración (copiar a .env, nunca subir .env)
│   ├── seed.py                   Carga idempotente: usuarios, catálogo, banners y pedidos demo
│   ├── migrations/               Migraciones Alembic versionadas
│   ├── models/                   Usuario, TokenUnico, IntentoLogin, Categoria, Producto,
│   │                             Variante, ProductoImagen, Banner, Pedido, PedidoItem
│   ├── routes/                   public_routes, auth_routes, pedidos_routes, admin_routes
│   ├── services/                 productos_service, imagenes_service, pedidos_service,
│   │                             auth_security_service, correo_service
│   ├── utils/                    auth.py (JWT/cookie/sesiones), serializers.py, validaciones.py
│   ├── seed_assets/              Imágenes de ejemplo que copia seed.py a media/
│   ├── media/                    Archivos servidos en /media (generados/subidos; no van al repo)
│   └── tests/                    pytest sobre SQLite + media temporales
│
└── frontend/
    ├── index.html                Fuentes Cormorant Garamond + Jost y raíz de la app
    ├── vite.config.js            Plugin React + @tailwindcss/vite
    ├── .env.example / .env       VITE_DEMO, VITE_API_URL, VITE_GOOGLE_CLIENT_ID, VITE_WHATSAPP_*
    ├── scripts/                  generar-placeholders.mjs (crea los SVG de ejemplo)
    ├── public/images/            Imágenes del modo demo (marca, banners, categorías, productos)
    └── src/
        ├── main.jsx / App.jsx    Providers y rutas (tienda + panel con lazy loading)
        ├── index.css             @theme de Tailwind v4 (paleta, tipografía, utilidades)
        ├── api/                  catalogo, auth, admin, pedidos, client (demo y real)
        ├── context/              AuthProvider, CarritoProvider, FavoritosProvider
        ├── data/                 catalogo.json (demo), navegacion.js, institucional.js, contacto.js
        ├── utils/                format.js (precios/fechas), imagenes.js (resolverImagen)
        ├── components/
        │   ├── layout/           Header, Footer, Layout, SearchOverlay, WhatsappFlotante
        │   ├── home/             HeroSlider, CategoryTiles, SeccionProductos, EditorialBanner,
        │   │                     OutletBanner, Beneficios
        │   ├── catalog/          ProductCard, ProductGrid, GaleriaProducto, Filtros
        │   ├── cart/             CartDrawer
        │   ├── admin/            Modal, Campos
        │   └── ui/               Boton, Icono, Precio, Cargando, EstadoVacio, AvisoCookies,
        │                         CantidadSelector, RutaProtegida
        └── pages/
            ├── Home/             Home editorial
            ├── Coleccion/        Colección, categorías, búsqueda y filtros
            ├── Producto/         Ficha: galería, variantes, stock, cuotas, agregar a bolsa
            ├── Carrito/ y Checkout/  Bolsa y checkout (envío/total recalculados en servidor)
            ├── Cuenta/, Login/, Register/, Auth/  Sesión, verificación, 2FA y reset
            ├── Favoritos/, Institucional/          Favoritos y páginas institucionales
            ├── Admin/            Resumen, Productos, Imágenes, Pedidos, Usuarios, modal de edición
            └── NotFound.jsx
```

## Mapeo con el esqueleto de Cuesta Blanca

| Sección de Cuesta Blanca | Equivalente acá |
| --- | --- |
| Home editorial con banners y categorías | `/` + `pages/Home` y `components/home` |
| Colección con filtros / orden / búsqueda | `/coleccion`, `/coleccion/:categoria`, `/buscar` |
| Outlet | `/coleccion?outlet=1` y banner en home (productos con `precio_anterior > precio`) |
| Ficha de producto con galería y variantes | `/producto/:slug` |
| Carrito y checkout | `/carrito`, `/checkout`, `CartDrawer` |
| Páginas institucionales | `/institucional/:slug` (quiénes somos, envíos, FAQ, contacto, etc.) |
| Gestión de catálogo y pedidos | `/admin` (solo `ADMIN`) |

## Dos modos de trabajo

- **Demo (`VITE_DEMO=true`)**: el frontend lee `frontend/src/data/catalogo.json` y `frontend/public/images/`. No necesita backend ni PostgreSQL. El panel admin funciona en memoria: los cambios se pierden al recargar y las fotos subidas usan URLs temporales (`blob:`).
- **Real (`VITE_DEMO=false`, valor por defecto en `.env`)**: el frontend consume la API Flask en `VITE_API_URL`, las imágenes se sirven desde `/media/<ruta>` y todo persiste en PostgreSQL + `backend/media/`.
