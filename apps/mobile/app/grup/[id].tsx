import { useCallback, useState } from 'react'
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { confirma } from '@/lib/confirma'
import { useAlEntrar } from '@/lib/dades'
import { useEnfocada } from '@/lib/useEnfocada'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { useCollaStore } from '@/stores/colla'
import { useDataCache } from '@/stores/dataCache'
import { useXats, type Grup, type Xat } from '@/stores/xats'
import { colors, spacing, typography } from '@/theme'
import { FilaXat } from '@/components/xats/FilaXat'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button, IconButton } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Full } from '@/components/ui/Full'
import { Icon } from '@/components/ui/Icon'
import { IconText } from '@/components/ui/IconText'
import { ListItem } from '@/components/ui/ListItem'
import { Sanefa } from '@/components/ui/Rajola'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { useTorna } from '@/lib/enrere'
import { SkeletonLlista } from '@/components/ui/Skeleton'
import { Tap } from '@/components/ui/Tap'
import { CampTitol } from '@/components/ui/CampTitol'
import { Text } from '@/components/ui/Text'
import { ImatgeGrup } from '@/components/ui/ImatgeGrup'

interface Membre { user_id: string; nom: string; avatar_url: string | null; rol: 'admin' | 'membre' }
interface Dades { xats: Xat[]; membres: Membre[] }

export default function GrupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const torna = useTorna()
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const enfocada = useEnfocada()
  const jo = useAuthStore(s => s.session?.user.id)
  const { collaActiva, colles, setCollaActiva } = useCollaStore()
  const collaId = collaActiva?.id ?? null
  const grup = useXats(s => s.grups.find(g => g.id === id)) as Grup | undefined
  const { carregat, carrega: carregaGrups } = useXats()
  const dades = useDataCache(s => s._d[`grup_${id}`]?.v) as Dades | undefined
  const [full, setFull] = useState<'menu' | 'subxat' | 'membres' | null>(null)
  const [titol, setTitol] = useState('')
  const [ocupat, setOcupat] = useState(false)
  const [refrescant, setRefrescant] = useState(false)

  const carrega = useCallback(async () => {
    const [xats, membres] = await Promise.all([
      supabase.rpc('llista_xats', { p_grup: id }),
      supabase.rpc('llista_membres_grup', { p_grup: id }),
    ])
    if (!xats.error && !membres.error) useDataCache.getState().put(`grup_${id}`, { xats: xats.data ?? [], membres: membres.data ?? [] })
  }, [id])

  // `ultim_at` canvia quan arriba un missatge a qualsevol xat del grup
  useAlEntrar(carrega, [carrega, grup?.ultim_at, grup?.no_llegits])
  useFocusEffect(useCallback(() => { carregaGrups(collaId) }, [collaId]))

  const obri = useCallback((x: Xat) => router.push(`/xat/${x.id}` as any), [])
  const falla = (e: { message: string }) => Alert.alert(t('common.error'), e.message)

  if (!grup) {
    return (
      <View style={[styles.buit, { paddingTop: insets.top }]}>
        <ScreenHeader title={t('grup')} />
        {carregat ? <EmptyState icon="lock-simple" title={t('grup.noTrobat')} subtitle={t('grup.noTrobat.sub')} /> : <SkeletonLlista />}
      </View>
    )
  }

  const socAdmin = !!dades?.membres.some(m => m.user_id === jo && m.rol === 'admin') || !!dades?.xats.some(x => x.puc_moderar)
  const deLaColla = colles.some(c => c.id === grup.colla_id)
  const general = dades?.xats.filter(x => x.es_general) ?? []
  const events = dades?.xats.filter(x => x.event_id) ?? []
  const temes = dades?.xats.filter(x => !x.event_id && !x.es_general) ?? []

  async function uneix() {
    if (!jo) return
    setOcupat(true)
    const { error } = await supabase.from('grup_membres').insert({ grup_id: id, user_id: jo })
    if (error) falla(error)
    await Promise.all([carregaGrups(collaId), carrega()])
    setOcupat(false)
  }

  async function ix() {
    setFull(null)
    if (!jo || !(await confirma(t('grup.eixir'), t('grup.eixir.sub'), t('grup.eixir'), t('common.cancel')))) return
    const { error } = await supabase.from('grup_membres').delete().eq('grup_id', id).eq('user_id', jo)
    if (error) return falla(error)
    torna()
    carregaGrups(collaId)
  }

  async function elimina() {
    setFull(null)
    if (!(await confirma(t('grup.eliminar'), t('grup.eliminar.sub'), t('common.delete'), t('common.cancel')))) return
    const { error } = await supabase.from('grups').delete().eq('id', id)
    if (error) return falla(error)
    torna()
    carregaGrups(collaId)
  }

  async function creaSubxat() {
    if (!titol.trim()) return
    setOcupat(true)
    const { data, error } = await supabase.rpc('crear_subxat', { p_grup: id, p_titol: titol })
    setOcupat(false)
    if (error) return falla(error)
    setFull(null); setTitol('')
    router.push(`/xat/${data}` as any)
  }

  function nouEvent() {
    if (grup!.colla_id !== collaId) setCollaActiva(grup!.colla_id)
    router.push({ pathname: '/event/create', params: { grupId: id } } as any)
  }

  return (
    <View style={styles.pantalla}>
      {enfocada && <StatusBar style="light" />}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={refrescant} tintColor={colors.white} onRefresh={async () => { setRefrescant(true); await Promise.all([carrega(), carregaGrups(collaId)]); setRefrescant(false) }} />}>
        <View style={styles.sobre} />
        <View style={[styles.cap, { paddingTop: insets.top + spacing[2] }]}>
          <View style={styles.barra}>
            <IconButton icon="arrow-left" label={t('common.back')} color={colors.white} onPress={torna} />
            {grup.soc_membre && <IconButton icon="dots-three" label={t('common.more')} color={colors.white} size={28} onPress={() => setFull('menu')} />}
          </View>
          <View style={styles.identitat}>
            <Tap disabled={!socAdmin} accessibilityLabel={t('grup.imatge')} onPress={() => router.push({ pathname: '/grup/create', params: { grupId: id } } as any)}>
              <ImatgeGrup nom={grup.nom} icona={grup.icona} size={92} />
              {socAdmin && <View style={styles.canvia}><Icon name="camera" size={16} color={colors.primary[600]} /></View>}
            </Tap>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.nom} accessibilityRole="header">{grup.nom}</Text>
              <IconText icon={grup.visibilitat === 'public' ? 'globe' : 'lock-simple'} style={styles.visibilitat}>
                {t(grup.visibilitat === 'public' ? 'grup.public' : 'grup.colla')} · {grup.colla_nom}
              </IconText>
            </View>
          </View>
          {grup.descripcio ? <Text style={styles.descripcio}>{grup.descripcio}</Text> : null}
          <Tap style={styles.membres} disabled={!grup.soc_membre} onPress={() => setFull('membres')}>
            {(dades?.membres ?? []).slice(0, 6).map(m => <Avatar key={m.user_id} name={m.nom} uri={m.avatar_url} size="sm" style={styles.cara} />)}
            <Text style={[styles.membresText, !!dades?.membres.length && { marginLeft: 14 }]}>{t('xats.nMembres', { count: grup.membres })}</Text>
          </Tap>
        </View>
        <Sanefa llavor={grup.nom} mida={26} />

        {!grup.soc_membre ? (
          <View style={styles.entra}>
            <Text style={styles.entraText}>{t('grup.entra.sub')}</Text>
            <Button size="lg" icon="sign-in" label={t('grup.entra')} loading={ocupat} onPress={uneix} style={{ alignSelf: 'stretch' }} />
          </View>
        ) : !dades ? <SkeletonLlista n={3} /> : (
          <>
            {general.map(x => <FilaXat key={x.id} xat={x} onPress={obri} />)}

            <Seccio titol={t('grup.events')} accio={deLaColla ? t('home.qa.event') : undefined} onAccio={nouEvent} />
            {events.length ? events.map(x => <FilaXat key={x.id} xat={x} onPress={obri} />) : <Text style={styles.cap0}>{t('grup.events.buit')}</Text>}

            <Seccio titol={t('grup.temes')} accio={t('grup.nouSubxat')} onAccio={() => setFull('subxat')} />
            {temes.length ? temes.map(x => <FilaXat key={x.id} xat={x} onPress={obri} />) : <Text style={styles.cap0}>{t('grup.temes.buit')}</Text>}
          </>
        )}
      </ScrollView>

      <Full visible={full === 'subxat'} onClose={() => setFull(null)} title={t('grup.nouSubxat')}>
        <Text style={styles.fullText}>{t('grup.nouSubxat.sub')}</Text>
        <CampTitol value={titol} onChangeText={setTitol} maxLength={80} autoFocus placeholder={t('grup.nouSubxat.ph')} accessibilityLabel={t('grup.nouSubxat')} returnKeyType="done" onSubmitEditing={creaSubxat} />
        <Button size="lg" label={t('common.create')} loading={ocupat} disabled={!titol.trim()} onPress={creaSubxat} />
      </Full>

      <Full visible={full === 'membres'} onClose={() => setFull(null)} title={t('xats.nMembres', { count: grup.membres })}>
        <View>
          {(dades?.membres ?? []).map(m => (
            <View key={m.user_id} style={styles.membre}>
              <Avatar name={m.nom} uri={m.avatar_url} />
              <Text style={styles.membreNom}>{m.nom}</Text>
              {m.rol === 'admin' && <Badge label="Admin" variant="primary" size="sm" />}
            </View>
          ))}
        </View>
      </Full>

      <Full visible={full === 'menu'} onClose={() => setFull(null)} title={grup.nom}>
        <View style={{ marginHorizontal: -spacing[4], gap: spacing[1] }}>
          <ListItem icon="users-three" title={t('grup.membres')} onPress={() => setFull('membres')} />
          {socAdmin && <ListItem icon="pencil-simple" title={t('grup.editar')} onPress={() => { setFull(null); router.push({ pathname: '/grup/create', params: { grupId: id } } as any) }} />}
          <ListItem icon="sign-out" title={t('grup.eixir')} chevron={false} onPress={ix} />
          {socAdmin && <ListItem icon="trash" danger title={t('grup.eliminar')} chevron={false} onPress={elimina} />}
        </View>
      </Full>
    </View>
  )
}

function Seccio({ titol, accio, onAccio }: { titol: string; accio?: string; onAccio: () => void }) {
  return (
    <View style={styles.seccio}>
      <Text style={styles.seccioTitol} accessibilityRole="header">{titol}</Text>
      {accio && <Button size="sm" variant="secondary" icon="plus" label={accio} onPress={onAccio} />}
    </View>
  )
}

const styles = StyleSheet.create({
  pantalla:    { flex: 1, backgroundColor: colors.white },
  buit:        { flex: 1, backgroundColor: colors.white },
  sobre:       { position: 'absolute', top: -600, left: 0, right: 0, height: 600, backgroundColor: colors.primary[600] },
  cap:         { backgroundColor: colors.primary[600], paddingHorizontal: spacing.screenH, paddingBottom: spacing[5] },
  barra:       { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -10, marginBottom: spacing[3] },
  identitat:   { flexDirection: 'row', alignItems: 'center', gap: spacing[4] },
  canvia:      { position: 'absolute', right: -7, bottom: -7, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.gray[200] },
  nom:         { ...typography.display, color: colors.white },
  visibilitat: { ...typography.bodySm, color: colors.primary[100] },
  descripcio:  { ...typography.body, color: colors.primary[50], marginTop: spacing[4] },
  membres:     { flexDirection: 'row', alignItems: 'center', marginTop: spacing[4], minHeight: 34, alignSelf: 'flex-start' },
  cara:        { marginRight: -8, borderWidth: 2, borderColor: colors.white },
  membresText: { ...typography.label, color: colors.gold[300] },
  entra:       { padding: spacing.screenH, paddingTop: spacing[8], gap: spacing[5], alignItems: 'center' },
  entraText:   { ...typography.bodyLg, color: colors.gray[600], textAlign: 'center' },
  seccio:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.screenH, paddingTop: spacing[6], paddingBottom: spacing[2] },
  seccioTitol: { ...typography.h2, color: colors.gray[900] },
  cap0:        { ...typography.body, color: colors.gray[500], paddingHorizontal: spacing.screenH, paddingBottom: spacing[2] },
  fullText:    { ...typography.body, color: colors.gray[600] },
  membre:      { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingVertical: spacing[2] },
  membreNom:   { ...typography.body, fontWeight: '500', color: colors.gray[900], flex: 1 },
})
