import { Platform } from 'react-native'

/** OpenStreetMap demana identificar-se; el navegador ja ho fa sol i no deixa canviar-ho. */
export const CAPS = Platform.OS === 'web' ? undefined : { headers: { 'User-Agent': 'LaCollaApp/1.0' } }
