import Link from 'next/link'
import { Enrajolat, Marca } from './Rajola'

/** Marc comú de les pantalles de compte: paret de rajola i formulari. */
export function Acces({ titol, sub, children }: { titol: string; sub?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen md:grid-cols-[2fr_3fr]">
      <div className="relative h-28 overflow-hidden md:h-auto"><Enrajolat llavor="Marca 41" mida={96} /></div>
      <div className="flex justify-center px-5 py-10 md:items-center">
        <div className="w-full max-w-md">
          <Link href="/" className="inline-block"><Marca /></Link>
          <h1 className="mt-10 text-4xl">{titol}</h1>
          {sub && <p className="mb-8 mt-3 text-gray-500">{sub}</p>}
          {children}
        </div>
      </div>
    </main>
  )
}
