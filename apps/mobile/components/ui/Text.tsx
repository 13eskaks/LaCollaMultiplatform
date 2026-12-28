import { createContext, forwardRef, useContext } from 'react'
import {
  StyleSheet, Text as RNText, TextInput as RNTextInput,
  type TextInputProps, type TextProps, type TextStyle,
} from 'react-native'
import { fonts } from '@/theme'

// Amb una lletra pròpia, Android ignora `fontWeight` o l'engreixa artificialment:
// cada pes és una família. Ací es tradueix, i la resta de l'app usa pesos normals.
const PES: Record<string, string> = {
  normal: fonts.regular, '300': fonts.regular, '400': fonts.regular, '500': fonts.medium,
  '600': fonts.semibold, '700': fonts.bold, bold: fonts.bold, '800': fonts.bold, '900': fonts.bold,
}

function resol(style: TextProps['style'], heretat: boolean): TextStyle {
  const { fontWeight, fontFamily, ...resta } = StyleSheet.flatten(style) ?? {}
  const familia = fontFamily ?? (fontWeight ? PES[String(fontWeight)] : heretat ? undefined : fonts.regular)
  return familia ? { ...resta, fontFamily: familia } : resta
}

const DinsDeText = createContext(false)

export function Text({ style, ...props }: TextProps) {
  const dins = useContext(DinsDeText)
  const text = <RNText maxFontSizeMultiplier={1.4} {...props} style={resol(style, dins)} />
  return dins ? text : <DinsDeText.Provider value>{text}</DinsDeText.Provider>
}

export type TextInput = RNTextInput
export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput({ style, ...props }, ref) {
  const { lineHeight, ...estil } = resol(style, false) // a iOS, lineHeight descentra el text dels camps
  return <RNTextInput ref={ref} maxFontSizeMultiplier={1.4} {...props} style={[estil, SENSE_VORA]} />
})
const SENSE_VORA = { outlineStyle: 'none' } as object
