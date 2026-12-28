'use client'

import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

function Login() {
  const noAutoritzat = useSearchParams().get('error') === 'unauthorized'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(noAutoritzat ? 'Este compte no té permís d\'administració.' : null)
  const [loading, setLoading] = useState(false)

  async function entra(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const { error } = await createClient().auth.signInWithPassword({ email, password })
    if (error) {
      setError('El correu o la contrasenya no són correctes.')
      setLoading(false)
    } else {
      window.location.href = '/dashboard'
    }
  }

  return (
    <div className="fixed inset-0 overflow-auto bg-gray-50 px-5">
    <form onSubmit={entra} className="mx-auto mt-24 max-w-sm space-y-5">
      <h1 className="text-4xl">Administració</h1>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-red-700">{error}</p>}
      <div>
        <label htmlFor="email" className="etiqueta">Correu</label>
        <input id="email" type="email" autoComplete="email" required className="camp" value={email} onChange={e => setEmail(e.target.value)} />
      </div>
      <div>
        <label htmlFor="password" className="etiqueta">Contrasenya</label>
        <input id="password" type="password" autoComplete="current-password" required className="camp" value={password} onChange={e => setPassword(e.target.value)} />
      </div>
      <button className="boto w-full" disabled={loading}>{loading ? 'Entrant…' : 'Entrar'}</button>
    </form>
    </div>
  )
}

export default function LoginPage() {
  return <Suspense><Login /></Suspense>
}
