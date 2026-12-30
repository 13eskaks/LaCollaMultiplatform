import { Platform } from 'react-native'

/** Enllaç per a convidar a una colla. A la web, l'adreça on està publicada de veritat. */
export const enllacColla = (id: string) => Platform.OS === 'web'
  ? `${window.location.origin}${process.env.EXPO_BASE_URL ?? ''}/colla/${id}`
  : `https://lacolla.app/colla/${id}`
