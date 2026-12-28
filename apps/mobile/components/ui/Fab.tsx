import { StyleSheet } from 'react-native'
import * as Haptics from 'expo-haptics'
import { colors, radius, shadows, spacing, typography } from '@/theme'
import { Icon, type IconName } from './Icon'
import { Tap } from './Tap'
import { Text } from './Text'

export function Fab({ onPress, label, icon = 'plus', text }: { onPress: () => void; label: string; icon?: IconName; text?: string }) {
  return (
    <Tap accessibilityLabel={label} style={[styles.fab, text ? styles.ample : null]}
      onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); onPress() }}>
      <Icon name={icon} size={24} color={colors.white} />
      {text ? <Text style={styles.text}>{text}</Text> : null}
    </Tap>
  )
}

const styles = StyleSheet.create({
  fab:   { position: 'absolute', bottom: spacing[6], right: spacing.screenH, minWidth: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.primary[600], justifyContent: 'center', alignItems: 'center', ...shadows.lg },
  ample: { flexDirection: 'row', gap: 8, paddingLeft: 16, paddingRight: 20 },
  text:  { ...typography.body, fontWeight: '600', color: colors.white },
})
