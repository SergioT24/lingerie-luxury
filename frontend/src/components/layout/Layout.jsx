import { Outlet } from 'react-router-dom'
import { Header } from './Header'
import { Footer } from './Footer'
import { CartDrawer } from '../cart/CartDrawer'
import { WhatsappFlotante } from './WhatsappFlotante'

/** Estructura común de todas las páginas: header + contenido + footer + bolsa lateral + chat de WhatsApp. */
export function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      <WhatsappFlotante />
    </div>
  )
}
