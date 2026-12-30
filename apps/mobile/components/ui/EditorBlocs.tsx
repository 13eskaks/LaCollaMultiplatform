import { useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, View, type GestureResponderHandlers } from 'react-native'
import { useTranslation } from 'react-i18next'
import { POT_RETALLAR, retallaFoto, triaFoto, triaFotos, type Foto } from '@/lib/fotos'
import { avançaImatge } from '@/lib/upload'
import { colors, fonts, radius, shadows, spacing, typography, OXIDS } from '@/theme'
import { AreaText } from './AreaText'
import { IconButton } from './Button'
import { Emoji, esEmojiSistema, PanellEmojis } from './Emoji'
import { Full } from './Full'
import { Icon, type IconName } from './Icon'
import { Image } from './Image'
import { ListItem } from './ListItem'
import { Reordenable, type Desplaçament } from './Reordenable'
import { formaFoto, applyListFormatting, KPI_DEFS, makeTextBlock, uidBloc, Xifres, xifresDe, type CollaData, type KpiType, type RichBlock } from './RichBody'
import { Tap } from './Tap'
import { Text, TextInput } from './Text'

export type TipusBloc = 'text' | 'heading' | 'image' | 'galeria' | 'callout' | 'cita' | 'xifres' | 'boto' | 'divider'
const ICONA: Record<TipusBloc, IconName> = {
  text: 'text-aa', heading: 'text-h', image: 'image', galeria: 'squares-four', callout: 'lightbulb',
  cita: 'quotes', xifres: 'hash', boto: 'link', divider: 'minus',
}
export const TOTS_BLOCS = Object.keys(ICONA) as TipusBloc[]

function nouBloc(type: TipusBloc): RichBlock {
  const id = uidBloc()
  switch (type) {
    case 'callout': return { type, id, content: '', icon: '💡' }
    case 'cita': return { type, id, content: '', autor: '' }
    case 'boto': return { type, id, text: '', url: '' }
    case 'xifres': return { type, id, auto: ['members', 'years'], propies: [] }
    case 'galeria': return { type, id, fotos: [] }
    case 'divider': case 'image': return { type, id }
    default: return { type, id, content: '' }
  }
}

interface Props {
  blocks: RichBlock[]
  onChange: (blocks: RichBlock[]) => void
  tipus?: TipusBloc[]
  placeholder?: string
  minHeight?: number
  color?: string
  colla?: CollaData
  scroll?: Desplaçament
  /** Per a col·locar la barra d'eines fixa en un altre lloc */
  embolcall?: (cos: React.ReactNode, barra: React.ReactNode) => React.ReactNode
}

/**
 * Editor de contingut: es veu igual que quedarà. Cada bloc es mou agafant-lo dels
 * punts; tocant-los ix el menú per a pujar-lo, baixar-lo o llevar-lo.
 */
export function EditorBlocs({ blocks, onChange, tipus = ['text', 'heading', 'image', 'galeria', 'callout'], placeholder, minHeight, color = colors.primary[600], colla, scroll, embolcall }: Props) {
  const { t } = useTranslation()
  const [menu, setMenu] = useState<string | null>(null)
  const [emoji, setEmoji] = useState<string | null>(null)
  const [nou, setNou] = useState<string | null>(null)
  const ultim = useRef<string | null>(null)
  // Les fotos arriben més tard: s'han de posar sobre el que hi haja aleshores
  const ara = useRef(blocks)
  ara.current = blocks
  const visibles: RichBlock[] = blocks.filter(b => b.type !== 'estil')
  const canvia = (bs: RichBlock[]) => { const estil = ara.current.filter(b => b.type === 'estil'); onChange([...estil, ...(bs.length ? bs : [makeTextBlock()])]) }
  const llista = (): RichBlock[] => ara.current.filter(b => b.type !== 'estil')
  const posa = (id: string, part: object) => onChange(ara.current.map(b => (b.id === id ? { ...b, ...part } as RichBlock : b)))
  const lleva = (id: string) => canvia(llista().filter(b => b.id !== id))
  const mou = (id: string, a: (i: number, n: number) => number) => {
    const bs = llista(), i = bs.findIndex(b => b.id === id), [x] = bs.splice(i, 1)
    bs.splice(Math.max(0, Math.min(bs.length, a(i, bs.length))), 0, x)
    canvia(bs)
  }

  async function afig(tp: TipusBloc) {
    let b = nouBloc(tp)
    if (tp === 'image') { const f = await triaFoto(); if (!f) return; avançaImatge('imatges', `editor/${b.id}/foto`, f.uri); b = { ...b, uri: f.uri, orig: f.orig, prop: f.prop } as RichBlock }
    if (tp === 'galeria') { const fs = await triaFotos(); if (!fs.length) return; fs.forEach(f => avançaImatge('imatges', `editor/${b.id}/foto`, f.uri)); b = { ...b, fotos: fs } as RichBlock }
    const bs = llista()
    // Un text buit no fa falta si el que es posa ocupa el seu lloc
    const i = ultim.current ? bs.findIndex(x => x.id === ultim.current) : -1
    const on = i < 0 ? bs.length - 1 : i
    const buit = bs[on]?.type === 'text' && !(bs[on] as { content: string }).content.trim()
    bs.splice(buit ? on : on + 1, buit ? 1 : 0, b)
    ultim.current = b.id
    setNou(b.id)
    canvia(bs)
  }

  async function mesFotos(id: string) {
    const fs = await triaFotos()
    fs.forEach(f => avançaImatge('imatges', `editor/${id}/foto`, f.uri))
    const g = ara.current.find(b => b.id === id)
    if (g?.type === 'galeria') posa(id, { fotos: [...g.fotos, ...fs] })
  }

  const sol = visibles.length === 1 && visibles[0].type === 'text'
  const cos = (
    <View style={[styles.cos, minHeight ? { minHeight } : null, embolcall && styles.cosFora]}>
        <Reordenable items={visibles} clau={b => b.id} onReordena={canvia} onToca={b => setMenu(b.id)} gap={spacing[3]} scroll={scroll}
          renderItem={(b, i, nansa, movent) => (
            <View style={[styles.bloc, movent && styles.movent]}>
              <View style={{ flex: 1 }}>
                <Bloc b={b} color={color} colla={colla} nou={nou === b.id} placeholder={i === 0 ? placeholder : undefined}
                  onFocus={() => { ultim.current = b.id }} posa={p => posa(b.id, p)} onEmoji={() => setEmoji(b.id)} onMesFotos={() => mesFotos(b.id)} />
              </View>
              {!sol && <Nansa nansa={nansa} label={t('bloc.mou', { que: t(`bloc.${b.type}`) })} />}
            </View>
          )} />
      </View>
  )
  const barra = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" style={[styles.barra, embolcall && styles.barraFora]} contentContainerStyle={styles.eines}>
        {tipus.map(tp => (
          <Tap key={tp} style={styles.eina} onPress={() => afig(tp)} accessibilityLabel={t('bloc.afig', { que: t(`bloc.${tp}`) })}>
            <Icon name={ICONA[tp]} size={20} color={color} />
            <Text style={[styles.einaText, { color }]}>{t(`bloc.${tp}`)}</Text>
          </Tap>
        ))}
      </ScrollView>
  )
  return (
    <View style={embolcall ? { flex: 1 } : styles.editor}>
      {embolcall ? embolcall(cos, barra) : <>{cos}{barra}</>}

      <Full visible={!!menu} onClose={() => setMenu(null)} title={menu ? t(`bloc.${blocks.find(b => b.id === menu)?.type ?? 'text'}`) : ''}>
        <View style={{ marginHorizontal: -spacing[4], gap: spacing[1] }}>
          <ListItem icon="arrow-up" title={t('bloc.puja')} chevron={false} onPress={() => { mou(menu!, i => i - 1); setMenu(null) }} />
          <ListItem icon="arrow-down" title={t('bloc.baixa')} chevron={false} onPress={() => { mou(menu!, i => i + 1); setMenu(null) }} />
          <ListItem icon="copy" title={t('bloc.duplica')} chevron={false} onPress={() => {
            const bs = llista(), i = bs.findIndex(b => b.id === menu); bs.splice(i + 1, 0, { ...bs[i], id: uidBloc() }); canvia(bs); setMenu(null)
          }} />
          <ListItem icon="trash" danger title={t('common.delete')} chevron={false} onPress={() => { lleva(menu!); setMenu(null) }} />
        </View>
      </Full>
      <Full visible={!!emoji} onClose={() => setEmoji(null)} title={t('bloc.emoji')}>
        <PanellEmojis style={styles.emojis} onTria={e => { posa(emoji!, { icon: e }); setEmoji(null) }} />
      </Full>
    </View>
  )
}

function Nansa({ nansa, label }: { nansa: GestureResponderHandlers & { style: object }; label: string }) {
  const { style, ...gestos } = nansa
  return (
    <View {...gestos} style={[styles.nansa, style]} accessible accessibilityRole="button" accessibilityLabel={label}>
      <Icon name="dots-six-vertical" size={24} color={colors.gray[400]} />
    </View>
  )
}

function Bloc({ b, color, colla, nou, placeholder, onFocus, posa, onEmoji, onMesFotos }: {
  b: RichBlock; color: string; colla?: CollaData; nou: boolean; placeholder?: string
  onFocus: () => void; posa: (part: object) => void; onEmoji: () => void; onMesFotos: () => void
}) {
  const { t } = useTranslation()
  const camp = useRef<TextInput>(null)
  useEffect(() => { if (nou) camp.current?.focus() }, [])
  // Una foto nova o retallada comença a pujar ja
  const ambFoto = async (f: Promise<Foto | null>, fet: (f: Foto) => void) => { const x = await f; if (x) { if (!/^http/.test(x.uri)) avançaImatge('imatges', `editor/${b.id}/foto`, x.uri); fet(x) } }
  const comu = { placeholderTextColor: colors.gray[400], onFocus }
  switch (b.type) {
    case 'text': return <AreaText ref={camp} {...comu} style={styles.text} value={b.content} placeholder={placeholder ?? t('bloc.text.ph')} accessibilityLabel={t('bloc.text')} onChangeText={v => posa({ content: applyListFormatting(v, b.content) })} />
    case 'heading': return <AreaText ref={camp} {...comu} style={styles.titol} value={b.content} placeholder={t('bloc.heading')} accessibilityLabel={t('bloc.heading')} onChangeText={v => posa({ content: v.replace(/\n/g, ' ') })} />
    case 'image': return (
      <View style={{ gap: spacing[2] }}>
        <View>
          <Image source={{ uri: b.uri ?? b.url }} style={[styles.foto, formaFoto(b.prop)]} />
          <View style={styles.sobre}>
            {POT_RETALLAR && <IconButton icon="crop" size={20} label={t('retall.boto')} fons={colors.white} color={color} onPress={() => ambFoto(retallaFoto(b.orig ?? b.uri ?? b.url!), f => { if (f.uri !== b.url) posa({ uri: f.uri, url: undefined, orig: f.orig, prop: f.prop }); else posa({ prop: f.prop }) })} />}
            <IconButton icon="arrows-clockwise" size={20} label={t('bloc.canviaFoto')} fons={colors.white} color={color} onPress={() => ambFoto(triaFoto(), f => posa({ uri: f.uri, url: undefined, orig: f.orig, prop: f.prop }))} />
          </View>
        </View>
        <AreaText {...comu} style={styles.peu} value={b.peu ?? ''} placeholder={t('bloc.peu')} accessibilityLabel={t('bloc.peu')} onChangeText={peu => posa({ peu })} />
      </View>
    )
    case 'galeria': return (
      <View style={styles.galeria}>
        {b.fotos.map((f, i) => (
          <View key={f.uri ?? f.url} style={styles.mini}>
            <Tap style={StyleSheet.absoluteFill} disabled={!POT_RETALLAR} accessibilityLabel={`${t('retall.boto')} ${i + 1}`}
              onPress={() => ambFoto(retallaFoto(f.orig ?? f.uri ?? f.url!), x => { if (x.uri !== f.url) posa({ fotos: b.fotos.map((y, k) => (k === i ? { uri: x.uri, orig: x.orig } : y)) }) })}>
              <Image source={{ uri: f.uri ?? f.url }} style={StyleSheet.absoluteFill} />
              {POT_RETALLAR && <View style={styles.tisores}><Icon name="crop" size={14} color={colors.white} /></View>}
            </Tap>
            <Tap style={styles.creu} hitSlop={8} onPress={() => posa({ fotos: b.fotos.filter((_, k) => k !== i) })} accessibilityLabel={t('bloc.llevaFoto', { n: i + 1 })}><Icon name="x" size={14} color={colors.white} /></Tap>
          </View>
        ))}
        <Tap style={[styles.mini, styles.mes]} onPress={onMesFotos} accessibilityLabel={t('bloc.mesFotos')}><Icon name="plus" size={26} color={color} /></Tap>
      </View>
    )
    case 'callout': {
      const c = b.color ?? color
      return (
        <View style={{ gap: spacing[2] }}>
          <View style={[styles.avis, { backgroundColor: c + '16' }]}>
            <Tap onPress={onEmoji} accessibilityLabel={t('bloc.emoji')}><Emoji e={b.icon && (b.icon[0] === ':' || esEmojiSistema(b.icon)) ? b.icon : '💡'} size={34} /></Tap>
            <View style={{ flex: 1 }}><AreaText ref={camp} {...comu} style={styles.text} value={b.content} placeholder={t('bloc.callout.ph')} accessibilityLabel={t('bloc.callout')} onChangeText={content => posa({ content })} /></View>
          </View>
          <Paleta valor={c} onTria={x => posa({ color: x })} mida={26} />
        </View>
      )
    }
    case 'cita': return (
      <View style={styles.cita}>
        <Icon name="quotes" size={30} color={color} style={{ alignSelf: 'center' }} />
        <AreaText ref={camp} {...comu} style={[styles.citaText, { color }]} value={b.content} placeholder={t('bloc.cita.ph')} accessibilityLabel={t('bloc.cita')} onChangeText={content => posa({ content })} />
        <AreaText {...comu} style={styles.peu} value={b.autor ?? ''} placeholder={t('bloc.cita.autor')} accessibilityLabel={t('bloc.cita.autor')} onChangeText={autor => posa({ autor })} />
      </View>
    )
    case 'boto': return (
      <View style={{ gap: spacing[2] }}>
        <View style={[styles.boto, { backgroundColor: color }]}>
          <TextInput ref={camp} {...comu} placeholderTextColor="rgba(255,255,255,0.7)" style={styles.botoText} value={b.text} placeholder={t('bloc.boto.ph')} accessibilityLabel={t('bloc.boto')} onChangeText={text => posa({ text })} />
        </View>
        <View style={styles.enllaç}>
          <Icon name="link" size={18} color={colors.gray[500]} />
          <TextInput {...comu} style={styles.enllaçText} value={b.url} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="instagram.com/lacolla" accessibilityLabel={t('bloc.boto.url')} onChangeText={url => posa({ url })} />
        </View>
      </View>
    )
    case 'xifres': return (
      <View style={{ gap: spacing[3] }}>
        <Xifres xifres={xifresDe({ auto: b.auto, propies: b.propies.filter(x => x.num || x.label) }, colla)} color={color} />
        <View style={styles.tries}>
          {(Object.keys(KPI_DEFS) as KpiType[]).filter(k => !colla || KPI_DEFS[k].getValue(colla) !== null).map(k => {
            const si = b.auto.includes(k)
            return (
              <Tap key={k} style={[styles.tria, si && { backgroundColor: color, borderColor: color }]} accessibilityRole="checkbox" accessibilityState={{ checked: si }}
                onPress={() => posa({ auto: si ? b.auto.filter(x => x !== k) : [...b.auto, k] })}>
                <Icon name={KPI_DEFS[k].icon} size={16} color={si ? colors.white : colors.gray[600]} />
                <Text style={[styles.triaText, si && { color: colors.white }]}>{t(`xifra.${k}`)}</Text>
              </Tap>
            )
          })}
        </View>
        {b.propies.map((x, i) => (
          <View key={i} style={styles.propia}>
            <TextInput {...comu} style={[styles.campXifra, { width: 84 }]} value={x.num} maxLength={8} placeholder="12" accessibilityLabel={t('xifra.numero')} onChangeText={num => posa({ propies: b.propies.map((y, k) => (k === i ? { ...y, num } : y)) })} />
            <TextInput {...comu} style={[styles.campXifra, { flex: 1 }]} value={x.label} maxLength={40} placeholder={t('xifra.que.ph')} accessibilityLabel={t('xifra.que')} onChangeText={label => posa({ propies: b.propies.map((y, k) => (k === i ? { ...y, label } : y)) })} />
            <IconButton icon="x" size={18} label={t('common.delete')} onPress={() => posa({ propies: b.propies.filter((_, k) => k !== i) })} />
          </View>
        ))}
        <Tap style={styles.afigXifra} onPress={() => posa({ propies: [...b.propies, { num: '', label: '' }] })}>
          <Icon name="plus" size={18} color={color} /><Text style={[styles.triaText, { color }]}>{t('xifra.afig')}</Text>
        </Tap>
      </View>
    )
    case 'divider': return (
      <View style={styles.linia}>{[0, 1, 2].map(n => <View key={n} style={[styles.rombe, { backgroundColor: color, opacity: n === 1 ? 1 : 0.35 }]} />)}</View>
    )
    default: return null
  }
}

export function Paleta({ valor, onTria, mida = 40 }: { valor: string; onTria: (c: string) => void; mida?: number }) {
  const { t } = useTranslation()
  return (
    <View style={{ flexDirection: 'row', gap: spacing[2] }}>
      {OXIDS.map((c, i) => (
        <Tap key={c} onPress={() => onTria(c)} accessibilityRole="radio" accessibilityState={{ checked: c === valor }} accessibilityLabel={t('bloc.color', { n: i + 1 })}
          style={{ flex: 1, maxWidth: mida, aspectRatio: 1, borderRadius: radius.sm, backgroundColor: c, alignItems: 'center', justifyContent: 'center', borderWidth: c === valor ? 3 : 0, borderColor: colors.gold[300] }}>
          {c === valor && <Icon name="check" size={mida * 0.42} color={colors.white} />}
        </Tap>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  editor:    { borderWidth: 1.5, borderColor: colors.gray[200], borderRadius: radius.md, backgroundColor: colors.white },
  cos:       { paddingVertical: spacing[4], paddingLeft: spacing[4], paddingRight: spacing[1] },
  cosFora:   { paddingLeft: spacing.screenH, paddingVertical: spacing[5] },
  barraFora: { borderRadius: 0, borderTopColor: colors.gray[200], backgroundColor: colors.white },
  bloc:      { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: colors.white, borderRadius: radius.md, minHeight: 40 },
  movent:    { ...shadows.lg, opacity: 0.96 },
  nansa:     { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  barra:     { flexGrow: 0, borderTopWidth: 1, borderTopColor: colors.gray[100], borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md },
  eines:     { paddingHorizontal: spacing[2], flexGrow: 1 },
  eina:      { minWidth: 72, height: 62, paddingHorizontal: spacing[2], alignItems: 'center', justifyContent: 'center', gap: 4 },
  einaText:  { ...typography.caption, fontWeight: '600' },
  text:      { fontSize: 16, lineHeight: 25, color: colors.gray[800], paddingVertical: 8, paddingRight: spacing[2] },
  titol:     { fontFamily: fonts.titol, fontSize: 25, color: colors.gray[900], paddingVertical: 4, paddingRight: spacing[2] },
  foto:      { width: '100%', borderRadius: radius.lg, backgroundColor: colors.gray[100] },
  tisores:   { position: 'absolute', bottom: 6, left: 6, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.overlay },
  sobre:     { flexDirection: 'row', gap: spacing[2], position: 'absolute', right: spacing[2], bottom: spacing[2] },
  peu:       { fontSize: 14, color: colors.gray[600], textAlign: 'center', paddingVertical: 6 },
  galeria:   { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  mini:      { flexBasis: '22%', flexGrow: 1, maxWidth: '24%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.gray[100] },
  mes:       { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.gray[50], borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.gray[300] },
  creu:      { position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.overlay },
  avis:      { flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: spacing[4], borderRadius: radius.lg },
  cita:      { alignItems: 'stretch', gap: spacing[1] },
  citaText:  { fontFamily: fonts.titol, fontSize: 22, textAlign: 'center' },
  boto:      { borderRadius: radius.md, minHeight: 54, justifyContent: 'center' },
  botoText:  { fontSize: 17, fontWeight: '600', color: colors.white, textAlign: 'center', minHeight: 54, paddingHorizontal: spacing[4] },
  enllaç:    { flexDirection: 'row', alignItems: 'center', gap: spacing[2], paddingHorizontal: spacing[2] },
  enllaçText:{ flex: 1, fontSize: 16, color: colors.gray[800], minHeight: 44 },
  tries:     { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  tria:      { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: spacing[3], borderRadius: radius.full, borderWidth: 1.5, borderColor: colors.gray[200] },
  triaText:  { ...typography.label, color: colors.gray[700] },
  propia:    { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  campXifra: { minHeight: 46, borderRadius: radius.sm, backgroundColor: colors.gray[50], paddingHorizontal: spacing[3], fontSize: 16, color: colors.gray[900] },
  afigXifra: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 },
  linia:     { flexDirection: 'row', justifyContent: 'center', gap: spacing[3], paddingVertical: spacing[4] },
  rombe:     { width: 9, height: 9, borderRadius: 1, transform: [{ rotate: '45deg' }] },
  emojis:    { height: 380, borderTopWidth: 0, borderRadius: radius.md, overflow: 'hidden' },
})
