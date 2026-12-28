// Les mateixes rajoles que l'app (apps/mobile/components/ui/Rajola.tsx), en SVG de navegador.
type Esmalt = { fons: string; traç: string; accent: string; centre: string }

const ESMALTS: Esmalt[] = [
  { fons: '#FFFFFF', traç: '#1B3A94', accent: '#DD9C1F', centre: '#1B3A94' },
  { fons: '#1B3A94', traç: '#FFFFFF', accent: '#F2C75F', centre: '#11265F' },
  { fons: '#FBF3DC', traç: '#1B3A94', accent: '#2A7553', centre: '#1B3A94' },
  { fons: '#2A7553', traç: '#FFFFFF', accent: '#F2C75F', centre: '#174A33' },
  { fons: '#F2C75F', traç: '#11265F', accent: '#FFFFFF', centre: '#11265F' },
  { fons: '#FFFFFF', traç: '#6D3B62', accent: '#DD9C1F', centre: '#6D3B62' },
  { fons: '#DBE4F6', traç: '#1B3A94', accent: '#B03527', centre: '#1B3A94' },
  { fons: '#6D3B62', traç: '#FFFFFF', accent: '#F2C75F', centre: '#4A2542' },
]

// Motius de cantó, dibuixats al quart superior esquerre (0–50)
const CANTONS: ((e: Esmalt) => React.ReactNode)[] = [
  e => <>
    <path d="M0 0H34A34 34 0 0 1 0 34Z" fill={e.traç} />
    <path d="M0 0H22A22 22 0 0 1 0 22Z" fill={e.fons} />
    <path d="M0 0H13A13 13 0 0 1 0 13Z" fill={e.accent} />
  </>,
  e => <>
    <path d="M0 0C26 2 36 14 38 38C14 36 2 26 0 0Z" fill={e.traç} />
    <path d="M7 7C22 9 29 16 31 31C16 29 9 22 7 7Z" fill={e.accent} />
    <circle cx={41} cy={6} r={4} fill={e.traç} />
    <circle cx={6} cy={41} r={4} fill={e.traç} />
  </>,
  e => <>
    <path d="M0 0H40L0 40Z" fill={e.traç} />
    <path d="M0 0H26L0 26Z" fill={e.accent} />
    <path d="M0 0H13L0 13Z" fill={e.fons} />
  </>,
  e => <>
    <path d="M0 27A27 27 0 0 0 27 0H36A36 36 0 0 1 0 36Z" fill={e.traç} />
    <path d="M0 0H12V6A6 6 0 0 1 6 12H0Z" fill={e.traç} />
    <path d="M50 14C42 18 42 26 50 30Z" fill={e.accent} />
    <path d="M14 50C18 42 26 42 30 50Z" fill={e.accent} />
  </>,
]

// Motius centrals (un quart, es gira amb la resta)
const CENTRES: ((e: Esmalt) => React.ReactNode)[] = [
  e => <path d="M50 50C36 44 34 32 50 20C66 32 64 44 50 50Z" fill={e.traç} />,
  e => <>
    <path d="M50 50L30 42L26 26L42 30Z" fill={e.traç} />
    <path d="M50 50C46 40 46 34 50 28C54 34 54 40 50 50Z" fill={e.accent} />
  </>,
  e => <>
    <path d="M50 50C32 50 26 40 28 28C40 26 50 32 50 50Z" fill={e.traç} />
    <path d="M46 46C38 45 34 40 34 34C40 34 45 38 46 46Z" fill={e.accent} />
  </>,
]

function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return (h ^ (h >>> 13)) >>> 0
}

function disseny(llavor: string) {
  const h = hash(llavor)
  return {
    e: ESMALTS[h % ESMALTS.length],
    canto: CANTONS[(h >>> 4) % CANTONS.length],
    centre: CENTRES[(h >>> 8) % CENTRES.length],
  }
}

const GIRS = [0, 90, 180, 270]

function Dibuix({ llavor, sensCentre = false }: { llavor: string; sensCentre?: boolean }) {
  const { e, canto, centre } = disseny(llavor)
  return (
    <>
      <rect width={100} height={100} fill={e.fons} />
      {GIRS.map(g => (
        <g key={g} transform={`rotate(${g} 50 50)`}>
          {canto(e)}
          {!sensCentre && centre(e)}
        </g>
      ))}
    </>
  )
}

export function Rajola({ llavor, className }: { llavor: string; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <Dibuix llavor={llavor} />
    </svg>
  )
}

/** Pany de paret enrajolat: omple el contenidor (que ha de ser `relative`). */
export function Enrajolat({ llavor, mida = 72 }: { llavor: string; mida?: number }) {
  const id = `rajola-${hash(llavor)}-${mida}`
  return (
    <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <pattern id={id} width={mida} height={mida} patternUnits="userSpaceOnUse">
          <g transform={`scale(${mida / 100})`}>
            <Dibuix llavor={llavor} />
            <rect width={100} height={100} fill="none" stroke="#0C1B45" strokeOpacity={0.16} strokeWidth={1.5} />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}

export function Marca({ clar = false }: { clar?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Rajola llavor="Marca 41" className="h-8 w-8 rounded-[3px]" />
      <span className={`font-titol text-2xl leading-none ${clar ? 'text-white' : 'text-gray-900'}`}>LaColla</span>
    </span>
  )
}
