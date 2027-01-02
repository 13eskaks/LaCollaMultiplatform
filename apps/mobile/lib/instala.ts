import { Platform } from 'react-native'
import { create } from 'zustand'

/**
 * Instal·lar la web com a app.
 *
 * - Instal·lada (oberta com a app, o el navegador ho diu): no s'avisa.
 * - Desinstal·lada: Chrome torna a oferir la instal·lació (`beforeinstallprompt`), i tornem a avisar.
 * - «Ara no»: no es torna a dir en dos setmanes.
 * - iPhone: Safari no diu mai si està instal·lada; «Ja la tinc» val tres mesos.
 */
export type Mode = 'boto' | 'ios' | 'iosAltres' | 'menu' | 'fora'
interface Memoria { instalada?: number; no?: number }

const DIA = 86_400_000
const w = Platform.OS === 'web' && typeof window !== 'undefined' ? window as any : null
const ua: string = w?.navigator.userAgent ?? ''
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && w?.navigator.maxTouchPoints > 1)
const mobil = ios || /Android/.test(ua)
const comApp = () => w.matchMedia('(display-mode: standalone)').matches || w.navigator.standalone === true

function llig(): Memoria { try { return JSON.parse(w.localStorage.getItem('instala') ?? '{}') } catch { return {} } }
function guarda(m: Memoria) { try { w.localStorage.setItem('instala', JSON.stringify(m)) } catch { /* navegació privada */ } }

function mode(): Mode | null {
  if (!w || comApp()) return null
  if (w.__instala) return 'boto'
  if (/FBAN|FBAV|Instagram|TikTok|musical_ly|Line\//.test(ua)) return 'fora'
  if (ios) return /CriOS|FxiOS|EdgiOS/.test(ua) ? 'iosAltres' : 'ios'
  return 'menu'
}

/** Cal avisar sense que ho demanen? */
function avisa(m: Mode | null) {
  if (!m) return false
  const { instalada = 0, no = 0 } = llig()
  if (Date.now() - no < 14 * DIA) return false
  if (instalada && !(ios && Date.now() - instalada > 90 * DIA)) return false
  // Chrome que no ho oferix: ja està instal·lada. A l'ordinador, només si es pot fer amb un toc.
  if (m === 'menu') return mobil && (!/Chrome\//.test(ua) || /SamsungBrowser/.test(ua))
  return true
}

interface Instala {
  mode: Mode | null
  avis: boolean
  passos: boolean
  instala: () => Promise<void>
  obriPassos: () => void
  tancaPassos: () => void
  araNo: () => void
  jaLaTinc: () => void
}

export const useInstala = create<Instala>((set) => {
  const refresca = () => { const m = mode(); set({ mode: m, avis: avisa(m) }) }
  const tinc = () => { guarda({ instalada: Date.now() }); set({ avis: false, passos: false }) }
  if (w) {
    if (comApp()) guarda({ instalada: Date.now() })
    const oferix = () => { if (llig().instalada) guarda({}); refresca() } // Chrome només ho oferix si no hi és: l'han llevada
    if (w.__instala) queueMicrotask(oferix)
    w.addEventListener('instalable', oferix)
    w.addEventListener('appinstalled', () => { w.__instala = null; tinc(); refresca() })
    w.navigator.getInstalledRelatedApps?.().then((apps: unknown[]) => { if (apps.length && !w.__instala) { guarda({ instalada: Date.now() }); refresca() } }).catch(() => {})
  }
  const m = mode()
  return {
    mode: m, avis: avisa(m), passos: false,
    instala: async () => {
      const oferta = w?.__instala
      if (!oferta) return
      oferta.prompt()
      const { outcome } = await oferta.userChoice
      w.__instala = null // només es pot usar una vegada
      guarda(outcome === 'accepted' ? { instalada: Date.now() } : { no: Date.now() })
      refresca()
    },
    obriPassos: () => set({ passos: true }),
    tancaPassos: () => set({ passos: false }),
    araNo: () => { guarda({ ...llig(), no: Date.now() }); set({ avis: false }) },
    jaLaTinc: tinc,
  }
})
