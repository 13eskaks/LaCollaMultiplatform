import { supabase } from '@/lib/supabase'

export interface Despesa { id: string; titol?: string; import: number; pagador_id: string; data: string; xat_id: string | null; parts: { user_id: string; pes: number }[] }
export interface Liquidacio { id?: string; pagador_id: string; receptor_id: string; import: number; despesa_id: string | null }
/** `regal`: la despesa del regal a què correspon; els regals es paguen a banda */
export interface Pagament { from: string; to: string; amount: number; regal?: Despesa }

export const euros = (n: number) => `${n.toFixed(2).replace(/[.,]00$/, '').replace('.', ',')} €`
/** «12,5» → 12.5; null si no és un import */
export const llegeixEuros = (s: string) => {
  const n = Math.round(parseFloat(s.replace(/\s|€/g, '').replace(',', '.')) * 100) / 100
  return n > 0 && n < 100000 ? n : null
}

/** Positiu: li deuen. Negatiu: deu. */
export function balanços(despeses: Despesa[], liquidacions: Liquidacio[]): Record<string, number> {
  const bal: Record<string, number> = {}
  const suma = (id: string, n: number) => { bal[id] = (bal[id] ?? 0) + n }
  for (const d of despeses) {
    const total = d.parts.reduce((s, p) => s + p.pes, 0)
    if (!total) continue
    for (const p of d.parts) {
      if (p.user_id === d.pagador_id) continue
      const quota = (d.import * p.pes) / total
      suma(d.pagador_id, quota); suma(p.user_id, -quota)
    }
  }
  for (const l of liquidacions) { suma(l.pagador_id, l.import); suma(l.receptor_id, -l.import) }
  return bal
}

/** Els mínims pagaments per a quedar en paus */
function minims(bal: Record<string, number>): Pagament[] {
  const cobren = Object.entries(bal).filter(([, n]) => n > 0.005).map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n)
  const deuen = Object.entries(bal).filter(([, n]) => n < -0.005).map(([id, n]) => ({ id, n: -n })).sort((a, b) => b.n - a.n)
  const res: Pagament[] = []
  for (let i = 0, j = 0; i < cobren.length && j < deuen.length;) {
    const amount = Math.min(cobren[i].n, deuen[j].n)
    if (amount > 0.005) res.push({ from: deuen[j].id, to: cobren[i].id, amount })
    cobren[i].n -= amount; deuen[j].n -= amount
    if (cobren[i].n < 0.005) i++
    if (deuen[j].n < 0.005) j++
  }
  return res
}

const delRegal = (d: Despesa, liquidacions: Liquidacio[]) =>
  minims(balanços([d], liquidacions.filter(l => l.despesa_id === d.id))).map(p => ({ ...p, regal: d }))

/** Tot el que falta per pagar. Cada regal va a banda: qui fa anys no el veu, i barrejat li canviaria els comptes. */
export const pagaments = (despeses: Despesa[], liquidacions: Liquidacio[]): Pagament[] => [
  ...despeses.filter(d => d.xat_id).flatMap(d => delRegal(d, liquidacions)),
  ...minims(balanços(despeses.filter(d => !d.xat_id), liquidacions.filter(l => !l.despesa_id))),
]

export const marcaPagat = (collaId: string, p: Pagament) => supabase.from('liquidacions_tricount').insert({
  colla_id: collaId, pagador_id: p.from, receptor_id: p.to, import: Math.round(p.amount * 100) / 100, despesa_id: p.regal?.id ?? null,
})
