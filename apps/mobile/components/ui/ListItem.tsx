import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { colors, typography, spacing } from '@/theme'
import { Text } from './Text'
import { Tap } from './Tap'
import { Icon, type IconName } from './Icon'

interface ListItemProps {
  icon?: IconName
  title: string
  subtitle?: string
  right?: React.ReactNode
  onPress?: () => void
  style?: StyleProp<ViewStyle>
  chevron?: boolean
  danger?: boolean
}

export function ListItem({ icon, title, subtitle, right, onPress, style, chevron = true, danger }: ListItemProps) {
  const contingut = (
    <>
      {icon && <Icon name={icon} size={23} color={danger ? colors.danger[500] : colors.primary[600]} />}
      <View style={styles.content}>
        <Text style={[styles.title, danger && { color: colors.danger[500] }]}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right}
      {chevron && onPress && <Icon name="caret-right" size={16} color={colors.gray[400]} />}
    </>
  )
  return onPress
    ? <Tap style={[styles.item, style]} onPress={onPress}>{contingut}</Tap>
    : <View style={[styles.item, style]}>{contingut}</View>
}

const styles = StyleSheet.create({
  item:     { flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: spacing[4], paddingVertical: spacing[3], gap: spacing[3] },
  content:  { flex: 1, gap: 1 },
  title:    { ...typography.body, color: colors.gray[900] },
  subtitle: { ...typography.bodySm, color: colors.gray[500] },
})
