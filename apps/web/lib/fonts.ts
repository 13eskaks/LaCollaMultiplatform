import localFont from 'next/font/local'

const titol = localFont({ src: '../fonts/gloock.woff2', weight: '400', variable: '--font-titol' })
const text = localFont({
  src: [
    { path: '../fonts/hanken-400.woff2', weight: '400' },
    { path: '../fonts/hanken-600.woff2', weight: '600' },
  ],
  variable: '--font-text',
})

export const lletres = `${titol.variable} ${text.variable}`
