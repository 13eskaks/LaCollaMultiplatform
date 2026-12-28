import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import type { Profile } from '@lacolla/shared'
import { supabase } from '@/lib/supabase'
import { useCollaStore } from '@/stores/colla'
import { useDataCache } from '@/stores/dataCache'
import { useXats } from '@/stores/xats'

interface AuthState {
  session: Session | null
  profile: Profile | null
  loading: boolean
  setSession: (session: Session | null) => void
  loadProfile: () => Promise<void>
  signOut: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  profile: null,
  loading: true,

  setSession: (session) => {
    const abans = get().session?.user.id
    set({ session, loading: false })
    // Sessió tancada o canvi d'usuari: no queda res de l'anterior al mòbil
    if (abans && abans !== session?.user.id) {
      set({ profile: null })
      useCollaStore.getState().reinicia()
      useXats.getState().reinicia()
      useDataCache.getState().clear()
    }
  },

  loadProfile: async () => {
    const id = get().session?.user.id
    if (!id) return
    if (!get().profile) set({ profile: useDataCache.getState().get<Profile>(`perfil_${id}`) ?? null })
    const { data } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle()
    if (!data) return
    set({ profile: data })
    useDataCache.getState().put(`perfil_${id}`, data)
  },

  signOut: async () => {
    // 'local': també ix si no hi ha connexió
    await supabase.auth.signOut({ scope: 'local' })
    get().setSession(null)
  },
}))
