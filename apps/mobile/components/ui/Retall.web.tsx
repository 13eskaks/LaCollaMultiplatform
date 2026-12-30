import { useEffect, useRef, useState } from 'react'
import { Alert, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { create } from 'zustand'
import { colors, spacing, typography } from '@/theme'
import { Button, IconButton } from './Button'
import { Modal } from './Modal'
import { Tap } from './Tap'
import { Text } from './Text'
import type { PeticioRetall } from './Retall'

type Resultat = { uri: string; mime?: string; prop?: number } | null
const useRetall = create<{ p: (PeticioRetall & { fet: (r: Resultat) => void }) | null }>(() => ({ p: null }))

/** Obri la pantalla de retallar i torna la foto enquadrada, o null si es cancel·la. */
export const retalla = (p: PeticioRetall) => new Promise<Resultat>(fet => useRetall.setState({ p: { ...p, fet } }))

const COSTAT = 1600
const ZOOM = 5
/** null: la proporció de la foto */
const FORMES: [string, number | null][] = [['retall.sencera', null], ['retall.quadrada', 1], ['4:3', 4 / 3], ['3:4', 3 / 4], ['16:9', 16 / 9]]

/** Es posa una vegada, al capdamunt de l'app. */
export function Retall() {
  const p = useRetall(s => s.p)
  const tanca = (r: Resultat) => { useRetall.setState({ p: null }); p?.fet(r) }
  // Es munta en obrir: així queda per damunt de qualsevol full que ja estiga obert
  return p && (
    <Modal visible animationType="none" onRequestClose={() => tanca(null)}>
      <Editor key={p.uri} {...p} onFet={tanca} />
    </Modal>
  )
}

function Editor({ uri, aspecte, rodona, onFet }: PeticioRetall & { onFet: (r: Resultat) => void }) {
  const { t } = useTranslation()
  const { width, height } = useWindowDimensions()
  const img = useRef<HTMLImageElement>(null)
  const [mida, setMida] = useState<{ w: number; h: number } | null>(null)
  const [v, setV] = useState({ z: 1, x: 0, y: 0, gir: 0 })
  const [forma, setForma] = useState<number | null>(null)
  const [fent, setFent] = useState(false)
  const dits = useRef(new Map<number, { x: number; y: number }>())

  const tombada = v.gir % 2 === 1
  const w = mida ? (tombada ? mida.h : mida.w) : 1, h = mida ? (tombada ? mida.w : mida.h) : 1
  const prop = aspecte ? aspecte[0] / aspecte[1] : forma ?? w / h
  const fw = Math.min(width - 48, 520, (height - (aspecte ? 280 : 350)) * prop), fh = fw / prop
  const base = Math.max(fw / w, fh / h) // a zoom 1, la foto ja cobrix tot el marc
  const s = base * v.z

  // Mai no queda un forat dins del marc
  const dins = (n: typeof v) => {
    const z = Math.min(ZOOM, Math.max(1, n.z)), mx = Math.max(0, (w * base * z - fw) / 2), my = Math.max(0, (h * base * z - fh) / 2)
    return { ...n, z, x: Math.min(mx, Math.max(-mx, n.x)), y: Math.min(my, Math.max(-my, n.y)) }
  }
  const mou = (dx: number, dy: number, factor = 1) => setV(a => {
    const z = Math.min(ZOOM, Math.max(1, a.z * factor)), k = z / a.z
    return dins({ ...a, z, x: a.x * k + dx, y: a.y * k + dy })
  })

  const baixa = (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); dits.current.set(e.pointerId, { x: e.clientX, y: e.clientY }) }
  const arrossega = (e: React.PointerEvent) => {
    const abans = dits.current.get(e.pointerId)
    if (!abans) return
    const ara = { x: e.clientX, y: e.clientY }
    const altre = [...dits.current].find(([id]) => id !== e.pointerId)?.[1]
    const n = dits.current.size
    dits.current.set(e.pointerId, ara)
    const d = (a: { x: number; y: number }) => altre ? Math.max(20, Math.hypot(a.x - altre.x, a.y - altre.y)) : 1
    mou((ara.x - abans.x) / n, (ara.y - abans.y) / n, d(ara) / d(abans))
  }
  const alça = (e: React.PointerEvent) => dits.current.delete(e.pointerId)

  async function desa() {
    if (!img.current || !mida) return
    if (prop === w / h && v.z === 1 && !v.gir) { onFet({ uri, prop }); return } // sencera: no cal refer-la
    setFent(true)
    const ample = Math.round(Math.min(prop >= 1 ? COSTAT : COSTAT * prop, Math.max(320, fw / s))), k = ample / fw
    const llenç = document.createElement('canvas')
    llenç.width = ample; llenç.height = Math.round(ample / prop)
    const c = llenç.getContext('2d')!
    c.fillStyle = '#fff'; c.fillRect(0, 0, llenç.width, llenç.height)
    c.translate(llenç.width / 2 + v.x * k, llenç.height / 2 + v.y * k)
    c.rotate((v.gir * Math.PI) / 2); c.scale(s * k, s * k)
    c.imageSmoothingQuality = 'high'
    c.drawImage(img.current, -mida.w / 2, -mida.h / 2, mida.w, mida.h)
    llenç.toBlob(b => onFet(b ? { uri: URL.createObjectURL(b), mime: 'image/jpeg', prop } : { uri }), 'image/jpeg', 0.88)
  }

  // Tecles i roda, per a l'ordinador
  const caixa = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = caixa.current
    const roda = (e: WheelEvent) => { e.preventDefault(); mou(0, 0, Math.exp(-e.deltaY / 400)) }
    el?.addEventListener('wheel', roda, { passive: false })
    return () => el?.removeEventListener('wheel', roda)
  })

  return (
    <View style={styles.pantalla}>
      <View style={styles.cap}>
        <IconButton icon="x" label={t('common.cancel')} color={colors.white} onPress={() => onFet(null)} />
        <Text style={styles.titol}>{t('retall.titol')}</Text>
        <IconButton icon="arrow-clockwise" label={t('retall.gira')} color={colors.white} onPress={() => setV(a => ({ z: 1, x: 0, y: 0, gir: (a.gir + 1) % 4 }))} />
      </View>
      <div ref={caixa} aria-label={t('retall.titol')} onPointerDown={baixa} onPointerMove={arrossega} onPointerUp={alça} onPointerCancel={alça}
        style={{ flex: 1, position: 'relative', overflow: 'hidden', touchAction: 'none', cursor: 'grab' }}>
        <img ref={img} src={uri} crossOrigin={/^http/.test(uri) ? 'anonymous' : undefined} alt="" draggable={false}
          onLoad={e => setMida({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          onError={() => { onFet(null); Alert.alert(t('common.error'), t('retall.error')) }}
          style={{ position: 'absolute', left: '50%', top: '50%', width: mida?.w, height: mida?.h, maxWidth: 'none', opacity: mida ? 1 : 0, marginLeft: -(mida?.w ?? 0) / 2, marginTop: -(mida?.h ?? 0) / 2, transform: `translate(${v.x}px, ${v.y}px) rotate(${v.gir * 90}deg) scale(${s})` }} />
        {/* Tot el que queda fora del marc, a les fosques */}
        <div style={{ position: 'absolute', left: '50%', top: '50%', width: fw, height: fh, transform: 'translate(-50%, -50%)', borderRadius: rodona ? '50%' : 6, boxShadow: '0 0 0 3000px rgba(10, 15, 28, .72)', outline: '2px solid #fff', pointerEvents: 'none' }} />
      </div>
      <View style={styles.peu}>
        {!aspecte && (
          <View style={styles.formes} accessibilityRole="radiogroup">
            {FORMES.map(([nom, p]) => (
              <Tap key={nom} style={[styles.forma, forma === p && styles.formaTriada]} accessibilityRole="radio" accessibilityState={{ checked: forma === p }} onPress={() => { setForma(p); setV(a => ({ z: 1, x: 0, y: 0, gir: a.gir })) }}>
                <Text style={[styles.formaText, forma === p && { color: colors.black }]}>{nom.includes(':') ? nom : t(nom)}</Text>
              </Tap>
            ))}
          </View>
        )}
        <Text style={styles.ajuda}>{t('retall.ajuda')}</Text>
        <input type="range" min={1} max={ZOOM} step={0.01} value={v.z} aria-label={t('retall.zoom')} onChange={e => mou(0, 0, Number(e.target.value) / v.z)}
          style={{ width: '100%', maxWidth: 420, height: 32, accentColor: colors.gold[300], margin: 0 }} />
        <Button size="lg" variant="premium" label={t('retall.fet')} disabled={!mida} loading={fent} onPress={desa} style={{ alignSelf: 'stretch' }} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.black },
  cap:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing[3], minHeight: 60, zIndex: 1, backgroundColor: colors.black },
  titol:    { ...typography.h3, color: colors.white },
  peu:      { padding: spacing[6], gap: spacing[4], alignItems: 'center', zIndex: 1, backgroundColor: colors.black },
  formes:   { flexDirection: 'row', gap: 6 },
  forma:    { minHeight: 40, paddingHorizontal: 11, borderRadius: 20, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
  formaTriada: { backgroundColor: colors.gold[300] },
  formaText: { ...typography.bodySm, fontWeight: '600', color: colors.white },
  ajuda:    { ...typography.bodySm, color: colors.gray[300], textAlign: 'center' },
})
