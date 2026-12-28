'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Acces } from '@/components/Acces'
import { createClient } from '@/lib/supabase/client'

function Registre() {
  const searchParams = useSearchParams()
  const collaId = searchParams.get('colla')

  const [nom, setNom] = useState('')
  const [cognoms, setCognoms] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const supabase = createClient()

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('La contrasenya ha de tenir almenys 8 caràcters')
      return
    }
    setLoading(true)

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          nom,
          cognoms,
          colla_id_pendent: collaId,
        },
        emailRedirectTo: collaId
          ? `${window.location.origin}/auth/callback?colla=${collaId}`
          : `${window.location.origin}/auth/callback`,
      },
    })

    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      setDone(true)
    }
  }

  if (done) {
    return (
      <Acces titol="Mira el correu" sub={<>T'hem enviat un enllaç a <strong className="text-gray-900">{email}</strong>. Obri'l per a activar el compte.</>}>
        <Link href="/" className="font-semibold text-blue-600 hover:underline">Tornar a l'inici</Link>
      </Acces>
    )
  }

  return (
    <Acces
      titol={collaId ? 'Demana entrar a la colla' : 'Crea el teu compte'}
      sub={collaId ? 'La comissió rebrà la teua sol·licitud.' : 'Un compte per a totes les teues colles.'}
    >
        <form onSubmit={handleRegister} className="space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-100 text-red-700 text-sm px-4 py-3 rounded-xl">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="camp-1" className="etiqueta">Nom *</label>
              <input
              id="camp-1"
                required
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                className="camp"
                placeholder="Maria"
              />
            </div>
            <div>
              <label htmlFor="camp-2" className="etiqueta">Cognoms</label>
              <input
              id="camp-2"
                value={cognoms}
                onChange={(e) => setCognoms(e.target.value)}
                className="camp"
                placeholder="García"
              />
            </div>
          </div>

          <div>
            <label htmlFor="camp-3" className="etiqueta">Email *</label>
            <input
              id="camp-3"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="camp"
              placeholder="tu@email.com"
            />
          </div>

          <div>
            <label htmlFor="camp-4" className="etiqueta">Contrasenya *</label>
            <input
              id="camp-4"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="camp"
              placeholder="Mínim 8 caràcters"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="boto w-full"
          >
            {loading ? 'Creant compte...' : collaId ? 'Sol·licitar accés' : 'Crear compte gratuït'}
          </button>

          <p className="text-sm text-gray-500">
            En registrar-te acceptes els nostres{' '}
            <Link href="/legal/termes" className="underline">Termes d'ús</Link>
            {' '}i la{' '}
            <Link href="/legal/privacitat" className="underline">Política de privacitat</Link>.
          </p>
        </form>
        <p className="mt-6 text-gray-500">
          Ja tens compte?{' '}
          <Link href="/auth/login" className="font-semibold text-blue-600 hover:underline">Entra ací</Link>
        </p>
    </Acces>
  )
}

export default function RegisterPage() {
  return <Suspense><Registre /></Suspense>
}
