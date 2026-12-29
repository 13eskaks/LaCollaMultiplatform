import { Platform } from 'react-native'
import { supabase } from '@/lib/supabase'

const MIDA_MAX = 15 * 1024 * 1024
const COSTAT_MAX = 2000
const TIPUS: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic',
}

// El navegador dona la foto original de la càmera (5-10 MB): es redueix abans d'enviar-la
async function redueix(foto: Blob): Promise<Blob> {
  if (foto.type === 'image/gif') return foto
  let mapa: ImageBitmap
  try { mapa = await createImageBitmap(foto) } catch { throw new Error('Este tipus de foto no es pot obrir ací. Prova amb una en JPG o PNG.') }
  const escala = Math.min(1, COSTAT_MAX / Math.max(mapa.width, mapa.height))
  if (escala === 1 && foto.size < 600_000) return foto
  const llenç = document.createElement('canvas')
  llenç.width = Math.round(mapa.width * escala); llenç.height = Math.round(mapa.height * escala)
  const pinzell = llenç.getContext('2d')!
  pinzell.fillStyle = '#fff'; pinzell.fillRect(0, 0, llenç.width, llenç.height)
  pinzell.drawImage(mapa, 0, 0, llenç.width, llenç.height)
  return new Promise(resol => llenç.toBlob(b => resol(b ?? foto), 'image/jpeg', 0.85))
}

/** Puja una imatge local a un nom nou i torna la seua URL pública. */
export async function pujaImatge(bucket: string, cami: string, uri: string, mime?: string | null): Promise<string> {
  let dades: ArrayBuffer
  let tipus = mime
  if (Platform.OS === 'web') {
    const foto = await redueix(await (await fetch(uri)).blob())
    dades = await foto.arrayBuffer()
    tipus = foto.type // la uri és un `blob:` sense extensió
  } else {
    // En React Native, pujar un Blob deixa fitxers de 0 bytes
    dades = await (await fetch(uri)).arrayBuffer()
  }
  const mida = dades.byteLength
  if (mida === 0) throw new Error('La imatge està buida')
  if (mida > MIDA_MAX) throw new Error('La imatge pesa massa (màxim 15 MB)')
  const deLaUri = uri.split(/[?#]/)[0].match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase()
  const ext = Object.entries(TIPUS).find(([, m]) => m === tipus)?.[0] ?? (deLaUri && TIPUS[deLaUri] ? deLaUri : 'jpg')
  const path = `${cami}-${Date.now()}${Math.random().toString(36).slice(2, 6)}.${ext}`
  // Sense `upsert`: exigix permís per a llegir i sobreescriure, i el nom ja és únic
  const { error } = await supabase.storage.from(bucket).upload(path, dades, { contentType: TIPUS[ext] })
  if (error) throw error
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}
