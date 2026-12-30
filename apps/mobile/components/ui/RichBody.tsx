import { useState } from 'react'
import { Linking, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { pujaAvançada } from '@/lib/upload'
import i18n from '@/lib/i18n'
import { colors, fonts, typography, spacing, radius } from '@/theme'
import { Text } from '@/components/ui/Text'
import { Tap } from '@/components/ui/Tap'
import { Image } from '@/components/ui/Image'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Emoji, esEmojiSistema, TextAmbEmojis } from '@/components/ui/Emoji'
import { Enrajolat } from '@/components/ui/Rajola'
import { VisorFotos } from '@/components/ui/VisorFotos'

// ── tipus ──────────────────────────────────────────────────────────────────

export type KpiType = 'members' | 'years' | 'events_year' | 'events_total'
export interface Xifra { num: string; label: string }

export type SavedBlock =
  | { type: 'text';      content: string }
  | { type: 'image';     url: string; peu?: string; prop?: number }
  | { type: 'heading';   content: string }
  | { type: 'divider' }
  | { type: 'callout';   content: string; icon?: string; color?: string }
  | { type: 'galeria';   urls: string[] }
  | { type: 'cita';      content: string; autor?: string }
  | { type: 'boto';      text: string; url: string }
  | { type: 'xifres';    auto: KpiType[]; propies: Xifra[] }
  /** Color de la pàgina de la colla. No es pinta. */
  | { type: 'estil';     color: string }
  // Pàgines fetes amb l'editor antic
  | { type: 'stats' }
  | { type: 'stat_item'; num: string; label: string; icon?: string }
  | { type: 'kpi';       kpiType: KpiType }

type AmbId<T> = T extends unknown ? T & { id: string } : never
export type FotoBloc = { uri?: string; url?: string; orig?: string }
/** Forma amb què es veu una foto solta: la que s'ha triat en retallar-la, sense extrems */
export const formaFoto = (prop?: number) => ({ aspectRatio: Math.min(2.4, Math.max(0.66, prop || 4 / 3)) })
export type RichBlock =
  | AmbId<Exclude<SavedBlock, { type: 'image' } | { type: 'galeria' }>>
  | ({ type: 'image'; id: string; peu?: string; prop?: number } & FotoBloc)
  | { type: 'galeria'; id: string; fotos: FotoBloc[] }

export type CollaData = {
  nom?: string; localitat?: string; any_fundacio?: number; membresCount?: number
  eventsYear?: number; eventsTotal?: number
}

export const KPI_DEFS: Record<KpiType, { icon: IconName; getValue: (c: CollaData) => number | null }> = {
  members:      { icon: 'users-three',   getValue: c => c.membresCount ?? null },
  years:        { icon: 'bank',          getValue: c => (c.any_fundacio ? new Date().getFullYear() - c.any_fundacio : null) },
  events_year:  { icon: 'calendar-dots', getValue: c => c.eventsYear ?? null },
  events_total: { icon: 'trophy',        getValue: c => c.eventsTotal ?? null },
}

// ── ajudes ─────────────────────────────────────────────────────────────────

let _seq = Date.now()
export const uidBloc = () => String(_seq++)

export function makeTextBlock(content = ''): RichBlock {
  return { type: 'text', id: uidBloc(), content }
}

/** Per a editar. Les xifres soltes de l'editor antic s'ajunten en un sol bloc. */
export function blocksFromSaved(saved: SavedBlock[]): RichBlock[] {
  if (!Array.isArray(saved)) return []
  const out: RichBlock[] = []
  for (const b of ajuntaXifres(saved)) {
    if (b.type === 'galeria') out.push({ type: 'galeria', id: uidBloc(), fotos: b.urls.map(url => ({ url })) })
    else out.push({ ...b, id: uidBloc() } as RichBlock)
  }
  return out
}

function ajuntaXifres(blocks: SavedBlock[]): SavedBlock[] {
  const out: SavedBlock[] = []
  for (const b of blocks) {
    if (b.type !== 'stats' && b.type !== 'kpi' && b.type !== 'stat_item') { out.push(b); continue }
    let x = out[out.length - 1]
    if (x?.type !== 'xifres') out.push(x = { type: 'xifres', auto: [], propies: [] })
    if (b.type === 'stat_item') { if (b.num || b.label) x.propies.push({ num: b.num, label: b.label }) }
    else for (const k of (b.type === 'stats' ? ['members', 'years'] : [b.kpiType]) as KpiType[]) if (!x.auto.includes(k)) x.auto.push(k)
  }
  return out
}

export const adreçaWeb = (u: string) => (/^(https?:|mailto:|tel:)/i.test(u.trim()) ? u.trim() : `https://${u.trim()}`)

/** Puja les fotos que falten i deixa només els blocs amb contingut. */
export async function uploadBlocks(blocks: RichBlock[], entityType: string, entityId: string): Promise<SavedBlock[]> {
  const puja = async (f: FotoBloc) => f.url ?? (f.uri ? pujaAvançada('imatges', `${entityType}/${entityId}/foto`, f.uri) : null)
  const fets = await Promise.all(blocks.map(async (b): Promise<SavedBlock | null> => {
    switch (b.type) {
      case 'text': case 'heading': return b.content.trim() ? { type: b.type, content: b.content.trim() } : null
      case 'callout': return b.content.trim() ? { type: 'callout', content: b.content.trim(), icon: b.icon, color: b.color } : null
      case 'cita': return b.content.trim() ? { type: 'cita', content: b.content.trim(), autor: b.autor?.trim() || undefined } : null
      case 'boto': return b.text.trim() && b.url.trim() ? { type: 'boto', text: b.text.trim(), url: adreçaWeb(b.url) } : null
      case 'image': { const url = await puja(b); return url ? { type: 'image', url, ...(b.prop ? { prop: Math.round(b.prop * 1000) / 1000 } : {}), ...(b.peu?.trim() ? { peu: b.peu.trim() } : {}) } : null }
      case 'galeria': { const urls = (await Promise.all(b.fotos.map(puja))).filter((u): u is string => !!u); return urls.length ? { type: 'galeria', urls } : null }
      case 'xifres': { const propies = b.propies.filter(x => x.num.trim() && x.label.trim()); return b.auto.length || propies.length ? { type: 'xifres', auto: b.auto, propies } : null }
      default: { const { id, ...resta } = b; return resta as SavedBlock }
    }
  }))
  return fets.filter((b): b is SavedBlock => !!b)
}

export function applyListFormatting(newText: string, oldText: string): string {
  // Replace "- " or "* " at start of a line with "• "
  let text = newText.replace(/(^|\n)([-*]) /g, '$1• ')

  // Auto-continue list when a new line was added
  const added = (text.match(/\n/g) ?? []).length - (oldText.match(/\n/g) ?? []).length
  if (added <= 0 || !text.endsWith('\n')) return text

  const lines = text.split('\n')
  const prev = lines[lines.length - 2] ?? ''

  // Empty bullet → stop list
  if (prev === '•' || prev === '• ') {
    lines[lines.length - 2] = ''
    return lines.slice(0, -1).join('\n')
  }
  // Continue bullet
  if (prev.startsWith('• ')) return text + '• '
  // Continue numbered list (only if the line has actual content)
  const num = prev.match(/^(\d+)\. .+/)
  if (num) return text + `${Number(num[1]) + 1}. `

  return text
}


// ── vista ───────────────────────────────────────────────────────────────────

function renderTextContent(content: string, textStyle: object | undefined, color: string) {
  return content.split('\n').map((line, i) => {
    const punt = line.match(/^[•\-*]\s+(.+)/), num = line.match(/^(\d+)\.\s+(.+)/)
    if (punt || num) return (
      <View key={i} style={vw.listRow}>
        {punt ? <View style={[vw.punt, { backgroundColor: color }]} /> : <Text style={[vw.text, textStyle, vw.num, { color }]}>{num![1]}.</Text>}
        <TextAmbEmojis selectable style={[vw.text, textStyle, { flex: 1 }]}>{(punt?.[1] ?? num?.[2])!}</TextAmbEmojis>
      </View>
    )
    return line.trim() ? <TextAmbEmojis key={i} selectable style={[vw.text, textStyle]}>{line}</TextAmbEmojis> : <View key={i} style={{ height: 10 }} />
  })
}

export function xifresDe(b: { auto: KpiType[]; propies: Xifra[] }, colla?: CollaData) {
  return [
    ...b.auto.map(k => ({ num: colla ? KPI_DEFS[k]?.getValue(colla) : null, label: i18n.t(`xifra.${k}`) })).filter(x => x.num !== null),
    ...b.propies,
  ] as { num: string | number; label: string }[]
}

/** Cada xifra, una rajola. */
export function Xifres({ xifres, color }: { xifres: { num: string | number; label: string }[]; color: string }) {
  if (!xifres.length) return null
  return (
    <View style={vw.xifres}>
      {xifres.map((x, i) => {
        const plena = i % 4 === 0 || i % 4 === 3
        return (
          <View key={i} style={[vw.xifra, plena ? { backgroundColor: color } : { backgroundColor: color + '14' }, xifres.length % 2 === 1 && i === xifres.length - 1 && { flexBasis: '100%' }]}>
            {plena && <View style={vw.xifraDibuix}><Enrajolat llavor={x.label} mida={44} /></View>}
            <Text style={[vw.xifraNum, { color: plena ? colors.white : color }]} numberOfLines={1} adjustsFontSizeToFit>{x.num}</Text>
            <Text style={[vw.xifraText, { color: plena ? colors.white : colors.gray[700] }]}>{x.label}</Text>
          </View>
        )
      })}
    </View>
  )
}

export function Mosaic({ urls, onObri }: { urls: string[]; onObri?: (i: number) => void }) {
  const una = (i: number, style: object) => (
    <Tap key={i} style={[vw.peça, style]} disabled={!onObri} onPress={() => onObri?.(i)} accessibilityLabel={`${i18n.t('xats.foto')} ${i + 1}`}>
      <Image source={{ uri: urls[i] }} style={StyleSheet.absoluteFill} />
      {i === 4 && urls.length > 5 && <View style={vw.mes}><Text style={vw.mesText}>+{urls.length - 5}</Text></View>}
    </Tap>
  )
  const n = Math.min(5, urls.length)
  if (n === 1) return una(0, { aspectRatio: 4 / 3 })
  if (n === 2 || n === 4) return (
    <View style={vw.graella}>{Array.from({ length: n }, (_, i) => una(i, { flexBasis: '45%', flexGrow: 1, aspectRatio: 1 }))}</View>
  )
  return (
    <View style={{ gap: 6 }}>
      {una(0, { aspectRatio: 16 / 10 })}
      <View style={vw.graella}>{Array.from({ length: n - 1 }, (_, i) => una(i + 1, { flexBasis: '45%', flexGrow: 1, aspectRatio: 1 }))}</View>
    </View>
  )
}

export function RichBodyView({ blocks, textStyle, colla, color = colors.primary[600] }: {
  blocks: SavedBlock[] | null | undefined
  textStyle?: object
  colla?: CollaData
  color?: string
}) {
  const { t } = useTranslation()
  const [visor, setVisor] = useState<number | null>(null)
  if (!Array.isArray(blocks) || blocks.length === 0) return null
  const fotos = blocks.flatMap(b => (b.type === 'image' ? [{ uri: b.url, peu: b.peu }] : b.type === 'galeria' ? b.urls.map(uri => ({ uri, peu: undefined })) : []))
  const obri = (url: string) => setVisor(fotos.findIndex(f => f.uri === url))
  return (
    <View style={vw.wrap}>
      {ajuntaXifres(blocks).map((b, i) => {
        switch (b.type) {
          case 'text': return <View key={i} style={vw.textBlock}>{renderTextContent(b.content, textStyle, color)}</View>
          case 'image': return (
            <View key={i} style={{ gap: spacing[2] }}>
              <Tap onPress={() => obri(b.url)} activeOpacity={0.95} accessibilityLabel={b.peu ?? t('xats.foto')}><Image source={{ uri: b.url }} style={[vw.img, formaFoto(b.prop)]} /></Tap>
              {b.peu ? <Text style={vw.peu}>{b.peu}</Text> : null}
            </View>
          )
          case 'galeria': return <Mosaic key={i} urls={b.urls} onObri={n => obri(b.urls[n])} />
          case 'heading': return <Text key={i} style={[vw.heading, i > 0 && { marginTop: spacing[3] }]} accessibilityRole="header">{b.content}</Text>
          case 'divider': return <View key={i} style={vw.divider}>{[0, 1, 2].map(n => <View key={n} style={[vw.rombe, { backgroundColor: color, opacity: n === 1 ? 1 : 0.35 }]} />)}</View>
          case 'xifres': return <Xifres key={i} xifres={xifresDe(b, colla)} color={color} />
          case 'cita': return (
            <View key={i} style={vw.cita}>
              <Icon name="quotes" size={34} color={color} />
              <Text style={[vw.citaText, { color }]}>{b.content}</Text>
              {b.autor ? <Text style={vw.peu}>{b.autor}</Text> : null}
            </View>
          )
          case 'boto': return (
            <Tap key={i} style={[vw.boto, { backgroundColor: color }]} onPress={() => { Linking.openURL(adreçaWeb(b.url)).catch(() => {}) }} accessibilityRole="link">
              <Text style={vw.botoText}>{b.text}</Text>
              <Icon name="arrow-square-out" size={20} color={colors.white} />
            </Tap>
          )
          case 'callout': {
            const c = b.color ?? color
            return (
              <View key={i} style={[vw.callout, { backgroundColor: c + '16' }]}>
                {b.icon ? <Emoji e={esEmojiSistema(b.icon) || b.icon[0] === ':' ? b.icon : '💡'} size={34} /> : null}
                <TextAmbEmojis selectable style={vw.calloutTextEl}>{b.content}</TextAmbEmojis>
              </View>
            )
          }
          default: return null
        }
      })}
      <VisorFotos fotos={fotos} inici={visor} onClose={() => setVisor(null)} />
    </View>
  )
}

const vw = StyleSheet.create({
  wrap:          { gap: spacing[5] },
  textBlock:     { gap: 4 },
  text:          { ...typography.bodyLg, color: colors.gray[700], lineHeight: 25 },
  listRow:       { flexDirection: 'row', gap: spacing[3], alignItems: 'flex-start', paddingVertical: 2 },
  punt:          { width: 7, height: 7, borderRadius: 1, transform: [{ rotate: '45deg' }], marginTop: 9, marginLeft: 3 },
  num:           { minWidth: 20, fontWeight: '700' },
  img:           { width: '100%', borderRadius: radius.lg, backgroundColor: colors.gray[100] },
  peu:           { ...typography.bodySm, color: colors.gray[500], textAlign: 'center' },
  heading:       { ...typography.h1, color: colors.gray[900] },
  divider:       { flexDirection: 'row', justifyContent: 'center', gap: spacing[3], paddingVertical: spacing[2] },
  rombe:         { width: 9, height: 9, borderRadius: 1, transform: [{ rotate: '45deg' }] },
  xifres:        { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  xifra:         { flexBasis: '45%', flexGrow: 1, minHeight: 112, borderRadius: radius.md, padding: spacing[4], justifyContent: 'flex-end', overflow: 'hidden' },
  xifraDibuix:   { ...StyleSheet.absoluteFillObject, opacity: 0.1 },
  xifraNum:      { fontFamily: fonts.titol, fontSize: 42, lineHeight: 48 },
  xifraText:     { ...typography.label },
  graella:       { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  peça:          { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.gray[100] },
  mes:           { ...StyleSheet.absoluteFillObject, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center' },
  mesText:       { fontFamily: fonts.titol, fontSize: 30, lineHeight: 38, color: colors.white },
  cita:          { alignItems: 'center', gap: spacing[2], paddingVertical: spacing[3], paddingHorizontal: spacing[2] },
  citaText:      { fontFamily: fonts.titol, fontSize: 24, lineHeight: 32, textAlign: 'center' },
  boto:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing[2], minHeight: 54, borderRadius: radius.md, paddingHorizontal: spacing[5] },
  botoText:      { fontSize: 17, lineHeight: 23, fontWeight: '600', color: colors.white },
  callout:       { flexDirection: 'row', alignItems: 'center', gap: spacing[4], padding: spacing[5], borderRadius: radius.lg },
  calloutTextEl: { flex: 1, ...typography.bodyLg, color: colors.gray[800] },
})
