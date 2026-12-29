import type { IconName } from '@/components/ui/Icon'

export const ROLS = ['president', 'secretari', 'tresorer', 'junta', 'membre'] as const

const DE_ROL: Record<string, { icona: IconName; variant: 'premium' | 'primary' | 'success' | 'warning' | 'default' }> = {
  president: { icona: 'crown', variant: 'premium' },
  secretari: { icona: 'pen-nib', variant: 'primary' },
  tresorer:  { icona: 'wallet', variant: 'success' },
  junta:     { icona: 'medal', variant: 'warning' },
  membre:    { icona: 'user', variant: 'default' },
  convidat:  { icona: 'hand-waving', variant: 'default' },
}
export const deRol = (rol: string) => DE_ROL[rol] ?? DE_ROL.membre
