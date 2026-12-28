import Link from 'next/link'
import { Acces } from '@/components/Acces'
import { createClient } from '@/lib/supabase/server'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Sol·licitud enviada · LaColla',
}

interface Props {
  searchParams: { colla?: string }
}

export default async function SolicitudPendingPage({ searchParams }: Props) {
  const collaId = searchParams.colla
  let collaNom: string | null = null

  if (collaId) {
    const supabase = createClient()
    const { data } = await supabase
      .from('colles')
      .select('nom')
      .eq('id', collaId)
      .single()
    collaNom = data?.nom ?? null
  }

  return (
    <Acces
      titol="Sol·licitud enviada"
      sub={<>{collaNom ? <strong className="text-gray-900">{collaNom}</strong> : 'La colla'} ja té la teua petició. Quan la comissió l'aprove, hi podràs entrar des de l'app.</>}
    >
      <div className="flex flex-col gap-3">
        <a href="https://apps.apple.com/app/lacolla" className="boto">Baixar per a iPhone</a>
        <a href="https://play.google.com/store/apps/details?id=app.lacolla" className="boto-linia">Baixar per a Android</a>
        <Link href="/" className="mt-3 font-semibold text-blue-600 hover:underline">Tornar a l'inici</Link>
      </div>
    </Acces>
  )
}
