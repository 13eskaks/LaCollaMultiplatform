import { create } from 'zustand'
import type { Colla, CollaMembre } from '@lacolla/shared'
import { isComissio } from '@lacolla/shared'
import { getUsuari, supabase } from '@/lib/supabase'
import { useDataCache } from '@/stores/dataCache'

type MeuaColla = Colla & { membership?: CollaMembre }

interface CollaState {
  colles: MeuaColla[]
  collaActiva: Colla | null
  membershipActiva: CollaMembre | null
  loading: boolean
  /** No s'han pogut carregar les colles i no n'hi ha cap de guardada */
  error: boolean
  loadColles: () => Promise<void>
  setCollaActiva: (collaId: string) => void
  isMembreActiu: () => boolean
  isComissioActiva: () => boolean
  reinicia: () => void
}

const BUIT = { colles: [], collaActiva: null, membershipActiva: null, loading: true, error: false }
const cau = () => useDataCache.getState()

export const useCollaStore = create<CollaState>((set, get) => {
  function aplica(colles: MeuaColla[]) {
    const id = get().collaActiva?.id ?? cau().get<string>('colla_activa')
    const activa = colles.find(c => c.id === id) ?? colles[0] ?? null
    set({ colles, collaActiva: activa, membershipActiva: activa?.membership ?? null, loading: false, error: false })
  }

  return {
    ...BUIT,

    loadColles: async () => {
      const { data: { user } } = await getUsuari()
      if (!user) { set({ ...BUIT, loading: false }); return }

      const clau = `colles_${user.id}`
      const vistes = cau().get<MeuaColla[]>(clau)
      if (get().colles.length === 0) {
        if (vistes?.length) aplica(vistes)
        else set({ loading: true, error: false })
      }

      const { data, error } = await supabase
        .from('colla_membres')
        .select('*, colles(*)')
        .eq('user_id', user.id)
        .eq('estat', 'actiu')
        .order('data_ingres', { ascending: false })

      // Sense connexió no vol dir sense colla: no es toca el que ja hi havia
      if (error) { set({ loading: false, error: get().colles.length === 0 }); return }

      const colles = (data ?? []).filter(m => m.colles).map(({ colles: colla, ...m }) => ({ ...colla, membership: m })) as MeuaColla[]
      aplica(colles)
      cau().put(clau, colles)
    },

    setCollaActiva: (collaId) => {
      const colla = get().colles.find(c => c.id === collaId)
      if (!colla) return
      set({ collaActiva: colla, membershipActiva: colla.membership ?? null })
      cau().put('colla_activa', collaId)
    },

    isMembreActiu: () => get().membershipActiva?.estat === 'actiu',

    isComissioActiva: () => {
      const rol = get().membershipActiva?.rol
      return rol ? isComissio(rol) : false
    },

    reinicia: () => set(BUIT),
  }
})
