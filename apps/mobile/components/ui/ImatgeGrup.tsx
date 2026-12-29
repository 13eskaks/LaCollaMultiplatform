import { StyleSheet, type StyleProp, type ViewStyle, type ImageStyle } from 'react-native'
import { PER_CODI } from './emojis.data'
import { Emoji, esEmojiSistema } from './Emoji'
import { esIcona } from './Icon'
import { Image } from './Image'
import { Rajola } from './Rajola'

/** `grups.icona` pot ser el nom d'una icona, un emoji (`:paella:` si és de la casa) o l'adreça d'una foto. */
export const esFoto = (icona?: string | null) => !!icona && /^(https?|blob|file|content|data|ph):/.test(icona)
export const esEmoji = (icona?: string | null) => !!icona && (icona[0] === ':' ? icona.slice(1, -1) in PER_CODI : esEmojiSistema(icona))

export function ImatgeGrup({ nom, icona, size = 48, style }: { nom: string; icona?: string | null; size?: number; style?: StyleProp<ViewStyle> }) {
  if (esFoto(icona)) return <Image source={{ uri: icona }} accessibilityLabel={nom} style={[{ width: size, height: size, borderRadius: Math.max(3, size * 0.07) }, styles.foto, style as StyleProp<ImageStyle>]} />
  if (esEmoji(icona)) return <Rajola llavor={nom} size={size} style={style} dins={<Emoji e={icona!} size={size * 0.5} />} />
  return <Rajola llavor={nom} icona={esIcona(icona) ? icona : 'chats-circle'} size={size} style={style} />
}

const styles = StyleSheet.create({ foto: { borderWidth: 1, borderColor: 'rgba(12,27,69,0.18)' } })
