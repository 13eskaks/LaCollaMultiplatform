'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Acces } from '@/components/Acces'
import { createClient } from '@/lib/supabase/client'

function Redireccio() {
  const [errada, setErrada] = useState<string | null>(null)
  const searchParams = useSearchParams()
  const router = useRouter()
  const collaId = searchParams.get('id')

  useEffect(() => {
    async function handleRedirect() {
      if (!collaId) {
        router.replace('/')
        return
      }

      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.replace(`/auth/login?redirect=${encodeURIComponent(`/colla-redirect?id=${collaId}`)}`)
        return
      }

      // Check if already a member
      const { data: existing } = await supabase
        .from('colla_membres')
        .select('id, estat')
        .eq('colla_id', collaId)
        .eq('user_id', user.id)
        .maybeSingle()

      if (existing) {
        if (existing.estat === 'pendent') {
          router.replace(`/solicitud-pending?colla=${collaId}`)
        } else {
          // Already a member — show colla page
          const { data: colla } = await supabase
            .from('colles')
            .select('slug')
            .eq('id', collaId)
            .single()
          router.replace(colla?.slug ? `/colla/${colla.slug}` : '/')
        }
        return
      }

      // Insert pending membership
      const { error } = await supabase.from('colla_membres').insert({
        colla_id: collaId,
        user_id: user.id,
        estat: 'pendent',
        rol: 'membre',
      })
      if (error) {
        setErrada(error.message)
        return
      }

      router.replace(`/solicitud-pending?colla=${collaId}`)
    }

    handleRedirect()
  }, [collaId])

  return (
    <Acces titol={errada ? "No s'ha pogut enviar" : 'Un moment…'} sub={errada ?? 'Enviant la teua sol·licitud'}>
      {errada && <button className="boto" onClick={() => window.location.reload()}>Tornar-ho a provar</button>}
    </Acces>
  )
}

export default function CollaRedirectPage() {
  return <Suspense><Redireccio /></Suspense>
}
