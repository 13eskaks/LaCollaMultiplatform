import { Platform } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { retalla } from '@/components/ui/Retall'

export interface Foto {
  uri: string; mime?: string
  /** Ample entre alt, com ha quedat */
  prop?: number
  /** La foto sense retallar, per si es vol tornar a enquadrar */
  orig?: string
}

const web = Platform.OS === 'web'
/** Al mòbil, el sistema només retalla en triar la foto. */
export const POT_RETALLAR = web

/** Obri la pantalla de retallar amb una foto que ja teníem. */
export async function retallaFoto(uri: string): Promise<Foto | null> {
  // Amb un paràmetre de més, el navegador no reutilitza la còpia que no deixa llegir
  const r = await retalla({ uri: /^http/.test(uri) ? `${uri}${uri.includes('?') ? '&' : '?'}retall=1` : uri })
  return r && { ...r, uri: r.uri.replace(/[?&]retall=1$/, ''), orig: uri }
}

/**
 * Tria una foto de la galeria i deixa enquadrar-la: amb una proporció fixa si se'n
 * demana una, o amb la forma que es vulga. Al mòbil retalla el sistema (l'iPhone només
 * sap fer-ho en quadrat, així que sense proporció no ho demanem); al navegador, nosaltres.
 */
export async function triaFoto({ aspecte, rodona }: { aspecte?: [number, number]; rodona?: boolean } = {}): Promise<Foto | null> {
  const tria = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: !web && (!!aspecte || Platform.OS === 'android'), aspect: aspecte })
  const a = tria.canceled ? null : tria.assets[0]
  if (!a) return null
  const foto: Foto = { uri: a.uri, mime: a.mimeType, prop: a.width && a.height ? a.width / a.height : undefined }
  // Retallar un GIF el deixaria quiet
  if (!web || (!aspecte && a.mimeType === 'image/gif')) return foto
  const r = await retalla({ uri: a.uri, aspecte, rodona })
  return r && { ...foto, ...r, mime: r.mime ?? foto.mime, orig: a.uri }
}

/** Unes quantes de colp. Si només se'n tria una, també es pot enquadrar. */
export async function triaFotos(maxim = 12): Promise<Foto[]> {
  const tria = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsMultipleSelection: true, selectionLimit: maxim })
  if (tria.canceled) return []
  const fotos: Foto[] = tria.assets.slice(0, maxim).map(a => ({ uri: a.uri, mime: a.mimeType }))
  if (!web || fotos.length !== 1 || fotos[0].mime === 'image/gif') return fotos
  const r = await retallaFoto(fotos[0].uri)
  return r ? [{ ...fotos[0], ...r, mime: r.mime ?? fotos[0].mime }] : []
}
