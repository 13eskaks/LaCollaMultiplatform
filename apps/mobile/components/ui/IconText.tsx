import { View, StyleSheet, type StyleProp, type TextProps, type ViewStyle } from 'react-native'
import { colors } from '@/theme'
import { Icon, type IconName } from './Icon'
import { Text } from './Text'

/** Una dada curta amb la seua icona davant: lloc, hora, assistents… */
export function IconText({ icon, children, style, color, size, containerStyle, ...props }: TextProps & {
  icon: IconName; color?: string; size?: number; containerStyle?: StyleProp<ViewStyle>
}) {
  const estil = StyleSheet.flatten(style)
  return (
    <View style={[styles.fila, containerStyle]}>
      <Icon name={icon} size={size ?? Math.round((estil?.fontSize ?? 14) * 1.2)} color={color ?? (estil?.color as string | undefined) ?? colors.gray[500]} />
      <Text {...props} style={[styles.text, style]}>{children}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  text: { flexShrink: 1 },
})
