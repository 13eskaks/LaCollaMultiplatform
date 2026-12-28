import { ActivityIndicator, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import * as Haptics from 'expo-haptics'
import { colors, radius } from '@/theme'
import { Text } from './Text'
import { Tap } from './Tap'
import { Icon, type IconName } from './Icon'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'premium'
type Size = 'sm' | 'md' | 'lg'

const COLOR_TEXT: Record<Variant, string> = {
  primary: colors.white, secondary: colors.primary[600], ghost: colors.primary[600],
  danger: colors.white, premium: colors.primary[900],
}

interface ButtonProps {
  onPress?: () => void
  label: string
  icon?: IconName
  variant?: Variant
  size?: Size
  loading?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
  accessibilityLabel?: string
  haptic?: boolean
}

export function Button({
  onPress, label, icon, variant = 'primary', size = 'md',
  loading = false, disabled = false, style, textStyle, accessibilityLabel, haptic = true,
}: ButtonProps) {
  const inactiu = disabled || loading
  const color = COLOR_TEXT[variant]

  function handlePress() {
    if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    onPress?.()
  }

  return (
    <Tap
      onPress={handlePress}
      disabled={inactiu}
      style={[styles.base, styles[variant], styles[size], disabled && styles.disabled, style]}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactiu, busy: loading }}
    >
      {/* El text es queda (invisible) en carregar: el botó no canvia de mida */}
      <View style={[styles.contingut, loading && { opacity: 0 }]}>
        {icon && <Icon name={icon} size={size === 'sm' ? 16 : 20} color={color} />}
        <Text numberOfLines={1} style={[styles.text, { color, fontSize: size === 'sm' ? 14 : 16 }, textStyle]}>{label}</Text>
      </View>
      {loading && <ActivityIndicator color={color} size="small" style={StyleSheet.absoluteFill} />}
    </Tap>
  )
}

/** Botó quadrat amb només una icona */
export function IconButton({ icon, onPress, label, color = colors.gray[700], fons, size = 22, style, disabled }: {
  icon: IconName; onPress?: () => void; label: string; color?: string; fons?: string
  size?: number; style?: StyleProp<ViewStyle>; disabled?: boolean
}) {
  return (
    <Tap onPress={onPress} disabled={disabled} accessibilityLabel={label} hitSlop={6}
      style={[styles.iconBtn, fons ? { backgroundColor: fons } : null, disabled && styles.disabled, style]}>
      <Icon name={icon} size={size} color={color} />
    </Tap>
  )
}

const styles = StyleSheet.create({
  base:      { borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'transparent' },
  contingut: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  disabled:  { opacity: 0.4 },

  primary:   { backgroundColor: colors.primary[600] },
  secondary: { backgroundColor: colors.white, borderColor: colors.primary[600] },
  ghost:     { backgroundColor: 'transparent' },
  danger:    { backgroundColor: colors.danger[500] },
  premium:   { backgroundColor: colors.gold[300] },

  sm:        { minHeight: 36, paddingHorizontal: 14 },
  md:        { minHeight: 46, paddingHorizontal: 18 },
  lg:        { minHeight: 54, paddingHorizontal: 24 },
  text:      { fontWeight: '600', lineHeight: 22 },
  iconBtn:   { width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
})
