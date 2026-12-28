import { memo } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { colors } from '@/theme'
import { ICONS, type IconName } from './icons.data'

export type { IconName }
export const esIcona = (nom?: string | null): nom is IconName => !!nom && nom in ICONS

interface IconProps {
  name: IconName
  size?: number
  color?: string
  style?: StyleProp<ViewStyle>
}

export const Icon = memo(function Icon({ name, size = 20, color = colors.gray[700], style }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256" fill={color} style={style}>
      {ICONS[name].map(([d, opacitat], i) => <Path key={i} d={d} fill={color} fillOpacity={opacitat} />)}
    </Svg>
  )
})
