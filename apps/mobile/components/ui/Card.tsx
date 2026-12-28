import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { colors, radius, surfaces } from '@/theme'
import { Tap } from './Tap'

interface CardProps {
  children: React.ReactNode
  onPress?: () => void
  style?: StyleProp<ViewStyle>
}

export function Card({ children, onPress, style }: CardProps) {
  if (onPress) return <Tap style={[styles.card, style]} onPress={onPress}>{children}</Tap>
  return <View style={[styles.card, style]}>{children}</View>
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radius.md, padding: 16, ...surfaces.card },
})
