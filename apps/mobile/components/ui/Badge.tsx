import { View, StyleSheet } from 'react-native'
import { colors, radius } from '@/theme'
import { Text } from './Text'
import { Icon, type IconName } from './Icon'

type Variant = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'premium'

const VARIANTS: Record<Variant, { bg: string; text: string }> = {
  default:  { bg: colors.gray[100],    text: colors.gray[600] },
  primary:  { bg: colors.primary[50],  text: colors.primary[600] },
  success:  { bg: colors.success[50],  text: colors.success[600] },
  warning:  { bg: colors.warning[100], text: colors.warning[600] },
  danger:   { bg: colors.danger[50],   text: colors.danger[600] },
  premium:  { bg: colors.gold[100],    text: colors.gold[700] },
}

interface BadgeProps {
  label: string
  variant?: Variant
  size?: 'sm' | 'md'
  icon?: IconName
}

export function Badge({ label, variant = 'default', size = 'md', icon }: BadgeProps) {
  const { bg, text } = VARIANTS[variant]
  return (
    <View style={[styles.base, styles[size], { backgroundColor: bg }]}>
      {icon && <Icon name={icon} size={size === 'sm' ? 12 : 14} color={text} />}
      <Text style={[styles.text, size === 'sm' && styles.textSm, { color: text }]}>{label}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  base:   { borderRadius: radius.xs, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4 },
  sm:     { paddingHorizontal: 7, paddingVertical: 2 },
  md:     { paddingHorizontal: 9, paddingVertical: 4 },
  text:   { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  textSm: { fontSize: 12, lineHeight: 16 },
})

/** Comptador de missatges per llegir */
export function Comptador({ n, color = colors.danger[500] }: { n: number; color?: string }) {
  if (n <= 0) return null
  return (
    <View style={[comptador.base, { backgroundColor: color }]}>
      <Text maxFontSizeMultiplier={1} style={comptador.text}>{n > 99 ? '99+' : n}</Text>
    </View>
  )
}
const comptador = StyleSheet.create({
  base: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, justifyContent: 'center', alignItems: 'center' },
  text: { color: colors.white, fontSize: 12, lineHeight: 16, fontWeight: '700' },
})
