import { create } from 'zustand'
import AsyncStorage from '@react-native-async-storage/async-storage'

const PREFIX = 'cache:'
const TTL = 30_000

type Entrada = { v: unknown; ts: number }

interface DataCacheState {
  _d: Record<string, Entrada>
  hydrate(): Promise<void>
  get<T = unknown>(key: string): T | undefined
  /** Cert si les dades són prou recents per a no tornar-les a demanar */
  fresh(key: string, ttl?: number): boolean
  put(key: string, value: unknown): void
  bust(...keys: string[]): void
  clear(): Promise<void>
}

/** Últimes dades vistes de cada pantalla, també en disc: en obrir l'app es pinten a l'instant. */
export const useDataCache = create<DataCacheState>((set, get) => ({
  _d: {},

  async hydrate() {
    try {
      const keys = (await AsyncStorage.getAllKeys()).filter(k => k.startsWith(PREFIX))
      const disc: Record<string, Entrada> = {}
      for (const [k, raw] of await AsyncStorage.multiGet(keys)) {
        // ts 0: es pinta, però sempre es refresca
        if (raw) disc[k.slice(PREFIX.length)] = { v: JSON.parse(raw), ts: 0 }
      }
      set(s => ({ _d: { ...disc, ...s._d } }))
    } catch { /* sense cau es carrega de la xarxa i ja està */ }
  },

  get: <T,>(key: string) => get()._d[key]?.v as T | undefined,

  fresh(key, ttl = TTL) {
    const e = get()._d[key]
    return !!e && Date.now() - e.ts < ttl
  },

  put(key, value) {
    set(s => ({ _d: { ...s._d, [key]: { v: value, ts: Date.now() } } }))
    AsyncStorage.setItem(PREFIX + key, JSON.stringify(value)).catch(() => {})
  },

  bust(...keys) {
    set(s => {
      const d = { ...s._d }
      for (const k of keys) if (d[k]) d[k] = { ...d[k], ts: 0 }
      return { _d: d }
    })
  },

  // En tancar sessió: el següent usuari del mòbil no ha de veure res de l'anterior
  async clear() {
    set({ _d: {} })
    try {
      const keys = (await AsyncStorage.getAllKeys()).filter(k => k.startsWith(PREFIX))
      await AsyncStorage.multiRemove(keys)
    } catch { /* res */ }
  },
}))
