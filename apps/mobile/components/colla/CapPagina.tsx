import { useId, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { useTranslation } from 'react-i18next'
import { colors, fonts, spacing, typography } from '@/theme'
import { Avatar } from '@/components/ui/Avatar'
import { IconText } from '@/components/ui/IconText'
import { Image } from '@/components/ui/Image'
import { Enrajolat, Sanefa } from '@/components/ui/Rajola'
import { Text } from '@/components/ui/Text'

/** Vel de color de baix cap amunt, perquè les lletres es lligen damunt de qualsevol foto. */
export function Vel({ color, fort = 0.94 }: { color: string; fort?: number }) {
  const id = `vel${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.28" stopColor={color} stopOpacity={0} />
          <Stop offset="0.68" stopColor={color} stopOpacity={fort * 0.9} />
          <Stop offset="1" stopColor={color} stopOpacity={fort} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  )
}

/** Capçalera de la pàgina de la colla: igual a la pàgina pública i a l'editor. */
export function CapPagina({ nom, localitat, any, portada, avatar, color, alt, dalt, avatarDins }: {
  nom: string; localitat?: string | null; any?: number | null; portada?: string | null; avatar?: string | null
  color: string; alt: number; dalt?: ReactNode; avatarDins?: (a: ReactNode) => ReactNode
}) {
  const { t } = useTranslation()
  const cara = <Avatar name={nom} uri={avatar} size="2xl" border style={styles.avatar} />
  return (
    <View>
      <View style={{ height: alt, backgroundColor: color, overflow: 'hidden' }}>
        {portada ? <Image source={{ uri: portada }} style={StyleSheet.absoluteFill} /> : <Enrajolat llavor={nom} mida={84} />}
        <Vel color={color} />
        {dalt}
        <View style={styles.baix}>
          {avatarDins ? avatarDins(cara) : cara}
          <Text style={styles.nom} numberOfLines={3} accessibilityRole="header">{nom}</Text>
          <View style={styles.dades}>
            {localitat ? <IconText icon="map-pin" style={styles.dada} color={colors.white}>{localitat}</IconText> : null}
            {any ? <IconText icon="bank" style={styles.dada} color={colors.white}>{t('colla.desDe', { any })}</IconText> : null}
          </View>
        </View>
      </View>
      <Sanefa llavor={nom} mida={26} />
    </View>
  )
}

const styles = StyleSheet.create({
  baix:   { position: 'absolute', left: spacing[6], right: spacing[6], bottom: spacing[6], gap: spacing[2] },
  avatar: { marginBottom: spacing[1] },
  nom:    { fontFamily: fonts.titol, fontSize: 40, lineHeight: 45, letterSpacing: -0.6, color: colors.white },
  dades:  { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing[5], rowGap: spacing[1] },
  dada:   { ...typography.body, fontWeight: '500', color: colors.white },
})
