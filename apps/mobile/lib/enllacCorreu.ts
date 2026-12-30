import { Platform } from 'react-native'
import { supabase } from '@/lib/supabase'

/**
 * Enllaços dels correus de Supabase (contrasenya nova, confirmar el compte): tornen a
 * l'arrel de la web amb la sessió, o l'error, darrere del `#`. `public/index.html` ho
 * guarda en `__correu` i ho lleva de l'adreça.
 */
const web = Platform.OS === 'web' && typeof window !== 'undefined'
const guardat: string | undefined = web ? (window as any).__correu : undefined

let resultat: 'contrasenya' | 'caducat' | null = null

/** Obri la sessió de l'enllaç, si s'ha entrat per un */
export async function obriEnllacCorreu() {
  if (!guardat) return
  const dades = new URLSearchParams(guardat)
  const access_token = dades.get('access_token'), refresh_token = dades.get('refresh_token')
  const { error } = access_token && refresh_token ? await supabase.auth.setSession({ access_token, refresh_token }) : { error: true }
  resultat = error ? 'caducat' : dades.get('type') === 'recovery' ? 'contrasenya' : null
}

/** Què cal fer després d'obrir l'enllaç. Només ho diu una vegada. */
export function pendentDelCorreu() { const r = resultat; resultat = null; return r }
