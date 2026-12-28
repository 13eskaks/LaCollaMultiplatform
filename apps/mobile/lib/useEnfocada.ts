import { useCallback, useState } from 'react'
import { useFocusEffect } from 'expo-router'

/** Cert mentre la pantalla és la que es veu (les pestanyes es queden muntades). */
export function useEnfocada() {
  const [enfocada, setEnfocada] = useState(false)
  useFocusEffect(useCallback(() => { setEnfocada(true); return () => setEnfocada(false) }, []))
  return enfocada
}
