import { View, StyleSheet } from 'react-native'
import { colors, typography, spacing } from '@/theme'
import { Text } from './Text'
import { Tap } from './Tap'

interface SectionHeaderProps {
  title: string
  linkLabel?: string
  onLinkPress?: () => void
}

export function SectionHeader({ title, linkLabel, onLinkPress }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {linkLabel && (
        <Tap onPress={onLinkPress} hitSlop={10}><Text style={styles.link}>{linkLabel}</Text></Tap>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: spacing[3] },
  title: { ...typography.h2, color: colors.gray[900] },
  link:  { ...typography.label, color: colors.primary[600] },
})
