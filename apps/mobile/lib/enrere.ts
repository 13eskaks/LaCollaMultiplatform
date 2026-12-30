import { useEffect, useRef } from 'react'
import { Platform } from 'react-native'
import { router, usePathname } from 'expo-router'

/**
 * El botó d'arrere al navegador.
 *
 * expo-router guarda l'historial en memòria i el perd en recarregar: la fletxa de l'app
 * i el botó del mòbil deixaven d'anar al mateix lloc. Ací cada entrada de l'historial
 * porta la seua posició (`n`), que sobreviu a les recàrregues, i tot torna pel mateix camí.
 */
const web = Platform.OS === 'web' && typeof window !== 'undefined'
let posicio = 0
let restaurant = false
let propi = false
const oberts: (() => void)[] = []

if (web) {
  const { pushState, replaceState } = window.history
  posicio = window.history.state?.n ?? 0
  window.history.pushState = function (s, t, u) { posicio++; pushState.call(this, { ...s, n: posicio }, t, u) }
  window.history.replaceState = function (s, t, u) { replaceState.call(this, { ...s, n: posicio }, t, u) }

  // Abans que expo-router: si hi ha un full obert, arrere el tanca i no canvia de pantalla
  window.addEventListener('popstate', e => {
    const abans = posicio
    posicio = e.state?.n ?? 0
    if (restaurant) { restaurant = false; e.stopImmediatePropagation(); return }
    const nostre = propi
    propi = false
    if (nostre || posicio >= abans || !oberts.length) return
    e.stopImmediatePropagation()
    restaurant = true
    window.history.go(abans - posicio)
    oberts[oberts.length - 1]()
  }, true)

  // Dos tocs ràpids obrien la mateixa pantalla dues vegades
  const push = router.push
  let ultima = '', quan = 0
  router.push = (desti, opcions) => {
    const clau = JSON.stringify(desti)
    if (clau === ultima && Date.now() - quan < 600) return
    ultima = clau; quan = Date.now()
    return push(desti, opcions)
  }
}

/** Mentre `obert` és cert, el botó d'arrere crida `tanca`. (A Android ja ho fa `onRequestClose`.) */
export function useTancaAmbEnrere(obert: boolean, tanca?: () => void) {
  const fes = useRef(tanca)
  fes.current = tanca
  useEffect(() => {
    if (!web || !obert) return
    const f = () => fes.current?.()
    oberts.push(f)
    return () => { oberts.splice(oberts.indexOf(f), 1) }
  }, [obert])
}

// Si s'ha entrat per un enllaç no hi ha pantalla anterior: s'ix a la que tocaria
function pare(cami: string): string {
  const [a, b, c, d] = cami.split('/').filter(Boolean)
  if (a === 'colla' && d) return `/colla/${b}/${c}`
  if (a === 'colla') return '/(tabs)/colla'
  if (a === 'grup' || a === 'xat' || a === 'forum') return '/(tabs)/xats'
  if (a === 'event') return '/(tabs)/agenda'
  if (a === 'perfil' || a === 'language') return '/(tabs)/perfil'
  return '/'
}

export function useTorna() {
  const cami = usePathname()
  return () => {
    if (web ? posicio > 0 : router.canGoBack()) {
      if (!web) return router.back()
      propi = true
      window.history.back()
    } else if (router.canDismiss()) router.dismissTo(pare(cami) as any)
    else router.replace(pare(cami) as any)
  }
}
