// Paleta de la rajola de Manises: blau cobalt sobre esmalt blanc, amb els tres
// òxids que l'acompanyen (groc d'antimoni, verd de coure, morat de manganés).
export const colors = {
  primary: { // cobalt
    50:  '#EEF2FB',
    100: '#DBE4F6',
    200: '#B8C8EC',
    300: '#8AA3DC',
    400: '#4F6FC4',
    500: '#2C4FAE',
    600: '#1B3A94',
    700: '#152F7A',
    800: '#11265F',
    900: '#0C1B45',
  },
  accent: { // manganés
    50:  '#F6EFF4',
    100: '#EBDCE6',
    500: '#6D3B62',
  },
  success: { // coure
    50:  '#EDF6F1',
    100: '#D5EADF',
    400: '#4B9A76',
    500: '#2A7553',
    600: '#1F5D41',
  },
  warning: {
    50:  '#FDF6E4',
    100: '#FAEAC3',
    500: '#96640A',
    600: '#7C5206',
  },
  danger: { // almàngara
    50:  '#FBEFED',
    100: '#F6DAD5',
    400: '#CE5C4D',
    500: '#B03527',
    600: '#8F281C',
  },
  gold: { // antimoni
    50:  '#FDF6E4',
    100: '#FAEAC3',
    300: '#F2C75F',
    500: '#DD9C1F',
    700: '#7C5206',
  },
  gray: { // esmalt i tinta
    50:  '#F4F6FA',
    100: '#E8ECF3',
    200: '#D6DDE8',
    300: '#B4BED0',
    400: '#6C7890',
    500: '#57637A',
    600: '#444F65',
    700: '#323C51',
    800: '#212A3D',
    900: '#121A2E',
  },
  white: '#FFFFFF',
  black: '#0A0F1C',
  overlay: 'rgba(12, 20, 48, 0.55)',
} as const

// Un color per persona, grup o event: sempre dins de la mateixa família
export const OXIDS = [
  '#1B3A94', '#2A7553', '#6D3B62', '#A8461F', '#1F6E86', '#8A6508', '#B03527', '#444F65',
] as const

export const TIPUS_AGENDA = { event: '#1B3A94', torn: '#8A6508', acta: '#6D3B62', aniversari: '#F2C75F' } as const
