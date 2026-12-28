import { Platform } from 'react-native'
import { colors } from './colors'

const shadow = (elevation: number, opacity: number, radius: number, offsetY: number) =>
  Platform.select({
    ios: { shadowColor: colors.primary[900], shadowOpacity: opacity, shadowRadius: radius, shadowOffset: { width: 0, height: offsetY } },
    android: { elevation, shadowColor: colors.primary[900] },
    default: { boxShadow: `0px ${offsetY}px ${radius}px rgba(12, 27, 69, ${opacity})` },
  })

// Només per al que flota de veritat: botó flotant, fulls inferiors, avisos.
export const shadows = {
  md: shadow(6,  0.10, 14, 4),
  lg: shadow(12, 0.18, 24, 8),
} as const

// Les targetes no floten: es dibuixen amb una junta fina, com les rajoles.
export const surfaces = {
  card: { borderWidth: 1, borderColor: colors.gray[200] },
} as const
