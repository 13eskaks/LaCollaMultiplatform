import { Platform } from 'react-native'

/** Arrel de l'app a internet, acabada en barra. A la web, on està publicada de veritat. */
export const ARREL = Platform.OS === 'web' && typeof window !== 'undefined'
  ? `${window.location.origin}${process.env.EXPO_BASE_URL ?? ''}/`
  : 'https://13eskaks.github.io/LaCollaMultiplatform/'

/** Enllaç per a convidar a una colla */
export const enllacColla = (id: string) => `${ARREL}colla/${id}`
