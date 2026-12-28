import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { colors, fonts, OXIDS } from '@/theme'
import { Text } from './Text'
import { Image } from './Image'

export function colorDe(nom: string) {
  let hash = 0
  for (let i = 0; i < nom.length; i++) hash = nom.charCodeAt(i) + ((hash << 5) - hash)
  return OXIDS[Math.abs(hash) % OXIDS.length]
}

const SIZES = { xs: 24, sm: 32, md: 40, lg: 48, xl: 64, '2xl': 88 } as const
type AvatarSize = keyof typeof SIZES

interface AvatarProps {
  name?: string
  uri?: string | null
  size?: AvatarSize
  border?: boolean
  style?: StyleProp<ViewStyle>
}

export function Avatar({ name = '', uri, size = 'md', border = false, style }: AvatarProps) {
  const dim = SIZES[size]
  const inicials = name.trim().split(/\s+/).slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase() || '?'

  return (
    <View
      style={[styles.base, { width: dim, height: dim, borderRadius: dim / 2, backgroundColor: colorDe(name) }, border && styles.border, style]}
      accessibilityLabel={name}
    >
      {uri
        ? <Image source={{ uri }} style={styles.img} />
        : <Text maxFontSizeMultiplier={1} style={{ fontSize: dim * 0.38, lineHeight: dim * 0.52, fontFamily: fonts.titol, color: colors.white }}>{inicials}</Text>}
    </View>
  )
}

const styles = StyleSheet.create({
  base:   { justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  border: { borderWidth: 3, borderColor: colors.white },
  img:    { width: '100%', height: '100%' },
})
