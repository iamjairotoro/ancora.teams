import type { Metadata, Viewport } from 'next'
import Apertura from '@/components/arranque/Apertura'
import { IMAGENES_DE_INICIO } from '@/lib/apertura/splash'
import { Plus_Jakarta_Sans } from 'next/font/google'
import { cookies } from 'next/headers'
import { AuthGateProvider } from '@/lib/AuthGateContext'
import { VentanasProvider } from '@/components/ventanas/VentanasProvider'
import RespuestaAlToque from '@/components/RespuestaAlToque'
import DiagnosticoViewport from '@/components/DiagnosticoViewport'
import './globals.css'
import './ancora-tokens-v5.css'
import './ancora-tipo.css'
import './ancora-movimiento.css'
import './ancora-boton.css'
import './songs.css'
import './songs-movil.css'
import './chats-movil.css'
import './admin-movil.css'
import './person-drawer.css'
import './person-drawer-extra.css'
import './home.css'
import { NOMBRE_MARCA } from '@/lib/organizacion'

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  preload: false,   // en teléfono no se usa: sin precarga solo se descarga donde un componente de escritorio la pide
  variable: '--font-jakarta',
  display: 'swap',
})

export const metadata: Metadata = {
  title: NOMBRE_MARCA,
  description: 'Gestión de setlist y confirmaciones',
  manifest: '/manifest.json',
  icons: { icon: '/icon-192.png?v=2', apple: '/icon-192.png?v=2' },
  appleWebApp: { capable: true, statusBarStyle: 'default', startupImage: IMAGENES_DE_INICIO, title: NOMBRE_MARCA },
}

// Punto 42: el fondo del tema oscuro (#1E1E1E), no negro puro.
export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAFAFA' },
    { media: '(prefers-color-scheme: dark)', color: '#1E1E1E' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Cookie espejo `anc-theme` (ver lib/useDarkMode.ts): el servidor pinta
  // data-theme sin parpadeo. Con Sistema no hay cookie y <html> queda sin
  // atributo: el CSS sigue prefers-color-scheme.
  const saved = cookies().get('anc-theme')?.value
  const theme = saved === 'light' || saved === 'dark' ? saved : undefined
  return (
    <html lang="es" className={jakarta.variable} data-theme={theme} suppressHydrationWarning>
      <body className="min-h-screen" suppressHydrationWarning>
        <Apertura />
        <RespuestaAlToque />
        <DiagnosticoViewport />
        <AuthGateProvider><VentanasProvider>{children}</VentanasProvider></AuthGateProvider>
      </body>
    </html>
  )
}
