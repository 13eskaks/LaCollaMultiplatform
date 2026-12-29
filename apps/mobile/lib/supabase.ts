import { Platform } from 'react-native'
import { createClient } from '@supabase/supabase-js'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { avisaCanvi } from '@/lib/dades'
import * as SecureStore from 'expo-secure-store'

// Tokens al magatzem xifrat del mòbil. Al navegador no n'hi ha: AsyncStorage.
const storage = Platform.OS === 'web' ? AsyncStorage : {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
}

// Qualsevol escriptura avisa les pantalles obertes. Els xats tenen el seu propi canal.
const LECTURA = /\/rpc\/(llista_|get_|marca_llegit|primers_passos|genera_quotes|vota_enquesta)|\/xat_missatges/
const demana: typeof fetch = async (url, opcions) => {
  const res = await fetch(url, opcions)
  const metode = opcions?.method ?? 'GET'
  const cami = String(url instanceof Request ? url.url : url)
  if (res.ok && metode !== 'GET' && metode !== 'HEAD' && cami.includes('/rest/v1/') && !LECTURA.test(cami)) avisaCanvi()
  return res
}

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  {
    global: { fetch: demana },
    auth: {
      storage: typeof window === 'undefined' && Platform.OS === 'web' ? undefined : storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
)

/**
 * Usuari de la sessió guardada, sense passar per la xarxa. `auth.getUser()` fa una
 * petició cada vegada i retardava totes les pantalles; els permisos els comprova
 * igualment la base de dades en cada consulta.
 */
export async function getUsuari() {
  const { data } = await supabase.auth.getSession()
  return { data: { user: data.session?.user ?? null } }
}
