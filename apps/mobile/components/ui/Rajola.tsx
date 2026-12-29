import { memo, useId, useMemo } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg'
import { colors } from '@/theme'
import { Icon, type IconName } from './Icon'

// Cada grup, colla o pantalla buida té la seua rajola: un quart de dibuix girat
// quatre voltes, com les de veres. La mateixa llavor dona sempre la mateixa rajola.

type Esmalt = { fons: string; traç: string; accent: string; centre: string }

const ESMALTS: Esmalt[] = [
  { fons: '#FFFFFF', traç: '#1B3A94', accent: '#DD9C1F', centre: '#1B3A94' },
  { fons: '#1B3A94', traç: '#FFFFFF', accent: '#F2C75F', centre: '#11265F' },
  { fons: '#FBF3DC', traç: '#1B3A94', accent: '#2A7553', centre: '#1B3A94' },
  { fons: '#2A7553', traç: '#FFFFFF', accent: '#F2C75F', centre: '#174A33' },
  { fons: '#F2C75F', traç: '#11265F', accent: '#FFFFFF', centre: '#11265F' },
  { fons: '#FFFFFF', traç: '#6D3B62', accent: '#DD9C1F', centre: '#6D3B62' },
  { fons: '#DBE4F6', traç: '#1B3A94', accent: '#B03527', centre: '#1B3A94' },
  { fons: '#6D3B62', traç: '#FFFFFF', accent: '#F2C75F', centre: '#4A2542' },
]

// Motius de cantó, dibuixats al quart superior esquerre (0–50)
const CANTONS: ((e: Esmalt) => React.ReactNode)[] = [
  e => <>
    <Path d="M0 0H34A34 34 0 0 1 0 34Z" fill={e.traç} />
    <Path d="M0 0H22A22 22 0 0 1 0 22Z" fill={e.fons} />
    <Path d="M0 0H13A13 13 0 0 1 0 13Z" fill={e.accent} />
  </>,
  e => <>
    <Path d="M0 0C26 2 36 14 38 38C14 36 2 26 0 0Z" fill={e.traç} />
    <Path d="M7 7C22 9 29 16 31 31C16 29 9 22 7 7Z" fill={e.accent} />
    <Circle cx={41} cy={6} r={4} fill={e.traç} />
    <Circle cx={6} cy={41} r={4} fill={e.traç} />
  </>,
  e => <>
    <Path d="M0 0H40L0 40Z" fill={e.traç} />
    <Path d="M0 0H26L0 26Z" fill={e.accent} />
    <Path d="M0 0H13L0 13Z" fill={e.fons} />
  </>,
  e => <>
    <Path d="M0 27A27 27 0 0 0 27 0H36A36 36 0 0 1 0 36Z" fill={e.traç} />
    <Path d="M0 0H12V6A6 6 0 0 1 6 12H0Z" fill={e.traç} />
    <Path d="M50 14C42 18 42 26 50 30Z" fill={e.accent} />
    <Path d="M14 50C18 42 26 42 30 50Z" fill={e.accent} />
  </>,
]

// Motius centrals (un quart, es gira amb la resta)
const CENTRES: ((e: Esmalt) => React.ReactNode)[] = [
  e => <Path d="M50 50C36 44 34 32 50 20C66 32 64 44 50 50Z" fill={e.traç} />,
  e => <>
    <Path d="M50 50L30 42L26 26L42 30Z" fill={e.traç} />
    <Path d="M50 50C46 40 46 34 50 28C54 34 54 40 50 50Z" fill={e.accent} />
  </>,
  e => <>
    <Path d="M50 50C32 50 26 40 28 28C40 26 50 32 50 50Z" fill={e.traç} />
    <Path d="M46 46C38 45 34 40 34 34C40 34 45 38 46 46Z" fill={e.accent} />
  </>,
]

function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return (h ^ (h >>> 13)) >>> 0
}

function disseny(llavor: string) {
  const h = hash(llavor)
  return {
    e: ESMALTS[h % ESMALTS.length],
    canto: CANTONS[(h >>> 4) % CANTONS.length],
    centre: CENTRES[(h >>> 8) % CENTRES.length],
  }
}

const GIRS = [0, 90, 180, 270]

function Dibuix({ llavor, sensCentre = false }: { llavor: string; sensCentre?: boolean }) {
  const { e, canto, centre } = disseny(llavor)
  return (
    <>
      <Rect width={100} height={100} fill={e.fons} />
      {GIRS.map(g => (
        <G key={g} transform={`rotate(${g} 50 50)`}>
          {canto(e)}
          {!sensCentre && centre(e)}
        </G>
      ))}
    </>
  )
}

interface RajolaProps {
  llavor: string
  size?: number
  /** Icona al medalló central */
  icona?: IconName
  /** Dibuix al medalló en lloc d'una icona */
  dins?: React.ReactNode
  style?: StyleProp<ViewStyle>
}

export const Rajola = memo(function Rajola({ llavor, size = 48, icona, dins, style }: RajolaProps) {
  const { e } = disseny(llavor)
  const medallo = size * (dins ? 0.72 : 0.62)
  return (
    <View style={[{ width: size, height: size, borderRadius: Math.max(3, size * 0.07) }, styles.rajola, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Dibuix llavor={llavor} sensCentre={!!(icona || dins)} />
      </Svg>
      {(icona || dins) && (
        <View style={[StyleSheet.absoluteFill, styles.centre]}>
          <View style={[styles.centre, {
            width: medallo, height: medallo, borderRadius: medallo / 2, backgroundColor: dins ? colors.white : e.centre,
            borderWidth: Math.max(1.5, size * 0.035), borderColor: dins ? e.accent : e.fons === e.centre ? e.accent : e.fons,
          }]}>
            {dins ?? <Icon name={icona!} size={medallo * 0.58} color={colors.white} />}
          </View>
        </View>
      )}
    </View>
  )
})

/** Pany de paret enrajolat: omple el contenidor. */
export const Enrajolat = memo(function Enrajolat({ llavor, mida = 56, style }: { llavor: string; mida?: number; style?: StyleProp<ViewStyle> }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const escala = useMemo(() => mida / 100, [mida])
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, style]} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id} width={mida} height={mida} patternUnits="userSpaceOnUse">
            <G transform={`scale(${escala})`}>
              <Dibuix llavor={llavor} />
              <Rect width={100} height={100} fill="none" stroke={colors.primary[900]} strokeOpacity={0.16} strokeWidth={1.5} />
            </G>
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  )
})

/** Sanefa: una sola filera de rajoles. */
export function Sanefa({ llavor = 'LaColla', mida = 24, style }: { llavor?: string; mida?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: mida, overflow: 'hidden' }, style]}><Enrajolat llavor={llavor} mida={mida} /></View>
}

const styles = StyleSheet.create({
  rajola: { overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(12,27,69,0.18)' },
  centre: { justifyContent: 'center', alignItems: 'center' },
})
