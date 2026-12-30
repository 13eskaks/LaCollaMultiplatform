import { View, ScrollView, StyleSheet, ActivityIndicator, Alert } from 'react-native'
import { useAlEntrar } from '@/lib/dades'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { getUsuari, supabase } from '@/lib/supabase'
import { useTorna } from '@/lib/enrere'
import { hora } from '@/lib/temps'
import { colors, typography, spacing, radius, shadows, surfaces } from '@/theme'
import { CapPagina } from '@/components/colla/CapPagina'
import { Button, IconButton } from '@/components/ui/Button'
import { EventDateBox } from '@/components/ui/EventDateBox'
import { Icon } from '@/components/ui/Icon'
import { IconText } from '@/components/ui/IconText'
import { RichBodyView, Xifres, xifresDe, type CollaData, type SavedBlock } from '@/components/ui/RichBody'
import { Tap } from '@/components/ui/Tap'
import { TextTitol } from '@/components/ui/Emoji'
import { Text } from '@/components/ui/Text'
import { useCollaStore } from '@/stores/colla'

type MembershipEstat = 'none' | 'pendent' | 'actiu'

export default function CollaLandingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const collaActiva = useCollaStore(s => s.collaActiva)
  const comissio = useCollaStore(s => s.isComissioActiva())
  const [colla, setColla] = useState<any>(null)
  const [membresCount, setMembresCount] = useState(0)
  const [openEvents, setOpenEvents] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const torna = useTorna()
  const [joining, setJoining] = useState(false)
  const [membership, setMembership] = useState<MembershipEstat>('none')

  useAlEntrar(() => { loadColla() }, [id])

  async function loadColla() {
    const { data: { user } } = await getUsuari()

    const today    = new Date().toISOString()
    const yearStart = `${new Date().getFullYear()}-01-01`
    const yearEnd   = `${new Date().getFullYear()}-12-31`

    const [collaRes, countRes, eventsRes, evYearRes, evTotalRes] = await Promise.all([
      supabase.from('colles')
        .select('id, nom, localitat, comarca, any_fundacio, avatar_url, portada_url, descripcio, landing_blocks')
        .eq('id', id).single(),
      supabase.rpc('get_colla_membres_count', { p_colla_id: id }),
      supabase.from('events')
        .select('id, titol, data_inici, data_fi, lloc, color, limit_places, event_rsvp(estat)')
        .eq('colla_id', id)
        .eq('visible_extern', true)
        .gte('data_inici', today)
        .order('data_inici')
        .limit(5),
      supabase.from('events').select('id', { count: 'exact', head: true })
        .eq('colla_id', id).gte('data_inici', yearStart).lte('data_inici', yearEnd),
      supabase.from('events').select('id', { count: 'exact', head: true })
        .eq('colla_id', id).lt('data_inici', today),
    ])

    setColla(collaRes.data ? { ...collaRes.data, eventsYear: evYearRes.count ?? 0, eventsTotal: evTotalRes.count ?? 0 } : null)
    setMembresCount(countRes.data ?? 0)
    setOpenEvents(eventsRes.data ?? [])

    if (user) {
      const { data: memb } = await supabase
        .from('colla_membres').select('estat')
        .eq('colla_id', id).eq('user_id', user.id).maybeSingle()
      setMembership((memb?.estat as MembershipEstat) ?? 'none')
    }

    setLoading(false)
  }

  async function handleJoin() {
    const { data: { user } } = await getUsuari()
    if (!user) {
      router.push('/(auth)/register' as any)
      return
    }
    setJoining(true)
    const { data, error } = await supabase.from('colla_membres').insert({
      colla_id: id, user_id: user.id, estat: 'pendent', rol: 'membre',
    }).select('estat').single()
    setJoining(false)
    if (error) {
      Alert.alert('Error', error.message)
    } else {
      // Si la colla no demana aprovació, la base de dades ja l'activa
      setMembership(data.estat as MembershipEstat)
      if (data.estat === 'actiu') { useCollaStore.getState().loadColles(); return }
      Alert.alert('Sol·licitud enviada!', 'La comissió de la colla revisarà la teua sol·licitud en breu.')
    }
  }

  if (loading) return <View style={styles.loader}><ActivityIndicator size="large" color={colors.primary[600]} /></View>
  if (!colla) return <View style={styles.loader}><Text style={{ color: colors.gray[500] }}>{t('colla.noTrobada')}</Text></View>

  const blocs: SavedBlock[] = Array.isArray(colla.landing_blocks) ? colla.landing_blocks : []
  const color = blocs.find(b => b.type === 'estil')?.color ?? colors.primary[600]
  const contingut = blocs.filter(b => b.type !== 'estil')
  const collaData: CollaData = {
    nom: colla.nom, localitat: colla.localitat, any_fundacio: colla.any_fundacio, membresCount,
    eventsYear: colla.eventsYear, eventsTotal: colla.eventsTotal,
  }
  const edita = collaActiva?.id === id && comissio

  return (
    <View style={styles.pantalla}>
      <StatusBar style="light" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 130 + insets.bottom }}>
        <CapPagina nom={colla.nom} localitat={colla.localitat} any={colla.any_fundacio} portada={colla.portada_url} avatar={colla.avatar_url} color={color} alt={400 + insets.top}
          dalt={
            <View style={[styles.eines, { top: insets.top + spacing[3] }]}>
              <IconButton icon="x" label={t('common.close')} fons={colors.white} color={color} onPress={torna} />
              {edita && <Button size="sm" variant="secondary" icon="pencil-simple" label={t('common.edit')} style={{ borderColor: colors.white }} textStyle={{ color }} onPress={() => router.push(`/colla/${id}/landing-editor` as any)} />}
            </View>
          } />
        <View style={styles.cos}>
          {contingut.length > 0
            ? <RichBodyView blocks={contingut} colla={collaData} color={color} />
            : <>
                {colla.descripcio ? <Text style={styles.descripcio}>{colla.descripcio}</Text> : null}
                <Xifres xifres={xifresDe({ auto: ['members', 'years'], propies: [] }, collaData)} color={color} />
              </>}

          {openEvents.length > 0 && (
            <View style={{ gap: spacing[4] }}>
              <Text style={styles.titol} accessibilityRole="header">{t('colla.openEvents')}</Text>
              {openEvents.map(ev => {
                const apuntats = (ev.event_rsvp ?? []).filter((r: any) => r.estat === 'apuntat').length
                return (
                  <Tap key={ev.id} style={styles.event} onPress={() => router.push(`/event/${ev.id}` as any)}>
                    <EventDateBox inici={ev.data_inici} fi={ev.data_fi} color={color} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <TextTitol style={styles.eventTitol} numberOfLines={2}>{ev.titol}</TextTitol>
                      <Text style={styles.eventMeta} numberOfLines={1}>{[hora(ev.data_inici), ev.lloc].filter(Boolean).join(' · ')}</Text>
                      <IconText icon="users-three" style={styles.eventMeta}>{ev.limit_places ? `${apuntats}/${ev.limit_places}` : `${apuntats}`}</IconText>
                    </View>
                    <Icon name="caret-right" size={18} color={color} />
                  </Tap>
                )
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.cta, { paddingBottom: Math.max(insets.bottom, spacing[4]) }]}>
        {membership === 'actiu' ? <IconText icon="check-circle" size={24} color={color} style={styles.estat}>{t('colla.joined')}</IconText>
          : membership === 'pendent' ? <IconText icon="hourglass-medium" size={24} color={color} style={styles.estat}>{t('colla.pending')}</IconText>
          : <Button label={t('colla.join')} size="lg" loading={joining} style={{ flex: 1, backgroundColor: color }} onPress={handleJoin} />}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  pantalla:   { flex: 1, backgroundColor: colors.white },
  loader:     { flex: 1, justifyContent: 'center', alignItems: 'center' },
  eines:      { position: 'absolute', left: spacing.screenH, right: spacing.screenH, flexDirection: 'row', justifyContent: 'space-between' },
  cos:        { padding: spacing[6], paddingTop: spacing[8], gap: spacing[8] },
  descripcio: { ...typography.bodyLg, fontSize: 18, lineHeight: 28, color: colors.gray[700] },
  titol:      { ...typography.h1, color: colors.gray[900] },
  event:      { flexDirection: 'row', alignItems: 'center', gap: spacing[4], padding: spacing[4], borderRadius: radius.lg, backgroundColor: colors.white, ...surfaces.card },
  eventTitol: { ...typography.h3, color: colors.gray[900] },
  eventMeta:  { ...typography.bodySm, color: colors.gray[500] },
  cta:        { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', backgroundColor: colors.white, paddingHorizontal: spacing[6], paddingTop: spacing[4], ...shadows.md },
  estat:      { ...typography.body, fontWeight: '600', color: colors.gray[800], paddingVertical: spacing[3] },
})
