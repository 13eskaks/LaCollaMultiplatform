import { StyleSheet, View } from 'react-native'
import * as Haptics from 'expo-haptics'
import { useTranslation } from 'react-i18next'
import { colors, radius, spacing, typography } from '@/theme'
import type { GrupTorn } from '@/lib/torns'
import { Icon } from '@/components/ui/Icon'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

/** Rodona que es marca quan el torn està fet, i es desmarca si no ho està. */
export function TicTorn({ fet, noms, onChange }: { fet: boolean; noms: string; onChange: (fet: boolean) => void }) {
  const { t } = useTranslation()
  return (
    <Tap style={styles.zona} accessibilityRole="checkbox" accessibilityState={{ checked: fet }} accessibilityLabel={`${t(fet ? 'torns.list.unmarkDone' : 'torns.list.markDone')}: ${noms}`}
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onChange(!fet) }}>
      <View style={[styles.tic, fet && styles.ticFet]}>{fet && <Icon name="check" size={18} color={colors.white} />}</View>
    </Tap>
  )
}

/** Quin color és de qui */
export function LlegendaTorns({ grups }: { grups: GrupTorn[] }) {
  return (
    <View style={styles.llegenda}>
      {grups.map(g => (
        <View key={g.clau} style={styles.grup}>
          <View style={[styles.mostra, { backgroundColor: g.color }]} />
          <Text style={styles.noms}>{g.noms}</Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  zona:     { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tic:      { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: colors.gray[400], alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  ticFet:   { backgroundColor: colors.success[600], borderColor: colors.success[600] },
  llegenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing[4], rowGap: spacing[2] },
  grup:     { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  mostra:   { width: 14, height: 14, borderRadius: radius.xs },
  noms:     { ...typography.bodySm, color: colors.gray[700] },
})
