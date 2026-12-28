import { useEffect, useRef } from 'react'
import { View, Animated, StyleSheet, type DimensionValue, type ViewStyle } from 'react-native'
import { colors, radius, surfaces } from '@/theme'

interface SkeletonProps {
  width?: DimensionValue
  height?: number
  borderRadius?: number
  style?: ViewStyle
}

export function Skeleton({ width = '100%', height = 16, borderRadius = radius.xs, style }: SkeletonProps) {
  const opacity = useRef(new Animated.Value(0.45)).current

  useEffect(() => {
    const anim = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: true }),
    ]))
    anim.start()
    return () => anim.stop()
  }, [opacity])

  return <Animated.View style={[{ width, height, borderRadius, backgroundColor: colors.gray[200], opacity }, style]} />
}

export function SkeletonCard() {
  return (
    <View style={styles.card}>
      <Skeleton width={48} height={48} borderRadius={radius.xs} />
      <View style={{ flex: 1, gap: 8 }}>
        <Skeleton width="65%" height={15} />
        <Skeleton width="90%" height={12} />
      </View>
    </View>
  )
}

export function SkeletonLlista({ n = 5 }: { n?: number }) {
  return <View style={styles.llista}>{Array.from({ length: n }, (_, i) => <SkeletonCard key={i} />)}</View>
}

const styles = StyleSheet.create({
  llista: { padding: 20, gap: 12 },
  card:   { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.md, padding: 16, ...surfaces.card },
})
