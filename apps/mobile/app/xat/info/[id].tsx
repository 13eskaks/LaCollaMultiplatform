import { useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { confirma } from '@/lib/confirma'
import { useTorna } from '@/lib/enrere'
import { supabase } from '@/lib/supabase'
import { horaODia } from '@/lib/temps'
import { useAuthStore } from '@/stores/auth'
import { useCollaStore } from '@/stores/colla'
import { useDataCache } from '@/stores/dataCache'
import { useXats, type Missatge, type Xat } from '@/stores/xats'
import { colors, radius, spacing, typography } from '@/theme'
import { QuiHaVotat } from '@/components/xats/Enquesta'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Emoji, TextTitol } from '@/components/ui/Emoji'
import { EmptyState } from '@/components/ui/EmptyState'
import { Full } from '@/components/ui/Full'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Image } from '@/components/ui/Image'
import { ImatgeGrup } from '@/components/ui/ImatgeGrup'
import { Input } from '@/components/ui/Input'
import { ListItem } from '@/components/ui/ListItem'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { Segments } from '@/components/ui/Segments'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'
import { VisorFotos } from '@/components/ui/VisorFotos'

interface Persona { user_id: string; nom: string; avatar_url: string | null; rol: string }
type Pestanya = 'fotos' | 'enllaços' | 'enquestes'
type Peça = Pick<Missatge, 'id' | 'text' | 'image_url' | 'enquesta' | 'autor_nom' | 'created_at'>
const ENLLAÇ = /(https?:\/\/|www\.)[^\s<>"]+/gi

/** Tot el que hi ha darrere d'un xat: qui hi és, fotos, enllaços, enquestes i ajustos. */
export default function InfoXat() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const torna = useTorna()
  const { t } = useTranslation()
  const jo = useAuthStore(s => s.session?.user.id)
  const [xat, setXat] = useState<Xat | null>(() => useDataCache.getState().get<Xat>(`xat_${id}`) ?? null)
  const [gent, setGent] = useState<Persona[] | null>(null)
  const [coses, setCoses] = useState<Peça[] | null>(null)
  const [pestanya, setPestanya] = useState<Pestanya>('fotos')
  const [visor, setVisor] = useState<number | null>(null)
  const [vots, setVots] = useState<Peça | null>(null)
  const [tots, setTots] = useState(false)
  const [nouNom, setNouNom] = useState<string | null>(null)

  const refresca = useCallback(async () => {
    const { data } = await supabase.rpc('llista_xats', { p_xat: id })
    if (data?.[0]) { setXat(data[0]); useDataCache.getState().put(`xat_${id}`, data[0]) }
    useXats.getState().carrega(useCollaStore.getState().collaActiva?.id ?? null)
  }, [id])

  useEffect(() => {
    refresca()
    supabase.rpc('llista_participants', { p_xat: id }).then(({ data }) => setGent(data ?? []))
    supabase.from('xat_missatges').select('id, text, image_url, enquesta, autor_nom, created_at').eq('xat_id', id).eq('eliminat', false)
      .or('image_url.not.is.null,enquesta.not.is.null,text.ilike.*http*,text.ilike.*www.*').order('created_at', { ascending: false }).limit(300)
      .then(({ data }) => setCoses((data as Peça[]) ?? []))
  }, [id])

  const { fotos, enllaços, enquestes } = useMemo(() => ({
    fotos: (coses ?? []).filter(m => m.image_url),
    enllaços: (coses ?? []).flatMap(m => (m.text.match(ENLLAÇ) ?? []).map(url => ({ m, url }))),
    enquestes: (coses ?? []).filter(m => m.enquesta),
  }), [coses])

  if (!xat) return <SafeAreaView style={styles.pantalla} edges={['top']}><ScreenHeader title={t('xat.info')} /><ActivityIndicator color={colors.primary[600]} style={{ margin: spacing[8] }} /></SafeAreaView>

  const titol = xat.es_general ? xat.grup_nom ?? '' : xat.titol
  const editable = !xat.event_id && !xat.es_general && !xat.aniversari_de && (xat.creador_id === jo || xat.puc_moderar)

  async function canvia(fes: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await fes
    if (error) Alert.alert(t('common.error'), error.message)
    else await refresca()
    return !error
  }
  const participants = () => supabase.from('xat_participants')
  const segueix = () => canvia(xat.segueix
    ? participants().delete().eq('xat_id', id).eq('user_id', jo!)
    : participants().insert({ xat_id: id, user_id: jo! }))
  const silencia = () => canvia(participants().update({ silenciat: !xat.silenciat }).eq('xat_id', id).eq('user_id', jo!))
  async function elimina() {
    if (!(await confirma(t('xat.eliminar'), t('xat.eliminar.sub'), t('common.delete'), t('common.cancel')))) return
    if (await canvia(supabase.from('xats').delete().eq('id', id))) router.dismissTo('/(tabs)/xats' as any)
  }

  const accions: { icon: IconName; text: string; fes: () => void; actiu?: boolean }[] = [
    ...(xat.segueix ? [{ icon: (xat.silenciat ? 'bell-slash' : 'bell') as IconName, text: t(xat.silenciat ? 'xat.silenciat' : 'xat.avisos'), fes: silencia, actiu: !xat.silenciat }]
      : [{ icon: 'eye' as const, text: t('xat.seguir'), fes: segueix }]),
    ...(xat.event_id ? [{ icon: 'calendar-dots' as const, text: t('xat.event'), fes: () => router.push(`/event/${xat.event_id}` as any) }] : []),
    ...(xat.aniversari_de ? [{ icon: 'gift' as const, text: t('regal'), fes: () => router.push(`/xat/regal/${id}` as any) }] : []),
    ...(xat.aniversari_de ? [{ icon: 'calendar-dots' as const, text: t('aniversari.sorpresa'), fes: () => router.push({ pathname: '/event/create', params: { titol: xat.titol, exclou: xat.aniversari_de, aniversari: xat.aniversari_de } } as any) }] : []),
    ...(xat.grup_id ? [{ icon: 'users-three' as const, text: t('xat.grup'), fes: () => router.dismissTo(`/grup/${xat.grup_id}` as any) }] : []),
  ]

  return (
    <SafeAreaView style={styles.pantalla} edges={['top']}>
      <ScreenHeader title={t('xat.info')} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing[12] }}>
        <View style={styles.cap}>
          {xat.aniversari_de ? <Emoji e="🎂" size={104} /> : <ImatgeGrup nom={titol} icona={xat.grup_icona ?? (xat.event_id ? 'calendar-dots' : undefined)} size={104} />}
          <TextTitol style={styles.titol} accessibilityRole="header">{titol}</TextTitol>
          <Text style={styles.sub}>{[xat.es_general ? t('xats.general') : xat.grup_nom, t('xat.participants', { count: xat.participants })].filter(Boolean).join(' · ')}</Text>
          {xat.aniversari_de && <Text style={styles.secret}>{t('aniversari.secret')}</Text>}
          <View style={styles.accions}>
            {accions.map(a => (
              <Tap key={a.icon + a.text} style={styles.accio} onPress={a.fes}>
                <Icon name={a.icon} size={24} color={colors.primary[600]} />
                <Text style={styles.accioText} numberOfLines={1}>{a.text}</Text>
              </Tap>
            ))}
          </View>
        </View>

        <View style={styles.seccio}>
          <Segments<Pestanya> valor={pestanya} onChange={setPestanya} opcions={[
            { key: 'fotos', label: `${t('xat.info.fotos')}${fotos.length ? ` ${fotos.length}` : ''}` },
            { key: 'enllaços', label: `${t('xat.info.enllacos')}${enllaços.length ? ` ${enllaços.length}` : ''}` },
            { key: 'enquestes', label: `${t('xat.info.enquestes')}${enquestes.length ? ` ${enquestes.length}` : ''}` },
          ]} />
          {!coses ? <ActivityIndicator color={colors.primary[600]} style={{ margin: spacing[6] }} />
            : pestanya === 'fotos' ? (fotos.length === 0 ? <Buit icon="image" text={t('xat.info.senseFotos')} /> : (
              <View style={styles.graella}>
                {fotos.map((m, i) => (
                  <Tap key={m.id} style={styles.foto} onPress={() => setVisor(i)} accessibilityLabel={`${t('xats.foto')}, ${m.autor_nom}`}>
                    <Image source={{ uri: m.image_url }} style={StyleSheet.absoluteFill} />
                  </Tap>
                ))}
              </View>
            )) : pestanya === 'enllaços' ? (enllaços.length === 0 ? <Buit icon="link" text={t('xat.info.senseEnllacos')} /> : (
              <View style={styles.llista}>
                {enllaços.map(({ m, url }, i) => <ListItem key={i} icon="link" title={url.replace(/^https?:\/\/(www\.)?/, '')} subtitle={`${m.autor_nom} · ${horaODia(m.created_at)}`} onPress={() => { Linking.openURL(/^http/i.test(url) ? url : `https://${url}`).catch(() => {}) }} />)}
              </View>
            )) : enquestes.length === 0 ? <Buit icon="chart-bar-horizontal" text={t('xat.info.senseEnquestes')} /> : (
              <View style={styles.llista}>
                {enquestes.map(m => <ListItem key={m.id} icon="chart-bar-horizontal" title={m.text} subtitle={`${m.autor_nom} · ${t('enquesta.vots', { count: Object.keys(m.enquesta!.vots).length })}`} onPress={() => setVots(m)} />)}
              </View>
            )}
        </View>

        <View style={styles.seccio}>
          <Text style={styles.seccioTitol}>{t('modul.membres')}{gent ? ` · ${gent.length}` : ''}</Text>
          {!gent ? <ActivityIndicator color={colors.primary[600]} style={{ margin: spacing[6] }} /> : (tots ? gent : gent.slice(0, 8)).map(g => (
            <View key={g.user_id} style={styles.membre}>
              <Avatar name={g.nom} uri={g.avatar_url} size="lg" />
              <Text style={styles.membreNom}>{g.nom}{g.user_id === jo ? ` (${t('xat.jo')})` : ''}</Text>
              {g.rol === 'admin' && <View><Badge label="Admin" icon="crown" variant="premium" size="sm" /></View>}
            </View>
          ))}
          {!tots && (gent?.length ?? 0) > 8 && <Button variant="ghost" label={t('xat.info.tots', { count: gent!.length })} onPress={() => setTots(true)} />}
        </View>

        <View style={styles.seccio}>
          <View style={styles.llista}>
            {!xat.es_general && xat.segueix && <ListItem icon="eye-slash" title={t('xat.deixa')} subtitle={t('xat.deixa.sub')} chevron={false} onPress={async () => { if (await segueix()) torna() }} />}
            {editable && <ListItem icon="pencil-simple" title={t('xat.nom')} onPress={() => setNouNom(xat.titol)} />}
            {editable && <ListItem icon="trash" danger title={t('xat.eliminar')} chevron={false} onPress={elimina} />}
          </View>
        </View>
      </ScrollView>

      <VisorFotos fotos={fotos.map(m => ({ uri: m.image_url!, peu: `${m.autor_nom} · ${horaODia(m.created_at)}` }))} inici={visor} onClose={() => setVisor(null)} />
      <Full visible={!!vots} onClose={() => setVots(null)} title={vots?.text ?? ''}>{vots?.enquesta && <QuiHaVotat enquesta={vots.enquesta} />}</Full>
      <Full visible={nouNom !== null} onClose={() => setNouNom(null)} title={t('xat.nom')}
        peu={<Button size="lg" label={t('common.save')} disabled={!nouNom?.trim()} onPress={async () => { if (await canvia(supabase.from('xats').update({ titol: nouNom!.trim() }).eq('id', id))) setNouNom(null) }} />}>
        <Input value={nouNom ?? ''} onChangeText={setNouNom} maxLength={80} autoFocus accessibilityLabel={t('xat.nom')} />
      </Full>
    </SafeAreaView>
  )
}

const Buit = ({ icon, text }: { icon: IconName; text: string }) => (
  <View style={styles.buit}><Icon name={icon} size={30} color={colors.gray[300]} /><Text style={styles.sub}>{text}</Text></View>
)

const styles = StyleSheet.create({
  pantalla:  { flex: 1, backgroundColor: colors.white },
  cap:       { alignItems: 'center', gap: spacing[2], paddingTop: spacing[8], paddingHorizontal: spacing[6], paddingBottom: spacing[6] },
  titol:     { ...typography.display, color: colors.gray[900], textAlign: 'center', marginTop: spacing[3] },
  sub:       { ...typography.body, color: colors.gray[500], textAlign: 'center' },
  secret:    { ...typography.body, color: colors.gold[700], textAlign: 'center' },
  accions:   { flexDirection: 'row', gap: spacing[3], marginTop: spacing[5], alignSelf: 'stretch' },
  accio:     { flex: 1, minHeight: 76, borderRadius: radius.lg, backgroundColor: colors.primary[50], alignItems: 'center', justifyContent: 'center', gap: spacing[1], paddingHorizontal: spacing[1] },
  accioText: { ...typography.label, color: colors.primary[700] },
  seccio:    { borderTopWidth: 8, borderTopColor: colors.gray[50], paddingVertical: spacing[4] },
  seccioTitol: { ...typography.h2, color: colors.gray[900], paddingHorizontal: spacing.screenH, paddingVertical: spacing[2] },
  graella:   { flexDirection: 'row', flexWrap: 'wrap', gap: 3, paddingTop: spacing[4] },
  foto:      { width: '32.6%', aspectRatio: 1, backgroundColor: colors.gray[100] },
  llista:    { paddingHorizontal: spacing[1], paddingTop: spacing[2] },
  buit:      { alignItems: 'center', gap: spacing[2], paddingVertical: spacing[8], paddingHorizontal: spacing[6] },
  membre:    { flexDirection: 'row', alignItems: 'center', gap: spacing[4], minHeight: 68, paddingHorizontal: spacing.screenH },
  membreNom: { ...typography.bodyLg, color: colors.gray[900], flex: 1 },
})
