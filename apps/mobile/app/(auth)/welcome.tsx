import { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { useDataCache } from '@/stores/dataCache'
import { colors, fonts, radius, spacing, surfaces, typography } from '@/theme'
import { Avatar } from '@/components/ui/Avatar'
import { Button, IconButton } from '@/components/ui/Button'
import { EventDateBox } from '@/components/ui/EventDateBox'
import { Image } from '@/components/ui/Image'
import { Input } from '@/components/ui/Input'
import { Enrajolat } from '@/components/ui/Rajola'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tap } from '@/components/ui/Tap'
import { TextTitol } from '@/components/ui/Emoji'
import { Text } from '@/components/ui/Text'

interface Public { events: any[]; colles: any[] }

const conte = (q: string, ...camps: (string | null | undefined)[]) => camps.some(c => c?.toLowerCase().includes(q))

export default function WelcomeScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const [cerca, setCerca] = useState('')
  const [carregat, setCarregat] = useState(false)
  const dades = useDataCache(s => s._d.public?.v) as Public | undefined

  useEffect(() => {
    Promise.all([
      supabase.from('events').select('id, titol, data_inici, data_fi, lloc, colla:colles(nom, localitat)')
        .eq('visible_extern', true).gte('data_inici', new Date().toISOString()).order('data_inici').limit(12),
      supabase.from('colla_config').select('colla:colles(id, nom, localitat, comarca, avatar_url, portada_url)').eq('perfil_public', true).limit(24),
    ]).then(([events, colles]) => {
      if (!events.error && !colles.error) {
        useDataCache.getState().put('public', { events: events.data, colles: colles.data.map((r: any) => r.colla).filter(Boolean) })
      }
      setCarregat(true)
    })
  }, [])

  const q = cerca.trim().toLowerCase()
  const events = useMemo(() => (dades?.events ?? []).filter(e => conte(q, e.titol, e.lloc, e.colla?.nom, e.colla?.localitat)), [dades, q])
  const colles = useMemo(() => (dades?.colles ?? []).filter(c => conte(q, c.nom, c.localitat, c.comarca)), [dades, q])
  const hiHaPublic = !!dades && (dades.events.length > 0 || dades.colles.length > 0)

  return (
    <View style={styles.pantalla}>
      <StatusBar style="dark" />
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: spacing[8] }}>
        <View style={[styles.mur, { height: 300 + insets.top }]}>
          <Enrajolat llavor="Manises" mida={92} />
          <View style={[styles.idioma, { top: insets.top + spacing[2] }]}>
            <IconButton icon="globe" label={t('perfil.language')} fons={colors.white} color={colors.primary[600]} onPress={() => router.push('/(auth)/language' as any)} />
          </View>
          <View style={styles.placa}>
            <Text style={styles.marca} accessibilityRole="header">LaColla</Text>
          </View>
        </View>

        <View style={styles.intro}>
          <Text style={styles.lema}>{t('benvinguda.lema')}</Text>
          <Text style={styles.sub}>{t('benvinguda.sub')}</Text>
        </View>

        {hiHaPublic && (
          <View style={{ paddingHorizontal: spacing.screenH }}>
            <Input icon="magnifying-glass" value={cerca} onChangeText={setCerca} placeholder={t('benvinguda.cerca')} accessibilityLabel={t('benvinguda.cerca')}
              rightIcon={cerca ? 'x-circle' : undefined} rightIconLabel={t('common.delete')} onRightIconPress={() => setCerca('')} />
          </View>
        )}
        {!carregat && !dades && <View style={{ padding: spacing.screenH, gap: spacing[3] }}><Skeleton height={22} width="50%" /><Skeleton height={120} /></View>}

        {events.length > 0 && (
          <View style={styles.seccio}>
            <Text style={styles.seccioTitol}>{t('benvinguda.activitats')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fila}>
              {events.map(e => (
                <Tap key={e.id} style={styles.event} onPress={() => router.push(`/event/${e.id}` as any)}>
                  <EventDateBox inici={e.data_inici} fi={e.data_fi} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <TextTitol style={styles.eventTitol} numberOfLines={2}>{e.titol}</TextTitol>
                    <Text style={styles.meta} numberOfLines={1}>{[e.colla?.nom, e.lloc].filter(Boolean).join(' · ')}</Text>
                  </View>
                </Tap>
              ))}
            </ScrollView>
          </View>
        )}
        {colles.length > 0 && (
          <View style={styles.seccio}>
            <Text style={styles.seccioTitol}>{t('benvinguda.colles')}</Text>
            <View style={styles.graella}>
              {colles.map(c => (
                <Tap key={c.id} style={styles.colla} onPress={() => router.push(`/colla/${c.id}/landing` as any)}>
                  <View style={styles.collaFoto}>{c.portada_url ? <Image source={{ uri: c.portada_url }} style={StyleSheet.absoluteFill} /> : <Enrajolat llavor={c.nom} mida={42} />}</View>
                  <Avatar name={c.nom} uri={c.avatar_url} size="md" border style={styles.collaAvatar} />
                  <Text style={styles.collaNom} numberOfLines={1}>{c.nom}</Text>
                  <Text style={[styles.meta, { paddingHorizontal: spacing[3] }]} numberOfLines={1}>{c.localitat ?? c.comarca ?? ''}</Text>
                </Tap>
              ))}
            </View>
          </View>
        )}
        {q !== '' && !events.length && !colles.length && <Text style={styles.res}>{t('benvinguda.res', { q: cerca.trim() })}</Text>}
      </ScrollView>

      <View style={[styles.peu, { paddingBottom: Math.max(insets.bottom, spacing[4]) }]}>
        <Button size="lg" style={{ flex: 1 }} label={t('auth.register')} onPress={() => router.push('/(auth)/register' as any)} />
        <Button size="lg" variant="secondary" label={t('benvinguda.entra')} onPress={() => router.push('/(auth)/login' as any)} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  pantalla:    { flex: 1, backgroundColor: colors.white },
  mur:         { justifyContent: 'center', alignItems: 'center' },
  idioma:      { position: 'absolute', right: spacing.screenH },
  // La placa blanca amb filet doble, com els retolets ceràmics dels carrers
  placa:       { backgroundColor: colors.white, borderWidth: 3, borderColor: colors.primary[600], borderRadius: radius.sm, paddingHorizontal: 30, paddingTop: 8, paddingBottom: 14, outlineWidth: 6, outlineColor: colors.white, outlineStyle: 'solid' },
  marca:       { fontFamily: fonts.titol, fontSize: 58, lineHeight: 70, letterSpacing: -1.2, color: colors.primary[600] },
  intro:       { paddingHorizontal: spacing.screenH, paddingTop: spacing[8], paddingBottom: spacing[5], gap: spacing[3] },
  lema:        { ...typography.mega, fontSize: 38, lineHeight: 43, color: colors.gray[900] },
  sub:         { ...typography.bodyLg, color: colors.gray[600] },
  seccio:      { paddingTop: spacing[6] },
  seccioTitol: { ...typography.h2, color: colors.gray[900], paddingHorizontal: spacing.screenH, marginBottom: spacing[3] },
  fila:        { gap: spacing[3], paddingHorizontal: spacing.screenH },
  event:       { width: 280, flexDirection: 'row', alignItems: 'center', gap: spacing[3], backgroundColor: colors.white, borderRadius: radius.md, padding: spacing[3], ...surfaces.card },
  eventTitol:  { ...typography.h3, color: colors.gray[900] },
  meta:        { ...typography.bodySm, color: colors.gray[500] },
  graella:     { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing[3], paddingHorizontal: spacing.screenH },
  colla:       { width: '48.3%', backgroundColor: colors.white, borderRadius: radius.md, overflow: 'hidden', paddingBottom: spacing[3], ...surfaces.card },
  collaFoto:   { height: 84, backgroundColor: colors.primary[600] },
  collaAvatar: { marginTop: -24, marginLeft: spacing[3] },
  collaNom:    { ...typography.h3, color: colors.gray[900], paddingHorizontal: spacing[3], marginTop: 4 },
  res:         { ...typography.body, color: colors.gray[500], textAlign: 'center', padding: spacing[8] },
  peu:         { flexDirection: 'row', gap: spacing[3], paddingHorizontal: spacing.screenH, paddingTop: spacing[3], backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.gray[200] },
})
