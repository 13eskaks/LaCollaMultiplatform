'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Acces } from '@/components/Acces'
import { createClient } from '@/lib/supabase/client'

function Login() {
  const searchParams = useSearchParams()
  const desti = searchParams.get('redirect') ?? '/'
  // Només camins de la mateixa web: res d'enviar la gent a una altra pàgina
  const redirect = /^\/(?![\/\\])/.test(desti) ? desti : '/'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError(error.message === 'Invalid login credentials' ? 'El correu o la contrasenya no són correctes.' : error.message)
      setLoading(false)
    } else {
      window.location.href = redirect
    }
  }

  return (
    <Acces titol="Hola de nou" sub="Entra al teu compte">
        <form onSubmit={handleLogin} className="space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-100 text-red-700 text-sm px-4 py-3 rounded-xl">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="camp-1" className="etiqueta">Email</label>
            <input
              id="camp-1"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="camp"
              placeholder="correu@exemple.com"
            />
          </div>

          <div>
            <label htmlFor="camp-2" className="etiqueta">Contrasenya</label>
            <input
              id="camp-2"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="camp"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="boto w-full"
          >
            {loading ? 'Entrant...' : 'Entrar'}
          </button>
        </form>
        <p className="mt-6 text-gray-500">
          Encara no tens compte?{' '}
          <Link href="/auth/register" className="font-semibold text-blue-600 hover:underline">Crea'n un gratis</Link>
        </p>
    </Acces>
  )
}

export default function LoginPage() {
  return <Suspense><Login /></Suspense>
}
