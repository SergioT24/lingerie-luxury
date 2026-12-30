/**
 * Genera las imágenes de ejemplo (SVG) del catálogo demo.
 *
 * Salida:
 *   - frontend/public/images/...        (las usa el frontend en modo demo)
 *   - backend/seed_assets/...           (las copia seed.py a backend/media/)
 *
 * Uso:  npm run imagenes:demo
 *
 * Cuando reemplaces estas imágenes por fotos reales, borrá este script
 * (o dejalo solo para entornos de prueba).
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const FRONTEND = resolve(__dirname, '..')
const ROOT = resolve(FRONTEND, '..')
const SALIDA_FRONT = join(FRONTEND, 'public', 'images')
const SALIDA_SEED = join(ROOT, 'backend', 'seed_assets')
const catalogo = JSON.parse(await readFile(join(FRONTEND, 'src', 'data', 'catalogo.json'), 'utf8'))

const PALETAS = {
  conjuntos: { from: '#efe3dc', to: '#d8b7b0', accent: '#7d2340', ink: '#2a1c1c' },
  corpinios: { from: '#eadfe2', to: '#c9a9b3', accent: '#6a2a45', ink: '#281a20' },
  bombachas: { from: '#f3e6de', to: '#dcbfa9', accent: '#9a5c56', ink: '#2b1f1a' },
  bodys: { from: '#e6e0dc', to: '#b9a69a', accent: '#7d2340', ink: '#201a17' },
  pijamas: { from: '#f2ece2', to: '#d8c7b0', accent: '#9b7b52', ink: '#2a241e' },
  accesorios: { from: '#f4efe9', to: '#d9c8bb', accent: '#8a5a5a', ink: '#2a2320' },
}

const PALETAS_BANNER = {
  noir: { from: '#231a1b', to: '#5a2a3a', accent: '#d9a5a5', ink: '#f7efe9' },
  rose: { from: '#e9d4d0', to: '#b98088', accent: '#7d2340', ink: '#2a1c1c' },
  cream: { from: '#f3ebe2', to: '#d9c3b2', accent: '#7d2340', ink: '#2a1c1c' },
  wine: { from: '#5c172e', to: '#2a1220', accent: '#e7c9b4', ink: '#f7efe9' },
}

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const SERIF = "Georgia, 'Times New Roman', serif"
const SANS = "Arial, Helvetica, sans-serif"

function envolver(texto, max) {
  const palabras = texto.split(' ')
  const lineas = []
  let actual = ''
  for (const p of palabras) {
    if ((actual + ' ' + p).trim().length > max && actual) {
      lineas.push(actual)
      actual = p
    } else {
      actual = (actual + ' ' + p).trim()
    }
  }
  if (actual) lineas.push(actual)
  return lineas.slice(0, 3)
}

function marcaSvg(pal, x = 56, y = 72) {
  return `
  <text x="${x}" y="${y}" font-family="${SERIF}" font-size="18" letter-spacing="5" fill="${pal.ink}" opacity=".85">LINGERIE LUXURY</text>
  <text x="${x}" y="${y + 26}" font-family="${SANS}" font-size="11" letter-spacing="3" fill="${pal.ink}" opacity=".55">IMAGEN DE EJEMPLO</text>`
}

function svgProducto(fondo, pal, { nombre, categoria, categoriaNombre }) {
  const m = fondo.match(/(\d+)-([a-z]+)\.svg$/) ?? []
  const n = Number(m[1] ?? 1)
  const vista = { principal: 'Vista principal', espalda: 'Vista alternativa', detalle: 'Detalle' }[m[2]] ?? 'Vista'
  const lineas = envolver(nombre, 17)
  const lineasSvg = lineas
    .map((l, i) => `<text x="56" y="${862 - (lineas.length - 1 - i) * 52}" font-family="${SERIF}" font-size="46" fill="${pal.ink}">${esc(l)}</text>`)
    .join('')
  const cx = 560 - n * 34
  const cy = 300 + n * 14
  const curva = n * 22
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000" role="img" aria-label="${esc(nombre)} — ${vista}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${pal.from}"/><stop offset="1" stop-color="${pal.to}"/>
    </linearGradient>
    <radialGradient id="luz" cx="72%" cy="24%" r="68%">
      <stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="1000" fill="url(#bg)"/>
  <rect width="800" height="1000" fill="url(#luz)"/>
  <circle cx="${cx}" cy="${cy}" r="168" fill="${pal.accent}" opacity=".14"/>
  <circle cx="${cx}" cy="${cy}" r="236" fill="none" stroke="${pal.accent}" stroke-width="1.2" opacity=".4"/>
  <circle cx="${cx}" cy="${cy}" r="300" fill="none" stroke="${pal.accent}" stroke-width="1" opacity=".22"/>
  <g fill="none" stroke="${pal.accent}" stroke-width="1.6" opacity=".6">
    <path d="M110 ${470 + curva} C 250 ${330 + curva}, 550 ${330 + curva}, 690 ${470 + curva}"/>
    <path d="M160 ${545 + curva} C 280 ${435 + curva}, 520 ${435 + curva}, 640 ${545 + curva}"/>
    <path d="M212 ${618 + curva} C 312 ${540 + curva}, 488 ${540 + curva}, 588 ${618 + curva}"/>
  </g>
  <line x1="56" y1="112" x2="56" y2="760" stroke="${pal.ink}" stroke-width="1" opacity=".18"/>
  ${marcaSvg(pal)}
  <text x="744" y="${870}" text-anchor="end" font-family="${SERIF}" font-size="88" fill="${pal.accent}" opacity=".28">0${n}</text>
  ${lineasSvg}
  <text x="56" y="936" font-family="${SANS}" font-size="14" letter-spacing="4" fill="${pal.ink}" opacity=".65">${esc(categoriaNombre.toUpperCase())} · ${esc(vista.toUpperCase())}</text>
</svg>
`
}

function svgCategoria(pal, { nombre, descripcion }) {
  const lineas = envolver(nombre, 13)
  const lineasSvg = lineas
    .map((l, i) => `<text x="56" y="${820 - (lineas.length - 1 - i) * 72}" font-family="${SERIF}" font-size="72" fill="${pal.ink}">${esc(l)}</text>`)
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000" role="img" aria-label="${esc(nombre)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${pal.from}"/><stop offset="1" stop-color="${pal.to}"/>
    </linearGradient>
    <radialGradient id="luz" cx="75%" cy="20%" r="70%">
      <stop offset="0" stop-color="#ffffff" stop-opacity=".5"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="1000" fill="url(#bg)"/>
  <rect width="800" height="1000" fill="url(#luz)"/>
  <circle cx="545" cy="330" r="190" fill="${pal.accent}" opacity=".15"/>
  <circle cx="545" cy="330" r="262" fill="none" stroke="${pal.accent}" stroke-width="1.2" opacity=".4"/>
  <circle cx="545" cy="330" r="336" fill="none" stroke="${pal.accent}" stroke-width="1" opacity=".2"/>
  <g fill="none" stroke="${pal.accent}" stroke-width="1.8" opacity=".55">
    <path d="M120 520 C 260 390, 540 390, 680 520"/>
    <path d="M170 592 C 290 490, 510 490, 630 592"/>
  </g>
  ${marcaSvg(pal)}
  <text x="56" y="712" font-family="${SANS}" font-size="13" letter-spacing="4" fill="${pal.ink}" opacity=".6">COLECCIÓN</text>
  ${lineasSvg}
  <text x="56" y="936" font-family="${SANS}" font-size="14" letter-spacing="2" fill="${pal.ink}" opacity=".65">${esc(descripcion.slice(0, 62))}${descripcion.length > 62 ? '…' : ''}</text>
</svg>
`
}

function svgBanner(archivo, pal, { titulo, ubicacion }) {
  const mobile = archivo.includes('mobile')
  const editorial = archivo.includes('editorial')
  const outlet = archivo.includes('outlet')
  const w = mobile ? 1080 : editorial ? 1200 : 1920
  const h = mobile ? 1350 : editorial ? 1500 : outlet ? 700 : 900
  const k = Math.min(w, h) / 900
  const linea = mobile ? 70 : 110
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(titulo)} — imagen de ejemplo">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${pal.from}"/><stop offset="1" stop-color="${pal.to}"/>
    </linearGradient>
    <radialGradient id="luz" cx="${mobile ? '70%' : '76%'}" cy="30%" r="72%">
      <stop offset="0" stop-color="${pal.accent}" stop-opacity=".5"/><stop offset="1" stop-color="${pal.accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <rect width="${w}" height="${h}" fill="url(#luz)"/>
  <circle cx="${w * 0.76}" cy="${h * 0.42}" r="${300 * k}" fill="${pal.accent}" opacity=".16"/>
  <circle cx="${w * 0.76}" cy="${h * 0.42}" r="${420 * k}" fill="none" stroke="${pal.ink}" stroke-width="2" opacity=".28"/>
  <circle cx="${w * 0.76}" cy="${h * 0.42}" r="${560 * k}" fill="none" stroke="${pal.ink}" stroke-width="1.5" opacity=".16"/>
  <g fill="none" stroke="${pal.ink}" stroke-width="2.2" opacity=".35">
    <path d="M${w * 0.42} ${h * 0.78} C ${w * 0.56} ${h * 0.5}, ${w * 0.84} ${h * 0.5}, ${w * 0.98} ${h * 0.72}"/>
    <path d="M${w * 0.46} ${h * 0.88} C ${w * 0.6} ${h * 0.64}, ${w * 0.82} ${h * 0.64}, ${w * 0.94} ${h * 0.84}"/>
    <path d="M${w * 0.5} ${h * 0.98} C ${w * 0.63} ${h * 0.78}, ${w * 0.8} ${h * 0.78}, ${w * 0.9} ${h * 0.96}"/>
  </g>
  <text x="${linea}" y="${linea + 14}" font-family="${SERIF}" font-size="${mobile ? 26 : 24}" letter-spacing="8" fill="${pal.ink}" opacity=".85">LINGERIE LUXURY</text>
  <text x="${w - linea}" y="${linea + 14}" text-anchor="end" font-family="${SANS}" font-size="${mobile ? 18 : 16}" letter-spacing="4" fill="${pal.ink}" opacity=".6">IMAGEN DE EJEMPLO · ${esc(ubicacion.replace('home_', '').toUpperCase())}</text>
</svg>
`
}

async function guardar(relativa, contenido) {
  await mkdir(dirname(join(SALIDA_FRONT, relativa)), { recursive: true })
  await writeFile(join(SALIDA_FRONT, relativa), contenido, 'utf8')
  if (relativa !== 'marca/logo.svg' && relativa !== 'marca/favicon.svg') {
    await mkdir(dirname(join(SALIDA_SEED, relativa)), { recursive: true })
    await writeFile(join(SALIDA_SEED, relativa), contenido, 'utf8')
  }
}

let total = 0

for (const cat of catalogo.categorias) {
  await guardar(cat.imagen, svgCategoria(PALETAS[cat.slug] ?? PALETAS.accesorios, cat))
  total++
}

for (const banner of catalogo.banners) {
  const pal = PALETAS_BANNER[banner.tema] ?? PALETAS_BANNER.cream
  for (const archivo of new Set([banner.imagen_desktop, banner.imagen_mobile].filter(Boolean))) {
    await guardar(archivo, svgBanner(archivo, pal, banner))
    total++
  }
}

for (const prod of catalogo.productos) {
  const cat = catalogo.categorias.find((c) => c.slug === prod.categoria_slug)
  const pal = PALETAS[prod.categoria_slug] ?? PALETAS.accesorios
  for (const img of prod.imagenes) {
    await guardar(img.archivo, svgProducto(img.archivo, pal, { nombre: prod.nombre, categoria: prod.categoria_slug, categoriaNombre: cat?.nombre ?? '' }))
    total++
  }
}

const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 96" width="340" height="96" role="img" aria-label="Lingerie Luxury">
  <rect width="340" height="96" fill="#faf6f2"/>
  <text x="170" y="42" text-anchor="middle" font-family="${SERIF}" font-size="27" letter-spacing="10" fill="#1c1917">LINGERIE</text>
  <text x="170" y="70" text-anchor="middle" font-family="${SERIF}" font-style="italic" font-size="19" letter-spacing="12" fill="#7d2340">LUXURY</text>
</svg>
`
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect width="64" height="64" rx="12" fill="#7d2340"/>
  <text x="32" y="43" text-anchor="middle" font-family="${SERIF}" font-size="30" letter-spacing="-1" fill="#faf6f2">LL</text>
</svg>
`
await guardar('marca/logo.svg', logo)
await guardar('marca/favicon.svg', favicon)
await writeFile(join(FRONTEND, 'public', 'favicon.svg'), favicon, 'utf8')

console.log(`Listo: ${total} imágenes SVG de ejemplo generadas en:`)
console.log(`  - ${SALIDA_FRONT}`)
console.log(`  - ${SALIDA_SEED}`)
