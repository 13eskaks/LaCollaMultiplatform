import { Platform } from 'react-native'
import type { User } from '@supabase/supabase-js'
import { create } from 'zustand'
import { supabase } from '@/lib/supabase'

/**
 * Instal·lar la web com a app. S'avisa a la portada i a Inici sempre que no estiga instal·lada.
 *
 * Com se sap que ho està:
 * - Oberta com a app.
 * - Android: ho diu Chrome. Si la lleven, torna a oferir-la (`beforeinstallprompt`).
 * - iPhone: Safari no ho diu, però l'app ho apunta al compte cada dia que s'obri. Si fa més
 *   d'una setmana que no s'obri com a app, tornem a avisar.
 * La creu només la lleva fins l'endemà.
 */
export type Mode = 'boto' | 'ios' | 'iosAltres' | 'menu' | 'fora'
interface Memoria { instalada?: number; no?: number }

const DIA = 86_400_000
const w = Platform.OS === 'web' && typeof window !== 'undefined' ? window as any : null
const ua: string = w?.navigator.userAgent ?? ''
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && w?.navigator.maxTouchPoints > 1)
const mobil = ios || /Android/.test(ua)
const plataforma = ios ? 'ios' : mobil ? 'android' : 'ordinador'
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

// Chrome tarda un poc a oferir-la: abans d'ensenyar els passos a mà, se li dona temps
let espera = /Android/.test(ua) && /Chrome\//.test(ua) && !/SamsungBrowser/.test(ua)
/** El compte l'ha oberta com a app esta setmana, en este tipus d'aparell */
let alCompte = false

/** Cal avisar sense que ho demanen? */
function avisa(m: Mode | null) {
  if (!m) return false
  const { instalada, no = 0 } = llig()
  if (Date.now() - no < DIA) return false
  if (m === 'boto') return true // Chrome només ho oferix si no hi és
  if (alCompte || (instalada && !ios)) return false
  return m === 'menu' ? mobil && !espera : true // a l'ordinador, només si es pot fer amb un toc
}

interface Instala {
  mode: Mode | null
  avis: boolean
  passos: boolean
  /** Ja s'ha mirat al compte si la té */
  mirat: boolean
  instala: () => Promise<void>
  obriPassos: () => void
  tancaPassos: () => void
  araNo: () => void
  /** Dins de l'app ho apunta al compte; al navegador ho consulta */
  mira: (usuari: User) => Promise<void>
}

export const useInstala = create<Instala>((set) => {
  const refresca = () => { const m = mode(); set({ mode: m, avis: avisa(m) }) }
  const tinc = () => guarda({ instalada: Date.now() })
  if (w) {
    if (comApp()) tinc()
    const oferix = () => { if (llig().instalada) guarda({}); refresca() } // l'havien llevada
    if (w.__instala) queueMicrotask(oferix)
    w.addEventListener('instalable', oferix)
    w.addEventListener('appinstalled', () => { w.__instala = null; tinc(); refresca() })
    w.navigator.getInstalledRelatedApps?.().then((apps: unknown[]) => { if (apps.length && !w.__instala) { tinc(); refresca() } }).catch(() => {})
    if (espera) setTimeout(() => { espera = false; refresca() }, 5000)
  }
  const m = mode()
  return {
    mode: m, avis: avisa(m), passos: false, mirat: false,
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
    mira: async (usuari) => {
      if (!w) return
      if (comApp()) {
        const app = usuari.user_metadata?.app ?? {}
        if (Date.now() - (app[plataforma] ?? 0) > DIA) await supabase.auth.updateUser({ data: { app: { ...app, [plataforma]: Date.now() } } })
        return
      }
      const { data } = await supabase.auth.getUser() // la sessió guardada pot ser d'abans d'instal·lar-la
      if (!data.user) return // sense connexió no se sap: no es molesta
      alCompte = Date.now() - (data.user.user_metadata?.app?.[plataforma] ?? 0) < 7 * DIA
      set({ mirat: true })
      refresca()
    },
  }
})
