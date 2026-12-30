import { Alert } from 'react-native'
import i18n from '@/lib/i18n'
import { supabase } from '@/lib/supabase'
import { diaLocal } from '@/lib/temps'

export interface Torn { id: string; data_inici: string; data_fi: string; estat: string; torn_membres: { user_id: string; profiles: { nom: string; avatar_url: string | null } | null }[] }
/** Qui té `torn_id` demana canviar-lo per `amb_id` */
export interface CanviTorn { id: string; torn_id: string; amb_id: string; demanat_per: string; profiles: { nom: string } | null }
export interface GrupTorn { clau: string; color: string; noms: string }

/** Un color per grup, que es distingixen entre ells i amb el text blanc damunt */
export const COLORS_TORN = ['#B45309', '#0F766E', '#7C3AED', '#BE185D', '#4D7C0F', '#0369A1', '#B91C1C', '#475569']

const clauDe = (ids: string[]) => [...new Set(ids)].sort().join()
export const clauTorn = (x: Torn) => clauDe(x.torn_membres.map(m => m.user_id))
export const nomsTorn = (x: Torn) => x.torn_membres.map(m => (m.profiles?.nom ?? '?').split(' ')[0]).join(', ')

/** Els grups que ixen en estos torns, en l'ordre de la rotació. El color no canvia encara que es mire un altre mes. */
export function grupsDeTorns(torns: Torn[], config: { membres: string[] }[]): Map<string, GrupTorn> {
  const ordre = config.map(g => clauDe(g.membres))
  const claus = [...new Set(torns.map(clauTorn))]
  // Grups d'una rotació anterior: després dels d'ara
  ordre.push(...claus.filter(c => !ordre.includes(c)).sort())
  return new Map(ordre.filter(c => claus.includes(c)).map(c => [c, { clau: c, color: COLORS_TORN[ordre.indexOf(c) % COLORS_TORN.length], noms: nomsTorn(torns.find(x => clauTorn(x) === c)!) }]))
}

export const tornFet = (x: Torn) => x.estat === 'fet'
/** Un torn que encara no ha començat no es pot haver fet */
export const tornComençat = (x: Torn) => x.data_inici <= diaLocal(new Date())
export const tornPassat = (x: Torn) => x.data_fi < diaLocal(new Date())
export const tornAra = (x: Torn) => { const avui = diaLocal(new Date()); return x.data_inici <= avui && x.data_fi >= avui }

/** Marca un torn com a fet, o el torna a deixar pendent. */
export async function marcaTorn(id: string, fet: boolean) {
  const { data, error } = await supabase.from('torns_neteja').update({ estat: fet ? 'fet' : 'pendent' }).eq('id', id).select('id')
  if (error || !data?.length) { Alert.alert(i18n.t('common.error'), error?.message ?? i18n.t('torns.error')); return false }
  return true
}
