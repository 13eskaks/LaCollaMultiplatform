import { memo } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg'
import { colors, radius } from '@/theme'
import { Tap } from './Tap'

export const COLORS_COTXE = ['#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316', '#F4F5F7', '#9CA3AF', '#23262E']

const Roda = ({ x }: { x: number }) => (
  <G><Circle cx={x} cy={44} r={9} fill="#23262E" /><Circle cx={x} cy={44} r={4.500} fill="#D5DAE3" /><Circle cx={x} cy={44} r={1.500} fill="#23262E" /></G>
)

/** Cotxe de perfil pintat del seu color; amb 5 places o més per a passatgers, furgoneta. */
export const Cotxe = memo(function Cotxe({ color, places = 3, width = 96 }: { color?: string | null; places?: number; width?: number }) {
  const furgo = places >= 5
  const cos = furgo
    ? 'M5 40V14C5 9 8 7 12 7H71C77 7 81 10 85 16L92 26C99 27 103 30 103 35V41C103 43 102 44 100 44H9C6 44 5 43 5 40Z'
    : 'M4 39V31C4 27 6 25 10 24L19 23L30 11C33 8 36 7 40 7H61C66 7 69 8 72 11L84 23C96 24 104 27 104 34V40C104 43 102 44 100 44H9C6 44 4 42 4 39Z'
  return (
    <Svg width={width} height={width * 0.52} viewBox="0 0 108 56" accessibilityLabel="cotxe">
      <Ellipse cx={54} cy={52} rx={48} ry={2.500} fill="#23262E" fillOpacity={0.14} />
      <Path d={cos} fill={color ?? COLORS_COTXE[0]} stroke="#23262E" strokeOpacity={0.3} strokeWidth={1.200} />
      <Path d={furgo ? 'M5 33H100L103 36V41C103 43 102 44 100 44H9C6 44 5 43 5 40Z' : 'M4 34H104V40C104 43 102 44 100 44H9C6 44 4 42 4 39Z'} fill="#000" fillOpacity={0.16} />
      {furgo ? (
        <><Rect x={11} y={13} width={17} height={12} rx={2} fill="#CFE6F3" /><Rect x={32} y={13} width={17} height={12} rx={2} fill="#CFE6F3" /><Path d="M54 13H70C74 13 77 15 79 18L84 25H54Z" fill="#CFE6F3" /><Path d="M51.500 12V42" stroke="#23262E" strokeOpacity={0.28} strokeWidth={1.200} /></>
      ) : (
        <><Path d="M26 23L34 14C36 12 38 12 40 12H49V23Z" fill="#CFE6F3" /><Path d="M54 12H61C65 12 67 13 69 15L77 23H54Z" fill="#CFE6F3" /><Path d="M51.500 12V41" stroke="#23262E" strokeOpacity={0.28} strokeWidth={1.200} /></>
      )}
      <Path d="M57 29H63" stroke="#23262E" strokeOpacity={0.45} strokeWidth={2} strokeLinecap="round" />
      <Path d="M97 29C101 30 103 32 103 35H97Z" fill="#FFE9A8" />
      <Rect x={4.500} y={28} width={4} height={6} rx={1} fill="#D8402F" />
      <Roda x={25} /><Roda x={83} />
    </Svg>
  )
})

/** Tria de color amb el cotxe pintat al moment */
export function TriaColorCotxe({ color, places, onChange }: { color: string; places: number; onChange: (c: string) => void }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.mostra}><Cotxe color={color} places={places} width={168} /></View>
      <View style={styles.colors}>
        {COLORS_COTXE.map(c => (
          <Tap key={c} style={[styles.bola, { backgroundColor: c }, c === color && styles.triada]} onPress={() => onChange(c)} accessibilityLabel={`color ${c}`} accessibilityState={{ selected: c === color }} />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  mostra: { alignItems: 'center', backgroundColor: colors.gray[50], borderRadius: radius.md, paddingVertical: 14 },
  colors: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  bola:   { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.gray[300] },
  triada: { borderWidth: 3, borderColor: colors.gray[900] },
})
