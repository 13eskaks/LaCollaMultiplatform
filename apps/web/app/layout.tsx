import type { Metadata } from 'next'
import { lletres } from '@/lib/fonts'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://lacolla.app'),
  title: 'LaColla · Tota la colla en una app',
  description: 'Grups, xats, events, votacions i comptes de la teua colla, en una sola app.',
  openGraph: {
    title: 'LaColla',
    description: 'Grups, xats, events, votacions i comptes de la teua colla, en una sola app.',
    type: 'website',
    images: ['/og.png'],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ca" className={lletres}>
      <body>
        {children}
      </body>
    </html>
  )
}
