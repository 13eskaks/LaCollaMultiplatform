import type { ReactNode } from 'react'
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { useTorna } from '@/lib/enrere'
import { colors, typography, spacing } from '@/theme'
import { TextTitol } from '@/components/ui/Emoji'
import { Text } from './Text'
import { Tap } from './Tap'
import { IconButton } from './Button'
import { Icon, type IconName } from './Icon'

interface ScreenHeaderProps {
  title: string
  subtitle?: string
  onBack?: () => void
  onTitlePress?: () => void
  /** `x` per a pantalles que s'obrin damunt; `arrow-left` per a la resta */
  backIcon?: IconName
  rightAction?: { label: string; icon?: IconName; onPress: () => void }
  right?: ReactNode
  style?: StyleProp<ViewStyle>
}

export function ScreenHeader({ title, subtitle, onBack, onTitlePress, backIcon = 'arrow-left', rightAction, right, style }: ScreenHeaderProps) {
  const torna = useTorna()
  return (
    <View style={[styles.header, style]}>
      <IconButton icon={backIcon} onPress={onBack ?? torna} label={backIcon === 'x' ? 'Tancar' : 'Tornar'} color={colors.gray[900]} style={styles.back} />
      <Tap style={styles.titols} disabled={!onTitlePress} activeOpacity={onTitlePress ? 0.6 : 1} onPress={onTitlePress}>
        <TextTitol style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</TextTitol>
        {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </Tap>
      {right ?? (rightAction && (
        <Tap onPress={rightAction.onPress} hitSlop={8} style={styles.accio}>
          {rightAction.icon && <Icon name={rightAction.icon} size={18} color={colors.primary[600]} />}
          <Text style={styles.accioText}>{rightAction.label}</Text>
        </Tap>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  header:    { flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 56, paddingHorizontal: spacing.screenH, paddingVertical: spacing[2], backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.gray[200] },
  back:      { marginLeft: -10 },
  titols:    { flex: 1 },
  title:     { ...typography.h2, color: colors.gray[900] },
  subtitle:  { ...typography.caption, color: colors.gray[500] },
  accio:     { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 40 },
  accioText: { ...typography.body, color: colors.primary[600], fontWeight: '600' },
})
