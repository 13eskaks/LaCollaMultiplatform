import { useCallback, useRef } from 'react'
import { AppState } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { create } from 'zustand'

/**
 * Un sol avís per a tota l'app: «alguna cosa ha canviat a la base de dades».
 * El llança el client de Supabase en cada escriptura i el temps real quan ho fa un altre.
 */
export const useVersio = create<{ n: number }>(() => ({ n: 0 }))

let espera: ReturnType<typeof setTimeout> | undefined
export function avisaCanvi() {
  clearTimeout(espera)
  espera = setTimeout(() => useVersio.setState(s => ({ n: s.n + 1 })), 150) // diverses escriptures seguides = una recàrrega
}

/** Carrega en entrar a la pantalla, en tornar a l'app i quan canvia qualsevol dada mentre es veu. */
export function useAlEntrar(carrega: () => unknown, deps: unknown[]) {
  const ultima = useRef(carrega)
  ultima.current = carrega
  useFocusEffect(useCallback(() => {
    ultima.current()
    const canvis = useVersio.subscribe(() => { ultima.current() })
    const app = AppState.addEventListener('change', s => { if (s === 'active') ultima.current() })
    return () => { canvis(); app.remove() }
  }, deps)) // eslint-disable-line react-hooks/exhaustive-deps
}
