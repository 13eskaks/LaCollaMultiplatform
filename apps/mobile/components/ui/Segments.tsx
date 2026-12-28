import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import * as Haptics from 'expo-haptics'
import { colors, spacing, typography } from '@/theme'
import { Text } from './Text'
import { Tap } from './Tap'
import { Comptador } from './Badge'

interface SegmentsProps<T extends string> {
  opcions: { key: T; label: string; avisos?: number }[]
  valor: T
  onChange: (v: T) => void
  style?: StyleProp<ViewStyle>
}

/** Pestanyes subratllades dins d'una pantalla */
export function Segments<T extends string>({ opcions, valor, onChange, style }: SegmentsProps<T>) {
  return (
    <View style={[styles.fila, style]} accessibilityRole="tablist">
      {opcions.map(o => {
        const actiu = o.key === valor
        return (
          <Tap key={o.key} accessibilityRole="tab" accessibilityState={{ selected: actiu }} style={[styles.tab, actiu && styles.actiu]}
            onPress={() => { if (!actiu) { Haptics.selectionAsync().catch(() => {}); onChange(o.key) } }}>
            <Text style={[styles.text, actiu && styles.textActiu]}>{o.label}</Text>
            <Comptador n={o.avisos ?? 0} />
          </Tap>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  fila:      { flexDirection: 'row', gap: spacing[5], paddingHorizontal: spacing.screenH, borderBottomWidth: 1, borderBottomColor: colors.gray[200] },
  tab:       { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 12, borderBottomWidth: 3, borderBottomColor: 'transparent', marginBottom: -1 },
  actiu:     { borderBottomColor: colors.gold[500] },
  text:      { ...typography.body, fontWeight: '500', color: colors.gray[500] },
  textActiu: { color: colors.primary[700], fontWeight: '700' },
})
