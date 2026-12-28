import { View, StyleSheet } from 'react-native'
import { colors, radius, fonts } from '@/theme'
import { idiomaData } from '@/lib/temps'
import { Text } from './Text'

const mes = (d: Date) => d.toLocaleDateString(idiomaData(), { month: 'short' }).replace('.', '').replace(/^de /, '')

/** Full de calendari: el mes en una franja i el dia ben gran. */
export function EventDateBox({ inici, fi, color = colors.primary[600] }: { inici: string; fi?: string | null; color?: string }) {
  const start = new Date(inici)
  const end = fi ? new Date(fi) : start
  const mateixDia = start.toDateString() === end.toDateString()
  const mateixMes = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()

  return (
    <View style={[styles.box, { borderColor: color }]}>
      <View style={[styles.franja, { backgroundColor: color }]}>
        <Text maxFontSizeMultiplier={1} numberOfLines={1} style={styles.mes}>{mateixMes ? mes(start) : `${mes(start)}–${mes(end)}`}</Text>
      </View>
      <Text maxFontSizeMultiplier={1} style={[mateixDia ? styles.dia : styles.rang, { color }]}>
        {mateixDia ? start.getDate() : `${start.getDate()}–${end.getDate()}`}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  box:    { width: 56, borderRadius: radius.xs, borderWidth: 1.5, backgroundColor: colors.white, alignItems: 'center', overflow: 'hidden' },
  franja: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: 2 },
  mes:    { fontSize: 12, lineHeight: 15, fontWeight: '600', color: colors.white },
  dia:    { fontFamily: fonts.titol, fontSize: 25, lineHeight: 34 },
  rang:   { fontFamily: fonts.titol, fontSize: 16, lineHeight: 34 },
})
