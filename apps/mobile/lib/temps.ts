import i18n from '@/lib/i18n'

export function idiomaData(): string {
  return ({ ca: 'ca-ES', es: 'es-ES', en: 'en-GB' } as Record<string, string>)[i18n.language] ?? 'ca-ES'
}

export function tempsRelatiu(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return i18n.t('temps.ara')
  if (mins < 60) return i18n.t('temps.min', { n: mins })
  const h = Math.floor(mins / 60)
  if (h < 24) return i18n.t('temps.hores', { n: h })
  const d = Math.floor(h / 24)
  if (d === 1) return i18n.t('temps.ahir')
  if (d < 7) return i18n.t('temps.dies', { n: d })
  return new Date(iso).toLocaleDateString(idiomaData(), { day: 'numeric', month: 'short' })
}

export function hora(iso: string): string {
  return new Date(iso).toLocaleTimeString(idiomaData(), { hour: '2-digit', minute: '2-digit' })
}

/** Per a llistes de xats: l'hora si és d'avui, si no el dia. */
export function horaODia(iso: string): string {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString()
    ? hora(iso)
    : d.toLocaleDateString(idiomaData(), { day: 'numeric', month: 'short' })
}

/** «Avui», «Ahir» o «dissabte, 14 de juny» */
export function nomDelDia(iso: string): string {
  const d = new Date(iso)
  const avui = new Date()
  if (d.toDateString() === avui.toDateString()) return i18n.t('temps.avui')
  avui.setDate(avui.getDate() - 1)
  if (d.toDateString() === avui.toDateString()) return i18n.t('temps.ahirMaj')
  return d.toLocaleDateString(idiomaData(), { weekday: 'long', day: 'numeric', month: 'long' })
}

/** AAAA-MM-DD en hora local (toISOString() el dona en UTC i pot caure en el dia anterior) */
export function diaLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
