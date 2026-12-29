import { memo, useState } from 'react'
import { ScrollView, StyleSheet, View, type TextProps } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useTranslation } from 'react-i18next'
import { colors, radius, spacing } from '@/theme'
import { DEL_SISTEMA, EMOJIS, PER_CODI, trossos } from './emojis.data'
import { Tap } from './Tap'
import { Text } from './Text'

export const Emoji = memo(function Emoji({ codi, size = 32 }: { codi: string; size?: number }) {
  const emoji = PER_CODI[codi]
  if (!emoji) return null
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel={codi}>
      {emoji.d.map(([d, farcit, traç, gruix], i) => (
        <Path key={i} d={d} fill={farcit} stroke={traç} strokeWidth={gruix} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  )
})

// Unions, tons de pell i variants: es pinten amb l'emoji d'abans
const auxiliar = (c: number) => c === 0x200D || c === 0xFE0F || (c >= 0x1F3FB && c <= 0x1F3FF)
const esSimbol = (c: number) => auxiliar(c) || c >= 0x1F000 || (c >= 0x2600 && c <= 0x27BF) || (c >= 0x2B00 && c <= 0x2BFF)
const signes = (x: string) => [...x.replace(/\s/g, '')].map(s => s.codePointAt(0)!)

/** Text de xat: posa els emojis de la casa entre lletres, i grans si van sols. */
export function TextAmbEmojis({ children, style, ...props }: Omit<TextProps, 'children'> & { children: string }) {
  const parts = trossos(children)
  const nomes = parts.every(x => typeof x !== 'string' || signes(x).every(esSimbol))
  const quants = parts.reduce((n, x) => n + (typeof x === 'string' ? signes(x).filter(s => !auxiliar(s)).length : 1), 0)
  if (nomes && quants <= 6) {
    const mida = quants === 1 ? 92 : quants <= 3 ? 56 : 38
    return (
      <View style={styles.grans}>
        {parts.map((x, i) => typeof x === 'string'
          ? (x.trim() ? <Text key={i} style={{ fontSize: mida * 0.8, lineHeight: mida }}>{x.trim()}</Text> : null)
          : <Emoji key={i} codi={x.codi} size={mida} />)}
      </View>
    )
  }
  return <Text style={style} {...props}>{parts.map((x, i) => typeof x === 'string' ? x : <View key={i} style={styles.enmig}><Emoji codi={x.codi} size={22} /></View>)}</Text>
}

/** Graella d'emojis: primer els de la casa, després els del sistema per temes. */
export function PanellEmojis({ onTria, nomesPropis = false, triat, style }: {
  onTria: (text: string) => void; nomesPropis?: boolean; triat?: string; style?: object
}) {
  const { t } = useTranslation()
  const [grup, setGrup] = useState(-1)
  const graella = grup < 0
    ? EMOJIS.map(e => (
        <Tap key={e.codi} style={[styles.casella, triat === `:${e.codi}:` && styles.triada]} onPress={() => onTria(`:${e.codi}:`)} accessibilityLabel={e.nom.split(' ')[0]}>
          <Emoji codi={e.codi} size={38} />
        </Tap>
      ))
    : DEL_SISTEMA[grup].llista.map(e => (
        <Tap key={e} style={styles.casella} onPress={() => onTria(e)} accessibilityLabel={e}><Text style={styles.sistema}>{e}</Text></Tap>
      ))
  if (nomesPropis) return <View style={styles.graella}>{graella}</View>
  return (
    <View style={[styles.panell, style]}>
      <View style={styles.temes} accessibilityRole="tablist">
        {[-1, ...DEL_SISTEMA.keys()].map(i => (
          <Tap key={i} style={[styles.tema, grup === i && styles.temaActiu]} onPress={() => setGrup(i)} accessibilityRole="tab" accessibilityState={{ selected: grup === i }}
            accessibilityLabel={i < 0 ? t('emoji.nostres') : DEL_SISTEMA[i].icona}>
            {i < 0 ? <Emoji codi="fallera" size={28} /> : <Text style={styles.temaText}>{DEL_SISTEMA[i].icona}</Text>}
          </Tap>
        ))}
      </View>
      <ScrollView key={grup} keyboardShouldPersistTaps="always" contentContainerStyle={styles.graella}>{graella}</ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  grans:     { flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignItems: 'center' },
  enmig:     { width: 24, height: 22, alignItems: 'center', justifyContent: 'center', transform: [{ translateY: 4 }] },
  panell:    { height: 272, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.gray[200] },
  temes:     { flexDirection: 'row', justifyContent: 'space-around', borderBottomWidth: 1, borderBottomColor: colors.gray[200] },
  tema:      { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  temaActiu: { borderBottomColor: colors.gold[500] },
  temaText:  { fontSize: 22, lineHeight: 28 },
  graella:   { flexDirection: 'row', flexWrap: 'wrap', padding: spacing[2] },
  casella:   { width: '14.28%', minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  triada:    { backgroundColor: colors.primary[100] },
  sistema:   { fontSize: 30, lineHeight: 38 },
})
