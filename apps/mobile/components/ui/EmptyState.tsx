import { View, StyleSheet } from 'react-native'
import { colors, typography } from '@/theme'
import { Button } from './Button'
import { Text } from './Text'
import { Rajola } from './Rajola'
import type { IconName } from './Icon'

interface EmptyStateProps {
  icon?: IconName
  title: string
  subtitle?: string
  actionLabel?: string
  onAction?: () => void
}

export function EmptyState({ icon = 'sparkle', title, subtitle, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <Rajola llavor={`buit-${icon}`} icona={icon} size={92} style={styles.rajola} />
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {actionLabel && onAction && <Button label={actionLabel} onPress={onAction} style={styles.btn} />}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32, gap: 8 },
  rajola:    { marginBottom: 12 },
  title:     { ...typography.h2, color: colors.gray[900], textAlign: 'center' },
  subtitle:  { ...typography.body, color: colors.gray[500], textAlign: 'center', maxWidth: 300 },
  btn:       { marginTop: 12 },
})
