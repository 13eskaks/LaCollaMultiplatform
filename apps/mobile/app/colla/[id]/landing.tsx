import { View, ScrollView, StyleSheet, ActivityIndicator, Alert } from 'react-native'
import { useAlEntrar } from '@/lib/dades'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getUsuari, supabase } from '@/lib/supabase'
import { Enrajolat } from '@/components/ui/Rajola'
import { useTorna } from '@/lib/enrere'
import { colors, typography, spacing, radius, shadows } from '@/theme'
import { Avatar } from '@/components/ui/Avatar'
import { Button, IconButton } from '@/components/ui/Button'
import { RichBodyView } from '@/components/ui/RichBody'
import type { SavedBlock, CollaData } from '@/components/ui/RichBody'
import { formatData } from '@lacolla/shared'
import { Text } from '@/components/ui/Text'
import { Tap } from '@/components/ui/Tap'
import { Image } from '@/components/ui/Image'
import { IconText } from '@/components/ui/IconText'
import { useCollaStore } from '@/stores/colla'

type MembershipEstat = 'none' | 'pendent' | 'actiu'

export default function CollaLandingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const [colla, setColla] = useState<any>(null)
  const [membresCount, setMembresCount] = useState(0)
  const [openEvents, setOpenEvents] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const torna = useTorna()
  const [joining, setJoining] = useState(false)
  const [membership, setMembership] = useState<MembershipEstat>('none')

  useAlEntrar(() => { loadColla() }, [id])

  async function loadColla() {
    setLoading(true)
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
  if (!colla) return <View style={styles.loader}><Text style={{ color: colors.gray[500] }}>Colla no trobada</Text></View>

  const landingBlocks: SavedBlock[] | null = Array.isArray(colla.landing_blocks) && colla.landing_blocks.length > 0
    ? colla.landing_blocks
    : null

  const collaData: CollaData = {
    nom: colla.nom,
    localitat: colla.localitat,
    any_fundacio: colla.any_fundacio,
    membresCount,
    eventsYear:  colla.eventsYear,
    eventsTotal: colla.eventsTotal,
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Hero portada */}
        <View style={styles.hero}>
          {colla.portada_url ? (
            <Image source={{ uri: colla.portada_url }} style={styles.portada} />
          ) : (
            <Enrajolat llavor={colla.nom ?? ''} mida={70} />
          )}
          {colla.portada_url ? <View style={styles.heroOverlay} /> : null}
          <SafeAreaView style={styles.heroTop} edges={['top']}>
            <IconButton icon="x" label="Tancar" fons={colors.white} color={colors.primary[600]} onPress={torna} style={{ marginTop: spacing[2] }} />
          </SafeAreaView>
        </View>

        {/* Capçalera */}
        <View style={styles.content}>
          <Avatar name={colla.nom} uri={colla.avatar_url} size="2xl" border style={styles.avatar} />

          <Text style={styles.nom}>{colla.nom}</Text>
          {colla.localitat && <IconText icon="map-pin" style={styles.localitat}>{colla.localitat}</IconText>}
          {colla.any_fundacio && (
            <Text style={styles.meta}>Fundada el {colla.any_fundacio} · {new Date().getFullYear() - colla.any_fundacio} anys</Text>
          )}

          {/* Stats bàsiques si no hi ha blocks */}
          {!landingBlocks && (
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{membresCount}</Text>
                <Text style={styles.statLabel}>Membres</Text>
              </View>
              {colla.any_fundacio && (
                <>
                  <View style={styles.statDivider} />
                  <View style={styles.stat}>
                    <Text style={styles.statNum}>{new Date().getFullYear() - colla.any_fundacio}</Text>
                    <Text style={styles.statLabel}>Anys</Text>
                  </View>
                </>
              )}
            </View>
          )}

          {/* Contingut rich */}
          {landingBlocks ? (
            <View style={styles.richWrap}>
              <RichBodyView blocks={landingBlocks} colla={collaData} />
            </View>
          ) : colla.descripcio ? (
            <Text style={styles.descripcio}>{colla.descripcio}</Text>
          ) : null}

          {/* Activitats obertes */}
          {openEvents.length > 0 && (
            <View style={styles.eventsSection}>
              <Text style={styles.eventsSectionTitle}>Properes activitats obertes</Text>
              <View style={styles.eventsList}>
                {openEvents.map(ev => {
                  const apuntats = (ev.event_rsvp ?? []).filter((r: any) => r.estat === 'apuntat').length
                  const color = ev.color ?? colors.primary[600]
                  return (
                    <Tap
                      key={ev.id}
                      style={styles.eventCard}
                      onPress={() => router.push(`/event/${ev.id}` as any)}
                      activeOpacity={0.75}
                    >
                      <View style={[styles.eventColorBar, { backgroundColor: color }]} />
                      <View style={styles.eventCardBody}>
                        <Text style={styles.eventTitle} numberOfLines={1}>{ev.titol}</Text>
                        <IconText icon="calendar-dots" style={styles.eventMeta}>{formatData(ev.data_inici)}
                          {ev.lloc ? `, ${ev.lloc}` : ''}
                        </IconText>
                        <View style={styles.eventFooter}>
                          <IconText icon="users-three" style={styles.eventApuntats}>{apuntats} apuntats</IconText>
                          {ev.limit_places && (
                            <Text style={styles.eventPlaces}>
                              {Math.max(0, ev.limit_places - apuntats)} lliures
                            </Text>
                          )}
                        </View>
                      </View>
                      <Text style={[styles.eventChevron, { color }]}>›</Text>
                    </Tap>
                  )
                })}
              </View>
            </View>
          )}

          <View style={{ height: 100 }} />
        </View>
      </ScrollView>

      {/* CTA fix a baix */}
      <View style={styles.cta}>
        {membership === 'actiu' ? (
          <Button icon="check" label="Ja ets membre d'aquesta colla" variant="secondary" size="lg" disabled style={{ flex: 1 }} onPress={() => {}} />
        ) : membership === 'pendent' ? (
          <View style={styles.pendentWrap}>
            <ActivityIndicator size="small" color={colors.primary[600]} />
            <Text style={styles.pendentText}>Sol·licitud pendent d'aprovació</Text>
          </View>
        ) : (
          <Button label="Sol·licitar unir-me" size="lg" loading={joining} style={{ flex: 1 }} onPress={handleJoin} />
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.white },
  loader:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  hero:        { height: 200, position: 'relative' },
  portada:     { width: '100%', height: '100%' },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.3)' },
  heroTop:     { ...StyleSheet.absoluteFillObject, paddingHorizontal: spacing.screenH },
  closeBtnText:{ color: colors.white, fontSize: 14 },
  content:     { paddingHorizontal: spacing.screenH, alignItems: 'center', gap: spacing[4] },
  avatar:      { marginTop: -40 },
  nom:         { ...typography.h1, color: colors.gray[900], textAlign: 'center' },
  localitat:   { ...typography.body, color: colors.gray[500] },
  meta:        { ...typography.caption, color: colors.gray[400] },
  statsRow:    { flexDirection: 'row', backgroundColor: colors.gray[50], borderRadius: radius.md, padding: spacing[3], alignSelf: 'stretch', justifyContent: 'center' },
  stat:        { flex: 1, alignItems: 'center', gap: 2 },
  statNum:     { ...typography.h2, color: colors.gray[900] },
  statLabel:   { ...typography.caption, color: colors.gray[500] },
  statDivider: { width: 1, backgroundColor: colors.gray[200] },
  descripcio:  { ...typography.bodyLg, color: colors.gray[600], textAlign: 'center', lineHeight: 24 },
  richWrap:    { alignSelf: 'stretch' },
  cta:         { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.white, paddingHorizontal: spacing.screenH, paddingTop: spacing[3], paddingBottom: spacing[8], borderTopWidth: 1, borderTopColor: colors.gray[100], flexDirection: 'row', ...shadows.md },
  pendentWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing[3], backgroundColor: colors.primary[50], borderRadius: radius.md, paddingHorizontal: spacing[4], paddingVertical: spacing[4] },
  pendentText: { ...typography.body, color: colors.primary[700], flex: 1 },

  // Open events
  eventsSection:     { alignSelf: 'stretch', gap: spacing[3] },
  eventsSectionTitle:{ ...typography.h2, color: colors.gray[900] },
  eventsList:        { gap: spacing[2] },
  eventCard:         { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.gray[50], borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.gray[100] },
  eventColorBar:     { width: 4, alignSelf: 'stretch' },
  eventCardBody:     { flex: 1, padding: spacing[3], gap: 3 },
  eventTitle:        { ...typography.body, color: colors.gray[900], fontWeight: '700' },
  eventMeta:         { ...typography.caption, color: colors.gray[500] },
  eventFooter:       { flexDirection: 'row', alignItems: 'center', gap: spacing[3], marginTop: 2 },
  eventApuntats:     { ...typography.caption, color: colors.gray[500] },
  eventPlaces:       { ...typography.caption, color: colors.primary[600], fontWeight: '600' },
  eventChevron:      { fontSize: 22, paddingRight: spacing[3], fontWeight: '300' },
})
