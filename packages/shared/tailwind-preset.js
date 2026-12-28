// Mateixa paleta que l'app (apps/mobile/theme/colors.ts): els òxids de la rajola de Manises.
const cobalt = { 50: '#EEF2FB', 100: '#DBE4F6', 200: '#B8C8EC', 300: '#8AA3DC', 400: '#4F6FC4', 500: '#2C4FAE', 600: '#1B3A94', 700: '#152F7A', 800: '#11265F', 900: '#0C1B45' }

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [],
  theme: {
    extend: {
      colors: {
        blue: cobalt,
        gray: { 50: '#F4F6FA', 100: '#E8ECF3', 200: '#D6DDE8', 300: '#B4BED0', 400: '#6C7890', 500: '#57637A', 600: '#444F65', 700: '#323C51', 800: '#212A3D', 900: '#121A2E' },
        green: { 50: '#EDF6F1', 100: '#D5EADF', 500: '#2A7553', 600: '#2A7553', 700: '#1F5D41', 800: '#174A33' },
        yellow: { 50: '#FDF6E4', 100: '#FAEAC3', 200: '#F2C75F', 400: '#F2C75F', 500: '#96640A', 600: '#96640A', 700: '#7C5206', 800: '#7C5206', 900: '#5B3C04' },
        orange: { 50: '#FBF1EC', 700: '#A8461F' },
        purple: { 50: '#F6EFF4', 100: '#EBDCE6', 500: '#6D3B62', 700: '#6D3B62' },
        red: { 50: '#FBEFED', 100: '#F6DAD5', 200: '#E9B5AC', 500: '#B03527', 600: '#B03527', 700: '#8F281C', 800: '#8F281C' },
      },
      borderRadius: { lg: '6px', xl: '8px', '2xl': '10px' },
      fontFamily: {
        sans: ['var(--font-text)', 'system-ui', 'sans-serif'],
        titol: ['var(--font-titol)', 'Georgia', 'serif'],
      },
    },
  },
}
