import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSegments } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useInstala, type Mode } from '@/lib/instala'
import { useAuthStore } from '@/stores/auth'
import { colors, radius, spacing, typography } from '@/theme'
import { Button, IconButton } from '@/components/ui/Button'
import { Full } from '@/components/ui/Full'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Image } from '@/components/ui/Image'
import { Text } from '@/components/ui/Text'

const PASSOS: Record<Exclude<Mode, 'boto'>, [string, IconName][]> = {
  ios:       [['ios.1', 'export'], ['ios.2', 'plus-square'], ['ios.3', 'check']],
  iosAltres: [['iosAltres.1', 'export'], ['ios.2', 'plus-square'], ['ios.3', 'check']],
  menu:      [['menu.1', 'dots-three-vertical'], ['menu.2', 'plus-square'], ['menu.3', 'check']],
  fora:      [['fora.1', 'dots-three-vertical'], ['fora.2', 'globe'], ['fora.3', 'device-mobile']],
}

/** Franja de dalt que convida a instal·lar l'app, i els passos per a cada navegador. */
export function InstalaAvis() {
  const { t } = useTranslation()
  const [grup, pantalla] = useSegments() as string[]
  const { mode, avis, passos, instala, obriPassos, tancaPassos, araNo, mirat, mira } = useInstala()
  const usuari = useAuthStore(s => s.session?.user)
  useEffect(() => { if (usuari) mira(usuari).catch(() => {}) }, [usuari?.id])
  if (!mode) return null
  // Només a la benvinguda i a Inici: mai enmig d'un formulari o d'un xat
  const portada = grup === '(tabs)' ? (!pantalla || pantalla === 'index') && mirat : grup === '(auth)' && pantalla === 'welcome'
  return (
    <>
      {avis && portada && (
        <View style={styles.franja} accessibilityRole="alert">
          <Image source={{ uri: `${process.env.EXPO_BASE_URL ?? ''}/icona-192.png` }} style={styles.icona} />
          <View style={{ flex: 1 }}>
            <Text style={styles.titol} numberOfLines={1}>{t('instala.aviso')}</Text>
            <Text style={styles.sub} numberOfLines={2}>{t('instala.sub')}</Text>
          </View>
          <Button size="sm" label={t(mode === 'boto' ? 'instala.boto' : 'instala.com')} onPress={mode === 'boto' ? instala : obriPassos} />
          <IconButton icon="x" label={t('instala.tanca')} onPress={araNo} style={{ marginHorizontal: -spacing[2] }} />
        </View>
      )}
      {mode !== 'boto' && (
        <Full visible={passos} onClose={tancaPassos} title={t('instala.aviso')}
          peu={<Button size="lg" label={t('instala.entesos')} onPress={tancaPassos} />}>
          <View style={{ gap: spacing[4] }}>
            {PASSOS[mode].map(([clau, icona], i) => (
              <View key={clau} style={styles.pas}>
                <View style={styles.rodona}><Icon name={icona} size={26} color={colors.primary[600]} /></View>
                <Text style={styles.pasText}><Text style={styles.num}>{i + 1}. </Text>{t(`instala.${clau}`)}</Text>
              </View>
            ))}
          </View>
          {mode.startsWith('ios') && <Text style={styles.sub}>{t('instala.nota')}</Text>}
        </Full>
      )}
    </>
  )
}

const styles = StyleSheet.create({
  franja:  { flexDirection: 'row', alignItems: 'center', gap: spacing[3], backgroundColor: colors.white, paddingHorizontal: spacing[4], paddingVertical: spacing[2], borderBottomWidth: 1, borderBottomColor: colors.gray[200] },
  icona:   { width: 40, height: 40, borderRadius: radius.sm },
  titol:   { ...typography.body, fontWeight: '600', color: colors.gray[900] },
  sub:     { ...typography.bodySm, color: colors.gray[500] },
  pas:     { flexDirection: 'row', alignItems: 'center', gap: spacing[4] },
  rodona:  { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primary[50], alignItems: 'center', justifyContent: 'center' },
  num:     { fontWeight: '700', color: colors.primary[600] },
  pasText: { ...typography.bodyLg, color: colors.gray[900], flex: 1 },
})
