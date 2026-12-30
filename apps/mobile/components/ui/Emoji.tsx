import { createElement, memo, useEffect, useMemo, useState } from 'react'
import { Platform, ScrollView, StyleSheet, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useTranslation } from 'react-i18next'
import { colors, radius, spacing } from '@/theme'
import { EMOJIS, FESTA, PER_CODI, trossos } from './emojis.data'
import { Icon } from './Icon'
import { Image } from './Image'
import { Tap } from './Tap'
import { Text, TextInput } from './Text'

// Dibuixos d'OpenMoji (CC BY-SA 4.0) amb vora blanca de pegatina. Els fitxers viuen amb la web: `public/pegatines`.
const BASE = Platform.OS === 'web' ? `${process.env.EXPO_BASE_URL ?? ''}/pegatines/` : 'https://13eskaks.github.io/LaCollaMultiplatform/pegatines/'
const FULL_COLUMNES = 12
const codiDe = (e: string) => [...e].filter(c => c !== '\uFE0F').map(c => c.codePointAt(0)!.toString(16).padStart(4, '0')).join('-')

const MOD = '\\uFE0F?[\\u{1F3FB}-\\u{1F3FF}]?\\uFE0F?'
const UN = `[\\u{1F1E6}-\\u{1F1FF}]{2}|[#*0-9]\\uFE0F?\\u20E3|[\\u2000-\\u32FF\\u00A9\\u00AE]\\uFE0F|(?:[\\u{1F000}-\\u{1FAFF}\\u2600-\\u27BF\\u2B00-\\u2BFF\\u231A\\u231B\\u23E9-\\u23F3])${MOD}(?:\\u200D(?:[\\u{1F000}-\\u{1FAFF}\\u2600-\\u27BF\\u2B00-\\u2BFF])${MOD})*`
const PARTIX = new RegExp(`(${UN})`, 'u')
const PRIMER = new RegExp(`^(${UN}) ?(.*)$`, 'su')
const SENCER = new RegExp(`^(?:${UN})$`, 'u')
export const esEmojiSistema = (x?: string | null) => !!x && SENCER.test(x)

/** L'emoji del principi, si n'hi ha, i la resta */
export const separaPrimer = (text: string): [string, string] => { const m = PRIMER.exec(text); return m ? [m[1], m[2]] : ['', text] }

/** Un emoji: de la casa (`:paella:`) o qualsevol del teclat, en forma de pegatina. */
export const Emoji = memo(function Emoji({ e, size = 32 }: { e: string; size?: number }) {
  const [falla, setFalla] = useState(false)
  const propi = e[0] === ':' ? PER_CODI[e.slice(1, -1)] : undefined
  if (propi) return (
    <Svg width={size} height={size} viewBox="-3 -3 70 70" accessibilityLabel={propi.nom.split(' ')[0]}>
      {/* La mateixa vora blanca que les altres */}
      {propi.d.map(([d, farcit, , gruix], i) => <Path key={`v${i}`} d={d} fill={farcit === 'none' ? 'none' : colors.white} stroke={colors.white} strokeWidth={(gruix ?? 0) + 6} strokeLinecap="round" strokeLinejoin="round" />)}
      {propi.d.map(([d, farcit, traç, gruix], i) => <Path key={i} d={d} fill={farcit} stroke={traç} strokeWidth={gruix} strokeLinecap="round" strokeLinejoin="round" />)}
    </Svg>
  )
  // Sense dibuix (o amb to de pell, que no es pot perdre): el del sistema
  if (falla || /[\u{1F3FB}-\u{1F3FF}]/u.test(e)) return <Text style={{ fontSize: size * 0.8, lineHeight: size }}>{e}</Text>
  return <Image source={{ uri: `${BASE}${codiDe(e)}.webp` }} resizeMode="contain" transition={0} onError={() => setFalla(true)} accessibilityLabel={e} style={{ width: size, height: size }} />
})

/** Dins d'una frase. A la web, una imatge de text normal: seguix la línia i es copia amb el text. */
function EnLinia({ e, mida = 24 }: { e: string; mida?: number }) {
  const [falla, setFalla] = useState(false)
  if (Platform.OS === 'web' && e[0] !== ':') return falla || /[\u{1F3FB}-\u{1F3FF}]/u.test(e) ? <>{e}</>
    : createElement('img', { src: `${BASE}${codiDe(e)}.webp`, alt: e, draggable: false, onError: () => setFalla(true), style: { width: mida, height: mida, verticalAlign: -mida / 4, margin: '0 1px' } })
  return <View style={[styles.enmig, { width: mida + 1, height: mida - 3 }]}><Emoji e={e} size={mida} /></View>
}

const separa = (text: string) => trossos(text).flatMap(x => typeof x === 'string'
  ? x.split(PARTIX).filter(Boolean).map(y => ({ e: SENCER.test(y), x: y }))
  : [{ e: true, x: `:${x.codi}:` }])

/** Text de xat amb els emojis dibuixats, i grans si van sols. */
export function TextAmbEmojis({ children, style, ...props }: Omit<TextProps, 'children'> & { children: string }) {
  const parts = useMemo(() => separa(children), [children])
  const quants = parts.filter(p => p.e).length
  if (!quants) return <Text style={style} {...props}>{children}</Text>
  if (quants <= 6 && parts.every(p => p.e || !p.x.trim())) {
    const mida = quants === 1 ? 92 : quants <= 3 ? 56 : 38
    return <View style={styles.grans}>{parts.map((p, i) => p.e ? <Emoji key={i} e={p.x} size={mida} /> : null)}</View>
  }
  return <Text style={style} {...props}>{parts.map((p, i) => p.e ? <EnLinia key={i} e={p.x} /> : p.x)}</Text>
}

/** Un títol: els emojis, dibuixats i de la mida de la lletra */
export function TextTitol({ children, style, ...props }: Omit<TextProps, 'children'> & { children?: string | null }) {
  const parts = useMemo(() => separa(children ?? ''), [children])
  const mida = Math.round((StyleSheet.flatten(style)?.fontSize ?? 16) * 1.25)
  return <Text style={style} {...props}>{parts.some(p => p.e) ? parts.map((p, i) => p.e ? <EnLinia key={i} e={p.x} mida={mida} /> : p.x) : children}</Text>
}

type Tema = { clau: string; emojis: [emoji: string, cerca: string][] }
let temes: Tema[] | undefined
const ICONA_TEMA: Record<string, string> = { cares: '😀', gent: '👋', natura: '🐶', menjar: '🍕', viatges: '✈️', jocs: '⚽', coses: '💡', simbols: '❤️', banderes: '🏁' }
const senseAccents = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const ALT = 52

interface Casella { e: string; full?: { clau: string; i: number; total: number } }

/** Emojis per temes i amb cerca. Només pinta les files que es veuen. */
export function PanellEmojis({ onTria, triat, style, nomesTeclat }: {
  onTria: (emoji: string) => void; triat?: string
  /** Sense els de la casa: fora de l'app (avisos, enllaços) es veurien com `:paella:` */
  nomesTeclat?: boolean
  style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation()
  const [tema, setTema] = useState('festa')
  const [cerca, setCerca] = useState('')
  const [tots, setTots] = useState(temes)
  const [mida, setMida] = useState({ ample: 0, alt: 220 })
  const [y, setY] = useState(0)

  useEffect(() => {
    if (temes) return
    let viu = true
    fetch(`${BASE}index.json`).then(r => r.json()).then((d: Tema[]) => { temes = d; if (viu) setTots(d) }).catch(() => {})
    return () => { viu = false }
  }, [])

  const caselles = useMemo<Casella[]>(() => {
    const deTema = (x: Tema) => x.emojis.map(([e], i) => ({ e, full: { clau: x.clau, i, total: x.emojis.length } }))
    const paraules = senseAccents(cerca).split(/\s+/).filter(Boolean)
    if (paraules.length) {
      const casa = (text: string) => { const net = ' ' + senseAccents(text); return paraules.every(p => net.includes(' ' + p)) }
      return [
        ...(nomesTeclat ? [] : EMOJIS).filter(x => casa(x.nom)).map(x => ({ e: `:${x.codi}:` })),
        ...(tots ?? []).flatMap(x => deTema(x).filter((_, i) => casa(x.emojis[i][1]))),
      ]
    }
    if (tema === 'festa') return FESTA.filter(e => !nomesTeclat || e[0] !== ':').map(e => ({ e }))
    if (tema === 'nostres') return EMOJIS.map(x => ({ e: `:${x.codi}:` }))
    const x = tots?.find(z => z.clau === tema)
    return x ? deTema(x) : []
  }, [tema, cerca, tots, nomesTeclat])

  const columnes = Math.max(6, Math.floor(mida.ample / 50))
  const files = Math.ceil(caselles.length / columnes)
  const des = Math.max(0, Math.floor(y / ALT) - 3), fins = Math.min(files, Math.ceil((y + mida.alt) / ALT) + 3)
  const pestanyes = ['festa', ...(nomesTeclat ? [] : ['nostres']), ...(tots ?? []).map(x => x.clau)]

  return (
    <View style={[styles.panell, style]}>
      <View style={styles.cerca}>
        <Icon name="magnifying-glass" size={17} color={colors.gray[500]} />
        <TextInput style={styles.cercaCamp} value={cerca} onChangeText={v => { setCerca(v); setY(0) }} placeholder={t('emoji.cerca')} placeholderTextColor={colors.gray[400]} accessibilityLabel={t('emoji.cerca')} />
        {!!cerca && <Tap onPress={() => setCerca('')} hitSlop={10} accessibilityLabel={t('common.esborra')}><Icon name="x" size={17} color={colors.gray[500]} /></Tap>}
      </View>
      {!cerca && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" style={styles.temes} contentContainerStyle={{ flexGrow: 1 }}>
          {pestanyes.map(p => (
            <Tap key={p} style={[styles.tema, tema === p && styles.temaActiu]} onPress={() => { setTema(p); setY(0) }} accessibilityRole="tab" accessibilityState={{ selected: tema === p }} accessibilityLabel={t(`emoji.${p}`)}>
              <Emoji e={p === 'festa' ? '🎉' : p === 'nostres' ? ':fallera:' : ICONA_TEMA[p]} size={24} />
            </Tap>
          ))}
        </ScrollView>
      )}
      <ScrollView key={cerca ? 'cerca' : tema} style={{ flex: 1 }} nestedScrollEnabled keyboardShouldPersistTaps="always" scrollEventThrottle={32}
        onScroll={ev => setY(ev.nativeEvent.contentOffset.y)} onLayout={ev => setMida({ ample: ev.nativeEvent.layout.width - 2 * spacing[2], alt: ev.nativeEvent.layout.height })}>
        {cerca && !caselles.length ? <Text style={styles.res}>{t('emoji.res')}</Text> : null}
        <View style={{ height: files * ALT + spacing[3] }}>
          {mida.ample > 0 && Array.from({ length: Math.max(0, fins - des) }, (_, k) => des + k).map(f => (
            <View key={f} style={[styles.fila, { top: f * ALT }]}>
              {caselles.slice(f * columnes, (f + 1) * columnes).map(c => (
                <Tap key={c.e} style={[styles.casella, { width: mida.ample / columnes }, triat === c.e && styles.triada]} onPress={() => onTria(c.e)} accessibilityLabel={c.e[0] === ':' ? PER_CODI[c.e.slice(1, -1)].nom.split(' ')[0] : c.e}>
                  {c.full ? <DelFull {...c.full} /> : <Emoji e={c.e} size={40} />}
                </Tap>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  )
}

/** Retall d'un full amb tots els emojis del tema: una descàrrega en lloc de centenars. */
function DelFull({ clau, i, total }: { clau: string; i: number; total: number }) {
  const m = 40
  return (
    <View style={{ width: m, height: m, overflow: 'hidden' }} pointerEvents="none">
      <Image source={{ uri: `${BASE}full-${clau}.webp` }} transition={0} style={{ position: 'absolute', width: m * FULL_COLUMNES, height: m * Math.ceil(total / FULL_COLUMNES), left: -(i % FULL_COLUMNES) * m, top: -Math.floor(i / FULL_COLUMNES) * m }} />
    </View>
  )
}

const styles = StyleSheet.create({
  grans:     { flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignItems: 'center' },
  enmig:     { alignItems: 'center', justifyContent: 'center', transform: [{ translateY: 4 }] },
  panell:    { height: 320, backgroundColor: colors.gray[50], borderTopWidth: 1, borderTopColor: colors.gray[200] },
  cerca:     { flexDirection: 'row', alignItems: 'center', gap: spacing[2], height: 38, margin: spacing[2], marginBottom: 0, paddingHorizontal: spacing[3], borderRadius: radius.sm, backgroundColor: colors.white },
  cercaCamp: { flex: 1, fontSize: 16, height: 38, color: colors.gray[900] },
  temes:     { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: colors.gray[200] },
  tema:      { flexGrow: 1, minWidth: 42, height: 44, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  temaActiu: { borderBottomColor: colors.gold[500] },
  fila:      { position: 'absolute', left: spacing[2], right: spacing[2], height: ALT, flexDirection: 'row' },
  casella:   { height: ALT, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  triada:    { backgroundColor: colors.primary[100] },
  res:       { textAlign: 'center', color: colors.gray[500], padding: spacing[5] },
})
