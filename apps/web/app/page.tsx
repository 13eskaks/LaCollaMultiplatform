import Image from 'next/image'
import Link from 'next/link'
import { Enrajolat, Marca, Rajola } from '@/components/Rajola'

const GRUPS = [
  { nom: 'Colla Sports', nota: 'Partidet contra La Barraca', tipus: 'Xat de l\'event' },
  { nom: 'Menjars', nota: 'Qui porta l\'arròs?', tipus: 'Subxat' },
  { nom: 'Pel·lis i sèries', nota: 'Recomanacions de gener', tipus: 'Subxat' },
]

const EINES = [
  ['Agenda', 'Actes, partits i sopars, amb qui ve i qui porta cotxe.'],
  ['Votacions', 'Preguntes de sí o no o amb opcions, i el resultat a la vista.'],
  ['Caixa i quotes', 'Què ha entrat, què ha eixit i qui falta per pagar.'],
  ['Tricount', 'Comptes a mitges sense discutir.'],
  ['Torns de neteja', 'La rotació del casal, repartida per setmanes.'],
  ['Membres', 'Qui és qui, amb la junta i les sol·licituds noves.'],
  ['Fotos', 'Un àlbum per a cada festa.'],
  ['Actes', 'Les reunions, per escrit i a mà.'],
]

const PLANS = [
  {
    nom: 'Bàsic', preu: 'Gratuït', periode: '', sub: 'Per a colles que comencen',
    inclou: ['Fins a 30 membres', 'Events i assistència', 'Anuncis interns', 'Fòrum bàsic'],
    accio: 'Crear la colla', href: '/auth/register',
  },
  {
    nom: 'Colla Pro', preu: 'Des de 9,99 €', periode: 'al mes', sub: 'Per a colles actives',
    inclou: ['Membres il·limitats', 'Tots els mòduls', 'Votacions avançades', 'Galeria il·limitada', 'Suport prioritari'],
    accio: 'Provar 30 dies gratis', href: '/auth/register?pla=pro',
  },
]

function Mobil({ src, alt, prioritat = false, className = '' }: { src: string; alt: string; prioritat?: boolean; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-[36px] border-[7px] border-gray-900 bg-gray-900 shadow-2xl shadow-blue-900/30 ${className}`}>
      <Image src={src} alt={alt} width={780} height={1688} priority={prioritat} sizes="300px" className="rounded-[28px]" />
    </div>
  )
}

export default function LandingPage() {
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="LaColla, inici"><Marca /></Link>
          <nav className="flex items-center gap-1 font-semibold text-gray-700">
            <a href="#grups" className="hidden px-3 py-2 hover:text-blue-600 md:block">Grups</a>
            <a href="#eines" className="hidden px-3 py-2 hover:text-blue-600 md:block">Eines</a>
            <a href="#preus" className="hidden px-3 py-2 hover:text-blue-600 md:block">Preus</a>
            <Link href="/auth/login" className="rounded-lg px-4 py-2.5 text-blue-600 hover:bg-blue-50">Entrar</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="grid border-b border-gray-200 lg:min-h-[680px] lg:grid-cols-2">
          <div className="flex items-center px-5 py-16 lg:justify-end lg:py-24 lg:pr-16">
            <div className="w-full lg:max-w-[30.75rem]">
              <h1 className="text-[clamp(3rem,7vw,5.25rem)] leading-[1.02] tracking-[-0.015em]">Tota la colla, cada cosa al seu lloc</h1>
              <p className="mt-6 max-w-[30rem] text-xl leading-relaxed text-gray-600">
                Un grup per als partits, un altre per als sopars, i un xat a banda per a cada pla. Qui no hi va, ni se n'assabenta.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link href="/auth/register" className="boto">Crear la colla</Link>
                <a href="#grups" className="boto-linia">Com funciona</a>
              </div>
            </div>
          </div>
          <div className="relative flex min-h-[560px] items-center justify-center overflow-hidden py-14">
            <Enrajolat llavor="Marca 41" mida={132} />
            <Mobil src="/app-inici.png" alt="Pantalla d'inici de LaColla amb els pròxims plans de la colla" prioritat className="relative w-[272px]" />
          </div>
        </section>

        <section id="grups" className="mx-auto grid max-w-6xl scroll-mt-16 items-center gap-14 px-5 py-24 lg:grid-cols-[1fr_auto]">
          <div className="max-w-xl">
            <h2 className="text-5xl leading-tight">Parla del partit sense despertar a tots</h2>
            <p className="mt-5 text-lg leading-relaxed text-gray-600">
              Cada tema té el seu grup, només per a la colla o obert a tothom. I dins, cada event obri el seu propi xat: només avisa a qui el segueix.
            </p>
            <ul className="mt-10 divide-y divide-gray-200 border-y border-gray-200">
              {GRUPS.map(g => (
                <li key={g.nom} className="flex items-center gap-4 py-4">
                  <Rajola llavor={g.nom} className="h-14 w-14 shrink-0 rounded" />
                  <span>
                    <span className="block text-lg font-semibold">{g.nom}</span>
                    <span className="text-gray-500">{g.tipus}: {g.nota}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mx-auto flex items-start">
            <Mobil src="/app-grup.png" alt="El grup Colla Sports amb els seus xats" className="w-[230px] sm:w-[264px]" />
            <Mobil src="/app-xat.png" alt="El xat d'un partit dins del grup" className="-ml-16 mt-16 hidden w-[264px] sm:block" />
          </div>
        </section>

        <section id="eines" className="scroll-mt-16 border-y border-gray-200 bg-gray-50">
          <div className="mx-auto max-w-6xl px-5 py-24">
            <h2 className="max-w-xl text-5xl leading-tight">I la faena del casal, també</h2>
            <dl className="mt-12 grid gap-x-12 sm:grid-cols-2 lg:grid-cols-4">
              {EINES.map(([nom, que]) => (
                <div key={nom} className="border-t border-gray-300 pb-9 pt-4">
                  <dt className="text-lg font-semibold">{nom}</dt>
                  <dd className="mt-1.5 leading-relaxed text-gray-600">{que}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="preus" className="mx-auto max-w-6xl scroll-mt-16 px-5 py-24">
          <h2 className="text-5xl leading-tight">Preus</h2>
          <div className="mt-10 grid overflow-hidden rounded-2xl border border-gray-200 md:grid-cols-2">
            {PLANS.map((p, i) => (
              <div key={p.nom} className={`flex flex-col p-8 md:p-10 ${i ? 'bg-blue-600 text-white' : ''}`}>
                <h3 className="text-xl font-semibold">{p.nom}</h3>
                <p className={i ? 'text-blue-100' : 'text-gray-500'}>{p.sub}</p>
                <p className="mt-6 font-titol text-4xl">{p.preu} <span className="font-sans text-base">{p.periode}</span></p>
                <ul className={`mb-9 mt-6 space-y-2 ${i ? 'text-blue-50' : 'text-gray-600'}`}>
                  {p.inclou.map(x => <li key={x}>{x}</li>)}
                </ul>
                <Link href={p.href} className={`mt-auto ${i ? 'boto !bg-white !text-blue-600 hover:!bg-blue-50' : 'boto-linia'}`}>{p.accio}</Link>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="bg-blue-900 text-blue-100">
        <div className="relative h-16 overflow-hidden"><Enrajolat llavor="Marca 41" mida={64} /></div>
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-12 md:flex-row md:items-center md:justify-between">
          <Marca clar />
          <nav className="flex flex-wrap gap-6">
            <Link href="/legal/privacitat" className="hover:text-white">Privacitat</Link>
            <Link href="/legal/termes" className="hover:text-white">Termes d'ús</Link>
            <a href="mailto:hola@lacolla.app" className="hover:text-white">Contacte</a>
          </nav>
          <p className="text-sm">© {new Date().getFullYear()} LaColla</p>
        </div>
      </footer>
    </>
  )
}
