import { create } from 'zustand'
import type { DadesEnquesta } from '@/components/xats/Enquesta'
import { pla } from '@/components/ui/emojis.data'
import { supabase } from '@/lib/supabase'
import { useCollaStore } from '@/stores/colla'
import { useDataCache } from '@/stores/dataCache'

export interface Grup {
  id: string
  colla_id: string
  colla_nom: string
  nom: string
  descripcio: string | null
  /** Icona, `:emoji:` de la casa o adreça d'una foto. Vegeu ImatgeGrup. */
  icona: string
  visibilitat: 'colla' | 'public'
  soc_membre: boolean
  membres: number
  subxats: number
  no_llegits: number
  ultim_at: string | null
  ultim_text: string | null
  ultim_autor: string | null
  /** Títol del subxat de l'últim missatge; null si és del general */
  ultim_xat: string | null
}

export interface Xat {
  id: string
  colla_id: string
  grup_id: string | null
  grup_nom: string | null
  grup_icona: string | null
  event_id: string | null
  event_inici: string | null
  /** Xat per a preparar l'aniversari d'esta persona, que no el veu */
  aniversari_de: string | null
  es_general: boolean
  titol: string
  creador_id: string | null
  segueix: boolean
  silenciat: boolean
  participants: number
  no_llegits: number
  puc_moderar: boolean
  ultim_at: string | null
  ultim_text: string | null
  ultim_autor: string | null
}

export interface Missatge {
  id: string
  xat_id: string
  user_id: string | null
  autor_nom: string
  autor_avatar: string | null
  text: string
  image_url: string | null
  enquesta?: DadesEnquesta | null
  resposta_id: string | null
  resposta_autor: string | null
  resposta_text: string | null
  eliminat: boolean
  created_at: string
  /** Només al mòbil, mentre s'envia */
  estat?: 'enviant' | 'error'
}

interface XatsState {
  grups: Grup[]
  /** Xats d'events que seguisc sense estar en cap grup */
  solts: Xat[]
  carregat: boolean
  collaId: string | null | undefined
  error: boolean
  carrega: (collaId: string | null) => Promise<void>
  reinicia: () => void
}

let peticio = 0

export const useXats = create<XatsState>((set, get) => ({
  grups: [],
  solts: [],
  carregat: false,
  collaId: undefined,
  error: false,

  carrega: async (collaId) => {
    const meua = ++peticio
    const clau = `xats_${collaId}`
    if (!get().carregat || get().collaId !== collaId) {
      const vist = useDataCache.getState().get<{ grups: Grup[]; solts: Xat[] }>(clau)
      set(vist ? { ...vist, carregat: true, collaId } : { grups: [], solts: [], carregat: false, collaId })
    }
    const [grups, solts] = await Promise.all([
      supabase.rpc('llista_grups', { p_colla: collaId }),
      collaId ? supabase.rpc('llista_xats', { p_solts: collaId }) : null,
    ])
    if (meua !== peticio) return // ha eixit una petició més nova (canvi de colla)
    if (grups.error || solts?.error) { set({ carregat: true, error: true }); return }
    const dades = { grups: (grups.data ?? []) as Grup[], solts: (solts?.data ?? []) as Xat[] }
    set({ ...dades, carregat: true, error: false })
    useDataCache.getState().put(clau, dades)
  },

  reinicia: () => { peticio++; set({ grups: [], solts: [], carregat: false, error: false }) },
}))

/**
 * Els meus grups, vistos des d'una colla: els seus i els públics de colles on no estic.
 * Els de les altres meues colles ixen en canviar de colla.
 */
export function grupsMeus(grups: Grup[], collaId: string | null | undefined) {
  const meues = new Set(useCollaStore.getState().colles.map(c => c.id))
  const socis = grups.filter(g => g.soc_membre)
  return { propis: socis.filter(g => g.colla_id === collaId), fora: socis.filter(g => g.colla_id !== collaId && !meues.has(g.colla_id)) }
}

export const totalNoLlegits = (s: XatsState) => {
  const { propis, fora } = grupsMeus(s.grups, s.collaId)
  return [...propis, ...fora].reduce((n, g) => n + g.no_llegits, 0) + s.solts.reduce((n, x) => n + (x.silenciat ? 0 : x.no_llegits), 0)
}

/** Text d'una línia per a les llistes */
export function resum(x: { ultim_text: string | null; ultim_autor: string | null; ultim_at: string | null }, foto: string, buit: string) {
  if (!x.ultim_at) return buit
  if (x.ultim_text === null) return buit
  return `${x.ultim_autor}: ${x.ultim_text ? pla(x.ultim_text) : foto}`
}
