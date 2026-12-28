import { Platform } from 'react-native'
import { createClient } from '@supabase/supabase-js'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'

// Tokens al magatzem xifrat del mòbil. Al navegador no n'hi ha: AsyncStorage.
const storage = Platform.OS === 'web' ? AsyncStorage : {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
}

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  {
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
