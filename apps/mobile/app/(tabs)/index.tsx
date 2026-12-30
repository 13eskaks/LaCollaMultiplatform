import { useCallback, useEffect, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import * as Haptics from 'expo-haptics'
import { isComissio } from '@lacolla/shared'
import { avisaCanvi, useAlEntrar } from '@/lib/dades'
import { useEnfocada } from '@/lib/useEnfocada'
import { balanços, euros, pagaments, type Despesa, type Liquidacio } from '@/lib/deutes'
import { getUsuari, supabase } from '@/lib/supabase'
import { diaLocal, hora, idiomaData, tempsRelatiu } from '@/lib/temps'
import { useAuthStore } from '@/stores/auth'
import { useCollaStore } from '@/stores/colla'
import { useDataCache } from '@/stores/dataCache'
import { useXats, type Grup } from '@/stores/xats'
import { colors, radius, spacing, surfaces, typography } from '@/theme'
import { PrimersPassos } from '@/components/PrimersPassos'
import { Avatar } from '@/components/ui/Avatar'
import { Comptador } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { EventDateBox } from '@/components/ui/EventDateBox'
import { Icon, type IconName } from '@/components/ui/Icon'
import { IconText } from '@/components/ui/IconText'
import { Image } from '@/components/ui/Image'
import { Enrajolat, Sanefa } from '@/components/ui/Rajola'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { SkeletonLlista } from '@/components/ui/Skeleton'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'
import { ImatgeGrup } from '@/components/ui/ImatgeGrup'

interface Dades {
  events: any[]
  anuncis: any[]
  votacions: number
  torn: boolean
  quotes: number
  pendents: number
  rsvp: Record<string, string>
  balanc: number
  deuteDes: string | null
  regals?: { xat: string; titol: string; import: number }[]
}

// Positiu: em deuen. Negatiu: dec. El que dec d'un regal ix a banda.
function resumDeutes(despeses: Despesa[], liquidacions: Liquidacio[], jo: string) {
  const normals = despeses.filter(d => !d.xat_id)
  return {
    balanc: balanços(normals, liquidacions.filter(l => !l.despesa_id))[jo] ?? 0,
    deuteDes: normals.filter(d => d.pagador_id !== jo && d.parts.some(p => p.user_id === jo)).map(d => d.data).sort()[0] ?? null,
    regals: pagaments(despeses, liquidacions).filter(p => p.regal && p.from === jo).map(p => ({ xat: p.regal!.xat_id!, titol: p.regal!.titol!, import: p.amount })),
  }
}

async function carregaInici(collaId: string, comissio: boolean): Promise<Dades | null> {
  const { data: { user } } = await getUsuari()
  if (!user) return null
  // Les quotes periòdiques que ja toquen es creen ací; quasi sempre no n'hi ha cap
  supabase.rpc('genera_quotes', { p_colla: collaId }).then(({ data }) => { if (data) avisaCanvi() })
  const ara = new Date().toISOString()
  const avui = new Date(); avui.setHours(0, 0, 0, 0)
  const dilluns = new Date(avui); dilluns.setDate(dilluns.getDate() - ((dilluns.getDay() + 6) % 7))
  const diumenge = new Date(dilluns); diumenge.setDate(diumenge.getDate() + 6)

  const [events, anuncis, rsvp, votacions, vots, torn, quotes, pendents, despeses, liquidacions] = await Promise.all([
    supabase.from('events').select('id, titol, lloc, data_inici, data_fi, imatge_url, color, limit_places, event_rsvp(user_id, estat)').eq('colla_id', collaId)
      .or(`data_fi.gte.${ara},and(data_fi.is.null,data_inici.gte.${avui.toISOString()})`)
      .order('data_inici').limit(6),
    supabase.from('anuncis').select('id, titol, created_at, profiles(nom)').eq('colla_id', collaId).order('created_at', { ascending: false }).limit(3),
    supabase.from('event_rsvp').select('event_id, estat').eq('user_id', user.id),
    supabase.from('votacions').select('id').eq('colla_id', collaId).or(`data_limit.is.null,data_limit.gte.${ara}`).limit(20),
    supabase.from('vots').select('votacio_id').eq('user_id', user.id),
    supabase.from('torns_neteja').select('id, torn_membres!inner(user_id)').eq('colla_id', collaId).eq('torn_membres.user_id', user.id)
      .gte('data_inici', diaLocal(dilluns)).lte('data_inici', diaLocal(diumenge)).limit(1),
    supabase.from('quotes').select('id', { count: 'exact', head: true }).eq('colla_id', collaId).eq('user_id', user.id).eq('estat', 'pendent'),
    comissio ? supabase.from('colla_membres').select('id', { count: 'exact', head: true }).eq('colla_id', collaId).eq('estat', 'pendent') : null,
    supabase.from('despeses_compartides').select('id, titol, xat_id, import, pagador_id, data, parts:despesa_parts(user_id, pes)').eq('colla_id', collaId),
    supabase.from('liquidacions_tricount').select('pagador_id, receptor_id, import, despesa_id').eq('colla_id', collaId),
  ])
  if (events.error) return null

  const votades = new Set((vots.data ?? []).map((v: any) => v.votacio_id))
  return {
    events: events.data ?? [],
    anuncis: anuncis.data ?? [],
    rsvp: Object.fromEntries((rsvp.data ?? []).map((r: any) => [r.event_id, r.estat])),
    votacions: (votacions.data ?? []).filter((v: any) => !votades.has(v.id)).length,
    torn: (torn.data ?? []).length > 0,
    quotes: quotes.count ?? 0,
    pendents: pendents?.count ?? 0,
    ...resumDeutes((despeses.data ?? []) as Despesa[], liquidacions.data ?? [], user.id),
  }
}

const apuntats = (ev: any) => (ev.event_rsvp ?? []).filter((r: any) => r.estat === 'apuntat').length

export default function IniciScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const enfocada = useEnfocada()
  const profile = useAuthStore(s => s.profile)
  const { colles, collaActiva, setCollaActiva, isComissioActiva } = useCollaStore()
  const grups = useXats(s => s.grups)
  const [refrescant, setRefrescant] = useState(false)
  const [apuntant, setApuntant] = useState(false)
  const collaId = collaActiva?.id
  const clau = `inici_${collaId}`
  const dades = useDataCache(s => s._d[clau]?.v) as Dades | undefined
  const comissio = isComissioActiva()

  const carrega = useCallback(async () => {
    if (!collaId) return
    const noves = await carregaInici(collaId, comissio)
    if (noves) useDataCache.getState().put(`inici_${collaId}`, noves)
  }, [collaId, comissio])

  useAlEntrar(carrega, [carrega])

  // Les altres colles es carreguen per darrere: en canviar de colla ja hi és tot
  useEffect(() => {
    if (!dades) return
    let viu = true
    ;(async () => {
      for (const c of colles) {
        const clauC = `inici_${c.id}`
        if (!viu || useDataCache.getState().get(clauC)) continue
        const d = await carregaInici(c.id, !!c.membership && isComissio(c.membership.rol))
        if (d) useDataCache.getState().put(clauC, d)
      }
    })()
    return () => { viu = false }
  }, [!!dades, colles.length])

  async function commutaRsvp(id: string) {
    if (!dades || !profile) return
    setApuntant(true)
    const hiVaig = dades.rsvp[id] === 'apuntat'
    const { error } = hiVaig
      ? await supabase.from('event_rsvp').delete().eq('event_id', id).eq('user_id', profile.id)
      : await supabase.from('event_rsvp').upsert({ event_id: id, user_id: profile.id, estat: 'apuntat' }, { onConflict: 'event_id,user_id' })
    if (!error) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    await carrega()
    if (collaId) useXats.getState().carrega(collaId)
    setApuntant(false)
  }

  async function refresca() { setRefrescant(true); await carrega(); setRefrescant(false) }

  const h = new Date().getHours()
  const salut = t(h >= 6 && h < 14 ? 'home.greeting.morning' : h >= 14 && h < 21 ? 'home.greeting.afternoon' : 'home.greeting.evening')
  const deuteVell = !!dades?.deuteDes && dades.balanc < -0.005 && Date.now() - new Date(dades.deuteDes + 'T00:00:00').getTime() > 30 * 86400000

  const pendents: { icon: IconName; text: string; ruta: string }[] = !dades ? [] : [
    ...(dades.torn ? [{ icon: 'broom' as const, text: t('inici.torn'), ruta: 'torns' }] : []),
    ...(dades.quotes ? [{ icon: 'coins' as const, text: t('inici.quotes', { count: dades.quotes }), ruta: 'quotes' }] : []),
    ...(dades.votacions ? [{ icon: 'list-checks' as const, text: t('inici.votacions', { count: dades.votacions }), ruta: 'votacions' }] : []),
    ...(dades.pendents ? [{ icon: 'user-plus' as const, text: t('inici.solicituds', { count: dades.pendents }), ruta: 'membres' }] : []),
    ...(dades.balanc < -5 || deuteVell ? [{ icon: 'receipt' as const, text: t('inici.deute', { import: (-dades.balanc).toFixed(2).replace('.', ',') }), ruta: 'tricount' }] : []),
    ...(dades.regals ?? []).map(r => ({ icon: 'gift' as const, text: t('inici.regal', { que: r.titol, import: euros(r.import) }), ruta: `/xat/regal/${r.xat}` })),
  ]
  const meus = grups.filter(g => g.soc_membre)
  const [primer, ...altres] = dades?.events ?? []

  return (
    <View style={styles.pantalla}>
      {enfocada && <StatusBar style="light" />}
      <ScrollView showsVerticalScrollIndicator={false} style={{ backgroundColor: colors.gray[50] }}
        refreshControl={<RefreshControl refreshing={refrescant} onRefresh={refresca} tintColor={colors.white} colors={[colors.primary[600]]} progressViewOffset={insets.top} />}>
        <View style={styles.sobre} />
        <View style={[styles.cap, { paddingTop: insets.top + spacing[4] }]}>
          <View style={styles.capFila}>
            <Text style={styles.salut}>{salut}{profile?.nom ? `, ${profile.nom}` : ''}</Text>
            <Tap onPress={() => router.push('/(tabs)/perfil' as any)} accessibilityLabel={t('tabs.perfil')}>
              <Avatar name={profile?.nom} uri={profile?.avatar_url} size="md" />
            </Tap>
          </View>
          <Text style={styles.nomColla} numberOfLines={2} adjustsFontSizeToFit accessibilityRole="header">{collaActiva?.nom ?? 'LaColla'}</Text>
          <Text style={styles.data}>{new Date().toLocaleDateString(idiomaData(), { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
          {colles.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.colles} contentContainerStyle={{ gap: spacing[2], paddingHorizontal: spacing.screenH }}>
              {colles.map(c => {
                const activa = c.id === collaId
                return (
                  <Tap key={c.id} style={[styles.colla, activa && styles.collaActiva]} onPress={() => setCollaActiva(c.id)} accessibilityState={{ selected: activa }}>
                    <Text style={[styles.collaText, activa && { color: colors.primary[700] }]}>{c.nom}</Text>
                  </Tap>
                )
              })}
            </ScrollView>
          )}
        </View>
        <Sanefa llavor={collaActiva?.nom ?? 'LaColla'} mida={30} />

        {!dades ? <SkeletonLlista /> : (
          <View style={styles.cos}>
            {collaId && <PrimersPassos key={collaId} collaId={collaId} comissio={comissio} />}
            {pendents.length > 0 && (
              <View style={styles.pendents}>
                {pendents.map((p, i) => (
                  <Tap key={p.ruta} style={[styles.pendent, i > 0 && styles.junta]} onPress={() => router.push((p.ruta[0] === '/' ? p.ruta : `/colla/${collaId}/${p.ruta}`) as any)}>
                    <Icon name={p.icon} size={22} color={colors.gold[700]} />
                    <Text style={styles.pendentText}>{p.text}</Text>
                    <Icon name="caret-right" size={16} color={colors.gold[700]} />
                  </Tap>
                ))}
              </View>
            )}

            <View>
              <SectionHeader title={t('inici.proxim')} linkLabel={t('tabs.agenda')} onLinkPress={() => router.push('/(tabs)/agenda' as any)} />
              {!primer ? (
                <View style={styles.targeta}>
                  <EmptyState icon="calendar-dots" title={t('home.empty.events')} subtitle={t('home.empty.events.sub')} actionLabel={t('home.qa.event')} onAction={() => router.push('/event/create')} />
                </View>
              ) : (
                <View style={styles.targeta}>
                  <Tap onPress={() => router.push(`/event/${primer.id}` as any)} activeOpacity={0.95}>
                    <View style={styles.portada}>
                      {primer.imatge_url
                        ? <Image source={{ uri: primer.imatge_url }} style={StyleSheet.absoluteFill} />
                        : <Enrajolat llavor={primer.titol} mida={66} />}
                      <View style={styles.dataPortada}><EventDateBox inici={primer.data_inici} fi={primer.data_fi} /></View>
                    </View>
                    <View style={styles.eventCos}>
                      <Text style={styles.eventTitol}>{primer.titol}</Text>
                      <View style={styles.eventDades}>
                        <IconText icon="clock" style={styles.meta}>{hora(primer.data_inici)}</IconText>
                        <IconText icon="users-three" style={styles.meta}>{primer.limit_places ? `${apuntats(primer)}/${primer.limit_places}` : `${apuntats(primer)}`}</IconText>
                        {primer.lloc ? <IconText icon="map-pin" style={styles.meta} numberOfLines={1} containerStyle={{ flexShrink: 1 }}>{primer.lloc}</IconText> : null}
                      </View>
                    </View>
                  </Tap>
                  <Button style={styles.apuntat} loading={apuntant} onPress={() => commutaRsvp(primer.id)}
                    icon={dades.rsvp[primer.id] === 'apuntat' ? 'check' : 'hand-palm'}
                    variant={dades.rsvp[primer.id] === 'apuntat' ? 'secondary' : 'primary'}
                    label={t(dades.rsvp[primer.id] === 'apuntat' ? 'event.attending' : 'event.join')} />
                </View>
              )}
              {altres.length > 0 && (
                <View style={[styles.targeta, { marginTop: spacing[3] }]}>
                  {altres.map((ev, i) => (
                    <Tap key={ev.id} style={[styles.altre, i > 0 && styles.junta]} onPress={() => router.push(`/event/${ev.id}` as any)}>
                      <EventDateBox inici={ev.data_inici} fi={ev.data_fi} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.altreTitol} numberOfLines={1}>{ev.titol}</Text>
                        <Text style={styles.meta} numberOfLines={1}>{[hora(ev.data_inici), ev.lloc].filter(Boolean).join(' · ')}</Text>
                      </View>
                      {dades.rsvp[ev.id] === 'apuntat' && <Icon name="check-circle" size={22} color={colors.success[500]} />}
                    </Tap>
                  ))}
                </View>
              )}
            </View>

            <View>
              <SectionHeader title={t('inici.grups')} linkLabel={t('home.seeAll')} onLinkPress={() => router.push('/(tabs)/xats' as any)} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sagnat} contentContainerStyle={styles.grups}>
                {meus.map(g => <GrupRajola key={g.id} g={g} onPress={() => router.push(`/grup/${g.id}` as any)} />)}
                <Tap style={styles.grup} onPress={() => router.push('/grup/create' as any)}>
                  <View style={styles.nouGrup}><Icon name="plus" size={28} color={colors.primary[600]} /></View>
                  <Text style={styles.grupNom} numberOfLines={2}>{t('xats.nouGrup')}</Text>
                </Tap>
              </ScrollView>
            </View>

            {dades.anuncis.length > 0 && (
              <View>
                <SectionHeader title={t('modul.anuncis')} linkLabel={t('home.seeAll')} onLinkPress={() => router.push(`/colla/${collaId}/anuncis` as any)} />
                <View style={styles.targeta}>
                  {dades.anuncis.map((a, i) => (
                    <Tap key={a.id} style={[styles.anunci, i > 0 && styles.junta]} onPress={() => router.push(`/colla/${collaId}/anuncis/${a.id}` as any)}>
                      <Text style={styles.altreTitol} numberOfLines={2}>{a.titol}</Text>
                      <Text style={styles.meta}>{[a.profiles?.nom, tempsRelatiu(a.created_at)].filter(Boolean).join(' · ')}</Text>
                    </Tap>
                  ))}
                </View>
              </View>
            )}

            <View style={styles.accions}>
              <Button style={{ flex: 1 }} variant="secondary" icon="calendar-dots" label={t('home.qa.event')} onPress={() => router.push('/event/create')} />
              {comissio && <Button style={{ flex: 1 }} variant="secondary" icon="megaphone" label={t('home.qa.anunci')} onPress={() => router.push(`/colla/${collaId}/anuncis/create` as any)} />}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  )
}

function GrupRajola({ g, onPress }: { g: Grup; onPress: () => void }) {
  return (
    <Tap style={styles.grup} onPress={onPress}>
      <ImatgeGrup nom={g.nom} icona={g.icona} size={76} />
      {g.no_llegits > 0 && <View style={styles.grupAvis}><Comptador n={g.no_llegits} /></View>}
      <Text style={styles.grupNom} numberOfLines={2}>{g.nom}</Text>
    </Tap>
  )
}

const styles = StyleSheet.create({
  pantalla:    { flex: 1, backgroundColor: colors.primary[600] },
  // En estirar cap avall a iOS es veu blau, no blanc
  sobre:       { position: 'absolute', top: -600, left: 0, right: 0, height: 600, backgroundColor: colors.primary[600] },
  cap:         { backgroundColor: colors.primary[600], paddingBottom: spacing[5] },
  capFila:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.screenH, marginBottom: spacing[4] },
  salut:       { ...typography.bodyLg, color: colors.primary[100], flex: 1 },
  nomColla:    { ...typography.mega, color: colors.white, paddingHorizontal: spacing.screenH },
  data:        { ...typography.body, color: colors.gold[300], paddingHorizontal: spacing.screenH, marginTop: 4 },
  colles:      { marginTop: spacing[4], flexGrow: 0 },
  colla:       { borderWidth: 1, borderColor: colors.primary[300], borderRadius: radius.xs, paddingHorizontal: 14, minHeight: 38, justifyContent: 'center' },
  collaActiva: { backgroundColor: colors.white, borderColor: colors.white },
  collaText:   { ...typography.label, color: colors.white },
  cos:         { padding: spacing.screenH, gap: spacing[8], paddingBottom: spacing[10] },
  junta:       { borderTopWidth: 1, borderTopColor: colors.gray[200] },
  pendents:    { backgroundColor: colors.gold[50], borderRadius: radius.md, borderWidth: 1, borderColor: colors.gold[300] },
  pendent:     { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 52, paddingHorizontal: spacing[4], paddingVertical: spacing[2], borderTopColor: colors.gold[100] },
  pendentText: { ...typography.body, fontWeight: '600', color: colors.gray[800], flex: 1 },
  targeta:     { backgroundColor: colors.white, borderRadius: radius.md, overflow: 'hidden', ...surfaces.card },
  portada:     { height: 132, backgroundColor: colors.primary[100] },
  dataPortada: { position: 'absolute', left: spacing[4], bottom: -spacing[4] },
  eventCos:    { padding: spacing[4], paddingTop: spacing[6] + 2, gap: spacing[2] },
  eventTitol:  { ...typography.h1, color: colors.gray[900] },
  eventDades:  { flexDirection: 'row', gap: spacing[4] },
  meta:        { ...typography.body, color: colors.gray[500] },
  apuntat:     { marginHorizontal: spacing[4], marginBottom: spacing[4] },
  altre:       { flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: spacing[3] },
  altreTitol:  { ...typography.h3, color: colors.gray[900] },
  sagnat:      { marginHorizontal: -spacing.screenH },
  grups:       { gap: spacing[4], paddingHorizontal: spacing.screenH, paddingTop: 6 },
  grup:        { width: 80, alignItems: 'center', gap: 6 },
  grupNom:     { ...typography.caption, fontWeight: '600', color: colors.gray[800], textAlign: 'center' },
  grupAvis:    { position: 'absolute', top: -6, right: -4 },
  nouGrup:     { width: 76, height: 76, borderRadius: 5, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary[300], justifyContent: 'center', alignItems: 'center' },
  anunci:      { padding: spacing[4], gap: 2 },
  accions:     { flexDirection: 'row', gap: spacing[3] },
})
