import { supabase } from '@/lib/supabase'
import { diaLocal, idiomaData } from '@/lib/temps'

export interface Aniversari { user_id: string; nom: string; avatar_url: string | null; aniversari: string }

/** '03-14' → «14 de març» */
export const textAniversari = (md: string) => new Date(2024, Number(md.slice(0, 2)) - 1, Number(md.slice(3))).toLocaleDateString(idiomaData(), { day: 'numeric', month: 'long' })

/** El dia que cau eixe any; el 29 de febrer, el 28 quan no toca. */
export const diaEnAny = (md: string, any: number) => {
  const m = Number(md.slice(0, 2)) - 1
  return diaLocal(new Date(any, m, Math.min(Number(md.slice(3)), new Date(any, m + 1, 0).getDate())))
}

export async function carregaAniversaris(collaId: string): Promise<Aniversari[] | null> {
  const { data, error } = await supabase.from('colla_membres').select('user_id, profiles!inner(nom, cognoms, sobrenom, avatar_url, aniversari)')
    .eq('colla_id', collaId).eq('estat', 'actiu').not('profiles.aniversari', 'is', null)
  if (error) return null
  return (data as any[]).map(m => ({ user_id: m.user_id, nom: m.profiles.sobrenom || m.profiles.nom, avatar_url: m.profiles.avatar_url, aniversari: m.profiles.aniversari }))
}
