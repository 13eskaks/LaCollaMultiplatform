import { Platform } from 'react-native'
import { useDataCache } from '@/stores/dataCache'

/** OpenStreetMap demana identificar-se; el navegador ja ho fa sol i no deixa canviar-ho. */
export const CAPS = Platform.OS === 'web' ? undefined : { headers: { 'User-Agent': 'LaCollaApp/1.0' } }

export interface Punt { lat: number; lon: number }

/** Quilòmetres en línia recta */
export function distancia(a: Punt, b: Punt) {
  const r = Math.PI / 180
  const h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

// Només al navegador: l'app nativa necessitaria expo-location
const geo = Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.geolocation : undefined
export const potUbicar = !!geo

/** On està qui mira. Es queda al mòbil: només servix per a ordenar per distància. */
export const onEstic = () => new Promise<Punt>((ok, ko) =>
  geo ? geo.getCurrentPosition(p => ok({ lat: p.coords.latitude, lon: p.coords.longitude }), ko, { timeout: 10_000, maximumAge: 600_000 }) : ko())

const POBLE = ['city', 'town', 'village', 'municipality', 'hamlet', 'borough', 'suburb', 'quarter', 'neighbourhood', 'city_district']

/** Centre d'un poble pel nom, per a les colles que no han marcat el punt. Es busca una vegada i es guarda. */
export async function puntDelPoble(nom: string): Promise<Punt | null> {
  const clau = `geo_${nom.trim().toLowerCase()}`
  const { get, put } = useDataCache.getState()
  const guardat = get<Punt | null>(clau)
  if (guardat !== undefined) return guardat
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3&countrycodes=es,ad&accept-language=ca&q=${encodeURIComponent(nom)}`, CAPS)
  if (!res.ok) return null
  const lloc = (await res.json()).find((l: any) => POBLE.includes(l.addresstype))
  const punt = lloc ? { lat: +lloc.lat, lon: +lloc.lon } : null
  put(clau, punt)
  return punt
}
