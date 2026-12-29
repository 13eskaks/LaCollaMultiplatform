import { useEffect, useState } from 'react'
import { Platform } from 'react-native'

const w = Platform.OS === 'web' && typeof window !== 'undefined' ? window as any : null
const jaInstalada = () => w.matchMedia('(display-mode: standalone)').matches || w.navigator.standalone === true

/** Com es pot instal·lar l'app ací: botó (Chrome), instruccions (iPhone) o no cal. */
export function useInstala() {
  const [, refresca] = useState(0)
  useEffect(() => {
    if (!w) return
    const f = () => refresca(n => n + 1)
    w.addEventListener('instalable', f)
    w.addEventListener('appinstalled', f)
    return () => { w.removeEventListener('instalable', f); w.removeEventListener('appinstalled', f) }
  }, [])
  if (!w || jaInstalada()) return { mode: null, instala: async () => {} }
  const mode: 'boto' | 'ios' | 'menu' = w.__instala ? 'boto' : /iPhone|iPad/.test(w.navigator.userAgent) ? 'ios' : 'menu'
  return {
    mode,
    instala: async () => {
      if (!w.__instala) return
      w.__instala.prompt()
      await w.__instala.userChoice
      w.__instala = null
      refresca(n => n + 1)
    },
  }
}
