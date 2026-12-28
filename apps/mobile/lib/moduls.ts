import type { IconName } from '@/components/ui/Icon'

/** Mòduls d'una colla. `key` és també la ruta (/colla/:id/:key) i el que es guarda a colla_config. */
export const MODULS: { key: string; icon: IconName; label: string }[] = [
  { key: 'anuncis',    icon: 'megaphone',      label: 'Anuncis' },
  { key: 'votacions',  icon: 'list-checks',    label: 'Votacions' },
  { key: 'membres',    icon: 'users-three',    label: 'Membres' },
  { key: 'fotos',      icon: 'images-square',  label: 'Fotos' },
  { key: 'torns',      icon: 'broom',          label: 'Torns' },
  { key: 'llocs',      icon: 'map-pin',        label: 'Llocs' },
  { key: 'tricount',   icon: 'receipt',        label: 'Tricount' },
  { key: 'caixa',      icon: 'coins',          label: 'Caixa' },
  { key: 'quotes',     icon: 'credit-card',    label: 'Quotes' },
  { key: 'pressupost', icon: 'tag',            label: 'Pressupost' },
  { key: 'actes',      icon: 'clipboard-text', label: 'Actes' },
  { key: 'connexions', icon: 'handshake',      label: 'Connexions' },
]
