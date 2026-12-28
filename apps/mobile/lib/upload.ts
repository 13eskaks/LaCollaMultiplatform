import { supabase } from '@/lib/supabase'

const MIDA_MAX = 15 * 1024 * 1024
const TIPUS: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic',
}

/**
 * Puja una imatge local i torna la seua URL pública.
 * Es llig com a ArrayBuffer: en React Native, pujar un Blob deixa fitxers de 0 bytes.
 */
export async function pujaImatge(bucket: string, cami: string, uri: string, mime?: string | null): Promise<string> {
  const ext = Object.entries(TIPUS).find(([, m]) => m === mime)?.[0]
    ?? uri.split(/[?#]/)[0].match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase()
    ?? 'jpg'
  const dades = await (await fetch(uri)).arrayBuffer()
  if (dades.byteLength === 0) throw new Error('La imatge està buida')
  if (dades.byteLength > MIDA_MAX) throw new Error('La imatge pesa massa (màxim 15 MB)')
  const path = `${cami}-${Date.now()}.${ext}`
  const { error } = await supabase.storage.from(bucket)
    .upload(path, dades, { contentType: TIPUS[ext] ?? 'image/jpeg', upsert: true })
  if (error) throw error
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}
