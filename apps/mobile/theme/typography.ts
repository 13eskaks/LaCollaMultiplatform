export const fonts = {
  titol:    'Gloock_400Regular',
  regular:  'HankenGrotesk_400Regular',
  medium:   'HankenGrotesk_500Medium',
  semibold: 'HankenGrotesk_600SemiBold',
  bold:     'HankenGrotesk_700Bold',
} as const

// Gloock (titulars) només té un pes. El text corrent tria la família a partir
// de `fontWeight` — ho fa components/ui/Text.tsx.
export const typography = {
  mega:    { fontSize: 44, lineHeight: 48, letterSpacing: -0.8, fontFamily: fonts.titol },
  display: { fontSize: 32, lineHeight: 38, letterSpacing: -0.4, fontFamily: fonts.titol },
  h1:      { fontSize: 26, lineHeight: 32, letterSpacing: -0.2, fontFamily: fonts.titol },
  h2:      { fontSize: 21, lineHeight: 27, fontFamily: fonts.titol },
  h3:      { fontSize: 17, lineHeight: 23, fontWeight: '600' as const },
  bodyLg:  { fontSize: 16, lineHeight: 24, fontWeight: '400' as const },
  body:    { fontSize: 15, lineHeight: 21, fontWeight: '400' as const },
  bodySm:  { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' as const },
  label:   { fontSize: 13, lineHeight: 18, fontWeight: '600' as const },
} as const
