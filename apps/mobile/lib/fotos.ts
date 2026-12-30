import { Platform } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { retalla } from '@/components/ui/Retall'

export interface Foto { uri: string; mime?: string }

/**
 * Tria una foto de la galeria i, si es demana una proporció, deixa enquadrar-la.
 * Al mòbil retalla el sistema; al navegador, la nostra pantalla.
 */
export async function triaFoto({ aspecte, rodona }: { aspecte?: [number, number]; rodona?: boolean } = {}): Promise<Foto | null> {
  const web = Platform.OS === 'web'
  const tria = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: !web && !!aspecte, aspect: aspecte })
  const a = tria.canceled ? null : tria.assets[0]
  if (!a) return null
  const foto = { uri: a.uri, mime: a.mimeType }
  return web && aspecte ? retalla({ uri: foto.uri, aspecte, rodona }) : foto
}

export async function triaFotos(maxim = 12): Promise<Foto[]> {
  const tria = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsMultipleSelection: true, selectionLimit: maxim })
  return tria.canceled ? [] : tria.assets.slice(0, maxim).map(a => ({ uri: a.uri, mime: a.mimeType }))
}
