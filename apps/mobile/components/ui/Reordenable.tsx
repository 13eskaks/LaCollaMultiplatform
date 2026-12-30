import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Animated, Dimensions, PanResponder, Platform, View, type GestureResponderHandlers, type ScrollView } from 'react-native'
import * as Haptics from 'expo-haptics'

/** Perquè la pàgina es desplace sola en arrossegar cap a la vora */
export interface Desplaçament { ref: RefObject<ScrollView | null>; y: RefObject<number>; bloqueja: (si: boolean) => void }

interface Props<T> {
  items: T[]
  clau: (x: T) => string
  onReordena: (items: T[]) => void
  /** `nansa` va a la vista que s'agafa per a moure; `movent` diu si és este el que es mou */
  renderItem: (x: T, i: number, nansa: GestureResponderHandlers & { style: object }, movent: boolean) => ReactNode
  /** Tocar la nansa sense moure-la */
  onToca?: (x: T) => void
  gap?: number
  scroll?: Desplaçament
}

const NATIU = Platform.OS !== 'web'
const NANSA = NATIU ? {} : { touchAction: 'none', cursor: 'grab' }

/** Llista vertical que s'ordena arrossegant. Els elements poden tindre altures diferents. */
export function Reordenable<T>({ items, clau, onReordena, renderItem, onToca, gap = 0, scroll }: Props<T>) {
  const caixes = useRef(new Map<string, { y: number; h: number }>())
  const [mou, setMou] = useState<{ de: number; a: number } | null>(null)
  return (
    <View style={{ gap }}>
      {items.map((x, i) => {
        const k = clau(x)
        const alt = mou ? (caixes.current.get(clau(items[mou.de]))?.h ?? 0) + gap : 0
        const des = !mou || i === mou.de ? 0 : i > mou.de && i <= mou.a ? -alt : i < mou.de && i >= mou.a ? alt : 0
        return (
          <Fila key={k} i={i} des={des} lliure={!mou} movent={mou?.de === i} scroll={scroll}
            onCaixa={(y, h) => { if (!mou) caixes.current.set(k, { y, h }) }}
            onMou={d => {
              const jo = caixes.current.get(k)
              if (!jo) return
              let a = i
              items.forEach((o, j) => {
                const c = caixes.current.get(clau(o))
                if (!c || j === i) return
                const mig = c.y + c.h / 2
                if (j > i && jo.y + jo.h + d > mig) a = Math.max(a, j)
                if (j < i && jo.y + d < mig) a = Math.min(a, j)
              })
              setMou(m => {
                if (m?.de === i && m.a === a) return m
                Haptics.selectionAsync().catch(() => {})
                return { de: i, a }
              })
            }}
            onAcaba={toc => {
              if (toc) onToca?.(x)
              else if (mou && mou.a !== mou.de) { const n = [...items]; const [z] = n.splice(mou.de, 1); n.splice(mou.a, 0, z); onReordena(n) }
              setMou(null)
            }}>
            {(nansa, movent) => renderItem(x, i, nansa, movent)}
          </Fila>
        )
      })}
    </View>
  )
}

function Fila({ des, lliure, movent, scroll, onCaixa, onMou, onAcaba, children }: {
  i: number; des: number; lliure: boolean; movent: boolean; scroll?: Desplaçament
  onCaixa: (y: number, h: number) => void; onMou: (d: number) => void; onAcaba: (toc: boolean) => void
  children: (nansa: GestureResponderHandlers & { style: object }, movent: boolean) => ReactNode
}) {
  const y = useRef(new Animated.Value(0)).current
  const ara = useRef({ onMou, onAcaba, scroll })
  ara.current = { onMou, onAcaba, scroll }

  useLayoutEffect(() => {
    if (movent) return
    // En deixar-lo, la llista ja té l'ordre nou: s'ha de posar a zero abans de pintar
    if (lliure) { y.stopAnimation(); y.setValue(0) } else Animated.timing(y, { toValue: des, duration: 160, useNativeDriver: false }).start()
  }, [des, lliure, movent])

  const pan = useMemo(() => {
    let s0 = 0, dy = 0, dit = 0, mogut = false, rellotge: ReturnType<typeof setInterval> | undefined
    const posa = () => { const d = dy + (ara.current.scroll ? ara.current.scroll.y.current - s0 : 0); y.setValue(d); ara.current.onMou(d) }
    const acaba = () => {
      clearInterval(rellotge); rellotge = undefined
      ara.current.scroll?.bloqueja(false)
      ara.current.onAcaba(!mogut)
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => { mogut = false; dy = 0; s0 = ara.current.scroll?.y.current ?? 0; ara.current.scroll?.bloqueja(true) },
      onPanResponderMove: (_, g) => {
        if (!mogut && Math.abs(g.dy) < 5) return
        mogut = true; dy = g.dy; dit = g.moveY
        posa()
        if (ara.current.scroll && !rellotge) rellotge = setInterval(() => {
          const alt = Dimensions.get('window').height, sc = ara.current.scroll!
          const v = dit < 130 ? -(130 - dit) / 8 : dit > alt - 130 ? (dit - alt + 130) / 8 : 0
          if (!v) return
          sc.ref.current?.scrollTo({ y: Math.max(0, sc.y.current + v), animated: false })
          posa()
        }, 16)
      },
      onPanResponderRelease: acaba,
      onPanResponderTerminate: acaba,
    })
  }, [])

  return (
    <Animated.View onLayout={e => onCaixa(e.nativeEvent.layout.y, e.nativeEvent.layout.height)} style={{ transform: [{ translateY: y }], zIndex: movent ? 10 : 0, elevation: movent ? 8 : 0 }}>
      {children({ ...pan.panHandlers, style: NANSA }, movent)}
    </Animated.View>
  )
}
