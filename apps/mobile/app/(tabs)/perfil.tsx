import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { confirma } from '@/lib/confirma'
import { deRol } from '@/lib/rols'
import { useInstala } from '@/lib/instala'
import { useAuthStore } from '@/stores/auth'
import { useCollaStore } from '@/stores/colla'
import { colors, radius, spacing, surfaces, typography } from '@/theme'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon, type IconName } from '@/components/ui/Icon'
import { ListItem } from '@/components/ui/ListItem'
import { Sanefa } from '@/components/ui/Rajola'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

const CORREU = 'hola@lacolla.app'

export default function PerfilScreen() {
  const router = useRouter()
  const { t, i18n } = useTranslation()
  const { profile, session, signOut } = useAuthStore()
  const { collaActiva, membershipActiva } = useCollaStore()
  const { mode, instala } = useInstala()
  const nomSencer = [profile?.nom, profile?.cognoms].filter(Boolean).join(' ')

  const escriu = (assumpte: string) =>
    Linking.openURL(`mailto:${CORREU}?subject=${encodeURIComponent(assumpte)}`)
      .catch(() => Alert.alert(t('perfil.contact'), CORREU))

  async function tanca() {
    if (await confirma(t('auth.logout'), t('auth.logout.confirm'), t('auth.logout'), t('common.cancel'))) signOut()
  }

  const seccions: { titol: string; files: { icon: IconName; text: string; sub?: string; ruta?: string; fes?: () => void }[] }[] = [
    { titol: t('perfil.section.account'), files: [
      ...(mode ? [{ icon: 'device-mobile' as const, text: t('instala'), sub: t('instala.sub'), fes: () => mode === 'boto' ? instala() : Alert.alert(t('instala'), t(`instala.${mode}`)) }] : []),
      { icon: 'pencil-simple', text: t('perfil.edit'), ruta: '/perfil/edit' },
      { icon: 'car-profile', text: t('perfil.garage'), ruta: '/perfil/garatge' },
      { icon: 'key', text: t('perfil.password'), ruta: '/perfil/password' },
      { icon: 'bell', text: t('perfil.notifications'), ruta: '/perfil/notifications' },
      { icon: 'globe', text: t('perfil.language'), sub: t(`lang.${i18n.language}`), ruta: '/(auth)/language' },
    ] },
    { titol: t('perfil.section.colla'), files: [
      { icon: 'users-three', text: t('perfil.myColles'), ruta: '/perfil/colles' },
      ...(collaActiva ? [{ icon: 'user-plus' as const, text: t('perfil.invite'), sub: collaActiva.nom, ruta: `/colla/${collaActiva.id}/invitar` }] : []),
      { icon: 'lock-simple', text: t('perfil.privacy'), ruta: '/perfil/privacitat' },
    ] },
    { titol: t('perfil.section.support'), files: [
      { icon: 'lightbulb', text: t('perfil.suggestions'), fes: () => escriu(t('perfil.suggestions')) },
      { icon: 'envelope-simple', text: t('perfil.contact'), sub: CORREU, fes: () => escriu('LaColla') },
    ] },
  ]

  return (
    <SafeAreaView style={styles.pantalla} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.cap}>
          <Tap onPress={() => router.push('/perfil/edit' as any)} accessibilityLabel={t('perfil.edit')}>
            <Avatar name={nomSencer} uri={profile?.avatar_url} size="2xl" />
          </Tap>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.nom} accessibilityRole="header">{nomSencer || t('tabs.perfil')}</Text>
            {profile?.sobrenom ? <Text style={styles.sobrenom}>«{profile.sobrenom}»</Text> : null}
            <Text style={styles.correu} numberOfLines={1}>{profile?.email ?? session?.user.email}</Text>
          </View>
        </View>
        {collaActiva && (
          <View style={styles.colla}>
            <Text style={styles.collaNom} numberOfLines={1}>{collaActiva.nom}</Text>
            {membershipActiva && <Badge label={t(`rol.${membershipActiva.rol}`, { defaultValue: membershipActiva.rol })} variant="premium" icon={deRol(membershipActiva.rol).icona} size="sm" />}
          </View>
        )}
        <Sanefa llavor={nomSencer || 'LaColla'} mida={22} />

        <View style={styles.cos}>
          {!(profile as any)?.is_premium && (
            <Tap style={styles.premium} onPress={() => router.push('/perfil/premium-individual' as any)}>
              <Icon name="star" size={26} color={colors.primary[800]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.premiumTitol}>{t('perfil.premium.title')}</Text>
                <Text style={styles.premiumSub}>{t('perfil.premium.sub')}</Text>
              </View>
              <Icon name="caret-right" size={18} color={colors.primary[800]} />
            </Tap>
          )}
          {seccions.map(s => (
            <View key={s.titol}>
              <Text style={styles.seccio} accessibilityRole="header">{s.titol}</Text>
              <View style={styles.targeta}>
                {s.files.map((f, i) => (
                  <ListItem key={f.text} icon={f.icon} title={f.text} subtitle={f.sub} style={i > 0 && styles.junta}
                    onPress={f.fes ?? (() => router.push(f.ruta as any))} />
                ))}
              </View>
            </View>
          ))}
          <Button variant="ghost" icon="sign-out" label={t('auth.logout')} onPress={tanca} />
          <Text style={styles.credit} accessibilityRole="link" onPress={() => { Linking.openURL('https://openmoji.org').catch(() => {}) }}>{t('perfil.credit')}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  pantalla:     { flex: 1, backgroundColor: colors.white },
  cap:          { flexDirection: 'row', alignItems: 'center', gap: spacing[4], paddingHorizontal: spacing.screenH, paddingTop: spacing[5], paddingBottom: spacing[4] },
  nom:          { ...typography.h1, color: colors.gray[900] },
  sobrenom:     { ...typography.bodyLg, color: colors.primary[600] },
  correu:       { ...typography.bodySm, color: colors.gray[500] },
  colla:        { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingHorizontal: spacing.screenH, paddingBottom: spacing[4] },
  collaNom:     { ...typography.body, fontWeight: '600', color: colors.gray[700], flexShrink: 1 },
  cos:          { backgroundColor: colors.gray[50], padding: spacing.screenH, gap: spacing[6], paddingBottom: spacing[10] },
  premium:      { flexDirection: 'row', alignItems: 'center', gap: spacing[3], backgroundColor: colors.gold[300], borderRadius: radius.md, padding: spacing[4] },
  premiumTitol: { ...typography.h3, color: colors.primary[900] },
  premiumSub:   { ...typography.bodySm, color: colors.primary[800] },
  seccio:       { ...typography.h2, color: colors.gray[900], marginBottom: spacing[3] },
  targeta:      { backgroundColor: colors.white, borderRadius: radius.md, overflow: 'hidden', ...surfaces.card },
  credit:       { ...typography.bodySm, color: colors.gray[500], textAlign: 'center' },
  junta:        { borderTopWidth: 1, borderTopColor: colors.gray[100] },
})
