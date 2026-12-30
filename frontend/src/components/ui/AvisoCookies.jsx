import { useState } from 'react'

const CLAVE_CONSENTIMIENTO = 'll_consentimiento_cookies'

export default function AvisoCookies() {
  const [visible, setVisible] = useState(() => localStorage.getItem(CLAVE_CONSENTIMIENTO) !== 'aceptado')

  const aceptar = () => {
    localStorage.setItem(CLAVE_CONSENTIMIENTO, 'aceptado')
    setVisible(false)
  }

  if (!visible) return null

  return (
    <aside
      role="dialog"
      aria-label="Consentimiento de cookies"
      className="fixed bottom-4 left-4 right-4 z-[80] mx-auto max-w-3xl border border-ink/10 bg-cream p-5 shadow-[0_16px_50px_rgba(28,25,23,0.18)] sm:left-auto sm:right-6 sm:max-w-md"
    >
      <p className="font-display text-xl text-ink">Tu privacidad importa</p>
      <p className="mt-2 text-sm font-light leading-relaxed text-ink/65">
        Usamos cookies esenciales para mantener tu sesión y recordar tus preferencias. Google puede procesar datos de inicio de sesión conforme a su política. Al continuar, aceptás estas condiciones.
      </p>
      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={aceptar}
          className="bg-ink px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-cream hover:bg-wine"
        >
          Aceptar cookies
        </button>
      </div>
    </aside>
  )
}
