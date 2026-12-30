import { memo } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg'
import { useTranslation } from 'react-i18next'
import { colors, radius, typography } from '@/theme'
import { Tap } from './Tap'
import { Text } from './Text'

export const COLORS_COTXE = ['#3b82f6', '#1E3A5F', '#06b6d4', '#22c55e', '#14532D', '#f59e0b', '#f97316', '#ef4444', '#7F1D1D', '#ec4899', '#8b5cf6', '#F4F5F7', '#9CA3AF', '#23262E']

/** `consum`: litres cada 100 km habituals, per a quan no se'n diu cap */
interface Dibuix { consum: number; cos: string; vidres: string[]; linies?: string; rodes: [number, number, number]; far: [number, number] }
const FOSC = '#23262E', VIDRE = '#CFE6F3'
const DIBUIXOS = {
  berlina: { consum: 6, rodes: [25, 83, 9], far: [103, 32], linies: 'M51.5 12V41',
    cos: 'M4 39V31C4 27 6 25 10 24L19 23L30 11C33 8 36 7 40 7H61C66 7 69 8 72 11L84 23C96 24 104 27 104 34V40C104 43 102 44 100 44H9C6 44 4 42 4 39Z',
    vidres: ['M26 23L34 14C36 12 38 12 40 12H49V23Z', 'M54 12H61C65 12 67 13 69 15L77 23H54Z'] },
  petit: { consum: 5, rodes: [32, 78, 8.5], far: [94, 31], linies: 'M48.500 12V41',
    cos: 'M14 39V30C14 25 16 23 20 22L27 12C29 9 32 8 36 8H58C64 8 67 10 70 14L77 23C88 24 95 27 95 33V40C95 43 93 44 91 44H19C16 44 14 42 14 39Z',
    vidres: ['M27 22L33 14C34 12 36 12 38 12H46V22Z', 'M51 12H58C62 12 64 13 66 16L71 22H51Z'] },
  familiar: { consum: 6, rodes: [25, 83, 9], far: [103, 32], linies: 'M29 12V32M51.5 12V41',
    cos: 'M4 39V25C4 20 5 18 8 15L13 10C15 8 18 7 22 7H62C67 7 70 8 73 11L85 23C97 24 104 27 104 34V40C104 43 102 44 100 44H9C6 44 4 42 4 39Z',
    vidres: ['M10 22L16 14C17 12 19 12 21 12H27V22Z', 'M31 12H49V22H31Z', 'M54 12H62C65 12 67 13 69 15L77 22H54Z'] },
  suv: { consum: 7, rodes: [25, 83, 10.5], far: [103, 29], linies: 'M33 10V30M53 10V39',
    cos: 'M4 37V22C4 17 6 15 10 13L18 8C20 6 24 5 28 5H64C69 5 72 6 75 9L85 20C97 21 104 24 104 31V37C104 41 102 42 100 42H9C6 42 4 40 4 37Z',
    vidres: ['M12 20L20 12C21 10 23 10 25 10H31V20Z', 'M35 10H51V20H35Z', 'M55 10H64C67 10 69 11 71 13L77 20H55Z'] },
  descapotable: { consum: 7, rodes: [25, 83, 9], far: [103, 32], linies: 'M66 26V41M38 27V41',
    cos: 'M4 39V30C4 26 6 24 10 23L34 22C37 26 42 27 48 27H60L68 23C92 23 104 27 104 34V40C104 43 102 44 100 44H9C6 44 4 42 4 39Z',
    vidres: ['M57 9L70 23L60 27Z'] },
  pickup: { consum: 9, rodes: [25, 84, 10.5], far: [103, 28], linies: 'M41 22V39M58.500 11V39',
    cos: 'M4 37V23C4 21 5 20 7 20H40V11C40 8 42 6 45 6H62C67 6 70 7 73 10L81 20C96 21 104 23 104 30V37C104 41 102 42 100 42H9C6 42 4 40 4 37Z',
    vidres: ['M45 11H56V20H45Z', 'M61 11H62C65 11 67 12 69 14L74 20H61Z'] },
  furgo: { consum: 8, rodes: [25, 83, 9], far: [103, 32], linies: 'M51.5 12V42',
    cos: 'M5 40V14C5 9 8 7 12 7H71C77 7 81 10 85 16L92 26C99 27 103 30 103 35V41C103 43 102 44 100 44H9C6 44 5 43 5 40Z',
    vidres: ['M11 13H28V25H11Z', 'M32 13H49V25H32Z', 'M54 13H70C74 13 77 15 79 18L84 25H54Z'] },
  camper: { consum: 10, rodes: [25, 82, 9], far: [102, 31], linies: 'M33 28V42M54 28V42',
    cos: 'M5 40V17C5 12 8 10 13 10H84C91 10 95 12 97 18L103 31V40C103 43 102 44 100 44H9C6 44 5 43 5 40Z',
    vidres: ['M12 15H30V24H12Z', 'M34 15H52V24H34Z', 'M56 15H71V24H56Z', 'M75 15H84C89 15 91 16 92 19L94 24H75Z'] },
  moto: { consum: 3, rodes: [26, 82, 10], far: [84, 20],
    cos: 'M14 33C14 26 20 23 28 23H48C52 23 53 25 54 28L57 37H64L73 15H79L78 22C82 25 84 29 83 33L77 35L71 43H38C24 43 14 40 14 33Z',
    vidres: [] },
} satisfies Record<string, Dibuix>
export type TipusCotxe = keyof typeof DIBUIXOS
export const TIPUS_COTXE = Object.keys(DIBUIXOS) as TipusCotxe[]
/** Els cotxes d'abans no en tenen: amb 5 places o més, furgoneta. */
export const deTipus = (tipus?: string | null, places = 3): TipusCotxe => (tipus && tipus in DIBUIXOS ? tipus as TipusCotxe : places >= 5 ? 'furgo' : 'berlina')
export const consumHabitual = (tipus?: string | null, places?: number, electric?: boolean) => {
  const c = DIBUIXOS[deTipus(tipus, places)].consum
  return electric ? c * 2.8 : c
}

/** Cotxe de perfil pintat del seu color. */
export const Cotxe = memo(function Cotxe({ color, tipus, places = 3, width = 96 }: { color?: string | null; tipus?: string | null; places?: number; width?: number }) {
  const quin = deTipus(tipus, places)
  const d: Dibuix = DIBUIXOS[quin], [r1, r2, r] = d.rodes
  const retall = `baix-${quin}`
  return (
    <Svg width={width} height={width * 0.52} viewBox="0 0 108 56" accessibilityLabel="cotxe">
      <Defs><ClipPath id={retall}><Path d={d.cos} /></ClipPath></Defs>
      <Ellipse cx={(r1 + r2) / 2} cy={52} rx={(r2 - r1) / 2 + 19} ry={2.5} fill={FOSC} fillOpacity={0.14} />
      {quin === 'camper' && <Path d="M20 10L27 3H64L69 10Z" fill="#D5DAE3" stroke={FOSC} strokeOpacity={0.3} strokeWidth={1.2} />}
      {quin === 'suv' && <Path d="M26 2.500H64M30 2.500V6M60 2.500V6" stroke={FOSC} strokeWidth={1.8} strokeLinecap="round" />}
      {quin === 'descapotable' && <Path d="M39 27C36 19 37 14 41 14C44 14 46 19 47 27ZM50 28C48 21 49 17 52 17C55 17 56 21 57 28Z" fill={FOSC} />}
      {quin === 'moto' && <Path d="M82 42L75 14M75 14L70 10" stroke="#6B7280" strokeWidth={3} strokeLinecap="round" />}
      <Path d={d.cos} fill={color ?? COLORS_COTXE[0]} stroke={FOSC} strokeOpacity={0.3} strokeWidth={1.2} />
      <G clipPath={`url(#${retall})`}>
        {quin === 'camper' && <Rect x={0} y={0} width={108} height={27} fill="#FFFDF6" />}
        <Rect x={0} y={quin === 'moto' ? 37 : 34} width={108} height={14} fill="#000" fillOpacity={0.16} />
      </G>
      {d.vidres.map(v => <Path key={v} d={v} fill={VIDRE} />)}
      {quin === 'descapotable' && <Path d="M57 9L70 23" stroke="#6B7280" strokeWidth={2} strokeLinecap="round" />}
      {quin === 'moto' && <Path d="M20 23C21 18 27 17 36 17H46C50 17 52 19 52 23Z" fill={FOSC} />}
      {d.linies && <Path d={d.linies} stroke={FOSC} strokeOpacity={0.28} strokeWidth={1.2} fill="none" />}
      {quin !== 'moto' && <Path d="M57 29H63" stroke={FOSC} strokeOpacity={0.45} strokeWidth={2} strokeLinecap="round" />}
      {quin === 'moto' ? <Circle cx={d.far[0] - 3} cy={d.far[1]} r={3.5} fill="#FFE9A8" /> : <Path d={`M${d.far[0] - 6} ${d.far[1] - 3}C${d.far[0] - 2} ${d.far[1] - 2} ${d.far[0]} ${d.far[1]} ${d.far[0]} ${d.far[1] + 3}H${d.far[0] - 6}Z`} fill="#FFE9A8" />}
      <Rect x={quin === 'petit' ? 14.5 : quin === 'moto' ? 13 : 4.5} y={28} width={4} height={6} rx={1} fill="#D8402F" />
      {[r1, r2].map(x => <G key={x}><Circle cx={x} cy={53 - r} r={r} fill={FOSC} /><Circle cx={x} cy={53 - r} r={r / 2} fill="#D5DAE3" /><Circle cx={x} cy={53 - r} r={1.5} fill={FOSC} /></G>)}
    </Svg>
  )
})

/** Tria de tipus i color, amb el cotxe pintat al moment */
export function TriaCotxe({ color, tipus, places, onColor, onTipus }: { color: string; tipus: string | null; places: number; onColor: (c: string) => void; onTipus: (t: TipusCotxe) => void }) {
  const { t } = useTranslation()
  const ara = deTipus(tipus, places)
  return (
    <View style={{ gap: 14 }}>
      <View style={styles.mostra}><Cotxe color={color} tipus={ara} width={168} /></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.tipus} contentContainerStyle={styles.tipusDins}>
        {TIPUS_COTXE.map(x => (
          <Tap key={x} style={[styles.untipus, x === ara && styles.tipusTriat]} onPress={() => onTipus(x)} accessibilityRole="radio" accessibilityState={{ checked: x === ara }} accessibilityLabel={t(`cotxe.${x}`)}>
            <Cotxe color={color} tipus={x} width={58} />
            <Text style={styles.tipusText}>{t(`cotxe.${x}`)}</Text>
          </Tap>
        ))}
      </ScrollView>
      <View style={styles.colors}>
        {COLORS_COTXE.map(c => (
          <Tap key={c} style={[styles.bola, { backgroundColor: c }, c === color && styles.triada]} onPress={() => onColor(c)} accessibilityLabel={`color ${c}`} accessibilityState={{ selected: c === color }} />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  mostra: { alignItems: 'center', backgroundColor: colors.gray[50], borderRadius: radius.md, paddingVertical: 14 },
  tipus: { marginHorizontal: -24, flexGrow: 0 },
  tipusDins: { paddingHorizontal: 24, gap: 8 },
  untipus: { alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 8, minWidth: 74, borderRadius: radius.md, borderWidth: 2, borderColor: colors.gray[100] },
  tipusTriat: { borderColor: colors.primary[600], backgroundColor: colors.primary[50] },
  tipusText: { ...typography.label, color: colors.gray[700] },
  colors: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  bola:   { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.gray[300] },
  triada: { borderWidth: 3, borderColor: colors.gray[900] },
})
