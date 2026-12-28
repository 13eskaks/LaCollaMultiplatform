import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Image from 'next/image'
import type { Metadata } from 'next'
import { Enrajolat, Marca } from '@/components/Rajola'
import { formatData } from '@lacolla/shared'

interface Props {
  params: { slug: string }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const supabase = createClient()
  const { data: colla } = await supabase
    .from('colles')
    .select('nom, descripcio, portada_url, localitat')
    .eq('slug', params.slug)
    .eq('estat', 'activa')
    .single()

  if (!colla) return { title: 'LaColla' }

  return {
    title: `${colla.nom} · LaColla`,
    description: colla.descripcio ?? `${colla.nom} — ${colla.localitat}`,
    openGraph: {
      title: colla.nom,
      description: colla.descripcio ?? '',
      images: colla.portada_url ? [colla.portada_url] : [],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: colla.nom,
      description: colla.descripcio ?? '',
      images: colla.portada_url ? [colla.portada_url] : [],
    },
  }
}

export default async function CollaLandingPage({ params }: Props) {
  const supabase = createClient()

  // Colla + config
  const { data: colla } = await supabase
    .from('colles')
    .select(`
      *,
      colla_config (
        perfil_public,
        mostrar_events_publics,
        mostrar_fotos_publiques,
        mostrar_anuncis_publics
      )
    `)
    .eq('slug', params.slug)
    .eq('estat', 'activa')
    .single()

  if (!colla || !colla.colla_config?.perfil_public) notFound()

  // Recompte de membres (sense noms per a anònims)
  const { data: numMembres } = await supabase.rpc('get_colla_membres_count', { p_colla_id: colla.id })

  // Events públics
  const { data: events } = colla.colla_config.mostrar_events_publics
    ? await supabase
        .from('events')
        .select('id, titol, data_inici, lloc')
        .eq('colla_id', colla.id)
        .eq('obert_global', true)
        .gte('data_inici', new Date().toISOString())
        .order('data_inici', { ascending: true })
        .limit(4)
    : { data: [] }

  // Fotos públiques
  const { data: fotos } = colla.colla_config.mostrar_fotos_publiques
    ? await supabase
        .from('fotos')
        .select('id, url')
        .eq('colla_id', colla.id)
        .eq('publica', true)
        .order('created_at', { ascending: false })
        .limit(6)
    : { data: [] }

  // Anuncis públics
  const { data: anuncis } = colla.colla_config.mostrar_anuncis_publics
    ? await supabase
        .from('anuncis')
        .select('id, cos, created_at')
        .eq('colla_id', colla.id)
        .eq('public', true)
        .order('fixat', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(3)
    : { data: [] }

  const anysFundada = colla.any_fundacio
    ? new Date().getFullYear() - colla.any_fundacio
    : null

  return (
    <main>
      <div className="relative h-64 overflow-hidden md:h-80">
        {colla.portada_url
          ? <Image src={colla.portada_url} alt="" fill sizes="100vw" className="object-cover" priority />
          : <Enrajolat llavor={colla.nom} mida={96} />}
      </div>

      <div className="mx-auto max-w-2xl px-5 pb-20">
        <header className="border-b border-gray-200 pb-8 pt-8">
          {colla.avatar_url && (
            <Image src={colla.avatar_url} alt="" width={96} height={96} className="relative -mt-20 mb-5 h-24 w-24 rounded-full border-4 border-white object-cover" />
          )}
          <h1 className="text-5xl">{colla.nom}</h1>
          <p className="mt-3 text-gray-500">
            {[colla.localitat, numMembres ? `${numMembres} membres` : null, anysFundada ? `${anysFundada} anys` : null].filter(Boolean).join(' · ')}
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <a href={`/auth/register?colla=${colla.id}`} className="boto">Demanar entrar</a>
            <a href={`/auth/login?redirect=/colla/${params.slug}`} className="boto-linia">Ja en soc membre</a>
          </div>
        </header>

        {(colla.descripcio || colla.web || colla.instagram || colla.facebook) && (
          <section className="mt-10">
            <h2 className="mb-3 text-3xl">Qui som</h2>
            {colla.descripcio && <p className="whitespace-pre-line text-lg leading-relaxed text-gray-600">{colla.descripcio}</p>}
            <p className="mt-4 flex gap-6 font-semibold text-blue-600">
              {colla.web && <a href={colla.web} target="_blank" rel="noopener noreferrer" className="hover:underline">Web</a>}
              {colla.instagram && <a href={`https://instagram.com/${colla.instagram.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="hover:underline">Instagram</a>}
              {colla.facebook && <a href={colla.facebook} target="_blank" rel="noopener noreferrer" className="hover:underline">Facebook</a>}
            </p>
          </section>
        )}

        {!!events?.length && (
          <section className="mt-12">
            <h2 className="mb-3 text-3xl">Properes activitats</h2>
            <ul className="divide-y divide-gray-200 border-y border-gray-200">
              {events.map(event => (
                <li key={event.id} className="flex gap-5 py-4">
                  <span className="w-28 shrink-0 font-semibold text-blue-600">{formatData(event.data_inici, 'ca-ES')}</span>
                  <span>
                    <span className="block font-semibold">{event.titol}</span>
                    {event.lloc && <span className="text-gray-500">{event.lloc}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!!fotos?.length && (
          <section className="mt-12">
            <h2 className="mb-4 text-3xl">Fotos</h2>
            <div className="grid grid-cols-3 gap-1.5">
              {fotos.map(foto => (
                <div key={foto.id} className="relative aspect-square overflow-hidden rounded-lg bg-gray-100">
                  <Image src={foto.url} alt="" fill sizes="(min-width: 672px) 220px, 33vw" className="object-cover" />
                </div>
              ))}
            </div>
          </section>
        )}

        {!!anuncis?.length && (
          <section className="mt-12">
            <h2 className="mb-3 text-3xl">Notícies</h2>
            <ul className="divide-y divide-gray-200 border-y border-gray-200">
              {anuncis.map(anunci => (
                <li key={anunci.id} className="py-4">
                  <p>{anunci.cos}</p>
                  <p className="mt-1 text-sm text-gray-500">{formatData(anunci.created_at)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="mt-16"><a href="/"><Marca /></a></footer>
      </div>
    </main>
  )
}
