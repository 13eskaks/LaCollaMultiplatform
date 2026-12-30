import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Alert, AppState, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { triaFoto } from '@/lib/fotos'
import { confirma } from '@/lib/confirma'
import { supabase } from '@/lib/supabase'
import { diaLocal, hora, nomDelDia } from '@/lib/temps'
import { pujaImatge } from '@/lib/upload'
import { uuid } from '@/lib/uuid'
import { useAuthStore } from '@/stores/auth'
import { useCollaStore } from '@/stores/colla'
import { useDataCache } from '@/stores/dataCache'
import { useXats, type Missatge, type Xat } from '@/stores/xats'
import { colors, radius, spacing, typography } from '@/theme'
import { AreaText } from '@/components/ui/AreaText'
import { VisorFotos } from '@/components/ui/VisorFotos'
import { Avatar, colorDe } from '@/components/ui/Avatar'
import { Button, IconButton } from '@/components/ui/Button'
import { Enquesta, FormEnquesta, QuiHaVotat, type DadesEnquesta } from '@/components/xats/Enquesta'
import { PanellEmojis, TextAmbEmojis } from '@/components/ui/Emoji'
import { pla, trossos } from '@/components/ui/emojis.data'
import { EmptyState } from '@/components/ui/EmptyState'
import { Full } from '@/components/ui/Full'
import { Icon } from '@/components/ui/Icon'
import { Image } from '@/components/ui/Image'
import { ListItem } from '@/components/ui/ListItem'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

const PAGINA = 40

// Del més nou al més vell, sense repetits: el mateix missatge pot arribar per
// l'enviament, per temps real i en recarregar.
function fusiona(actuals: Missatge[], nous: Missatge[]) {
  const per = new Map(actuals.map(m => [m.id, m]))
  for (const m of nous) per.set(m.id, m)
  return [...per.values()].sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0))
}

export default function XatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const jo = useAuthStore(s => s.session?.user.id)
  const profile = useAuthStore(s => s.profile)

  const [xat, setXat] = useState<Xat | null>(() => useDataCache.getState().get<Xat>(`xat_${id}`) ?? null)
  const [missatges, setMissatges] = useState<Missatge[]>(() => useDataCache.getState().get<Missatge[]>(`missatges_${id}`) ?? [])
  const [estat, setEstat] = useState<'carregant' | 'llest' | 'error' | 'prohibit'>('carregant')
  const [hiHaMes, setHiHaMes] = useState(false)
  const [text, setText] = useState('')
  const [resposta, setResposta] = useState<Missatge | null>(null)
  const [triat, setTriat] = useState<Missatge | null>(null)
  const [menu, setMenu] = useState<'afig' | 'enquesta' | null>(null)
  const [visor, setVisor] = useState<string | null>(null)
  const [vots, setVots] = useState<string | null>(null)
  const [emojis, setEmojis] = useState(false)
  const seleccio = useRef<number | null>(null)
  const [pujant, setPujant] = useState(false)
  const carregantMes = useRef(false)
  const camp = useRef<any>(null)

  const refrescaLlista = () => useXats.getState().carrega(useCollaStore.getState().collaActiva?.id ?? null)
  const marcaLlegit = useCallback(() => supabase.rpc('marca_llegit', { p_xat: id }).then(refrescaLlista), [id])

  const carregaXat = useCallback(async () => {
    const { data, error } = await supabase.rpc('llista_xats', { p_xat: id })
    if (error) return setEstat('error')
    if (!data?.length) return setEstat('prohibit')
    setXat(data[0])
    useDataCache.getState().put(`xat_${id}`, data[0])
  }, [id])

  const carregaUltims = useCallback(async () => {
    const { data, error } = await supabase.from('xat_missatges').select('*').eq('xat_id', id).order('created_at', { ascending: false }).limit(PAGINA)
    if (error) return setEstat(e => (e === 'carregant' ? 'error' : e))
    setMissatges(actuals => {
      // Si la pàgina nova no enllaça amb el que hi havia, hi hauria un forat enmig
      const enllaça = data.length < PAGINA || actuals.some(m => m.id === data[data.length - 1]?.id)
      return fusiona(enllaça ? actuals : actuals.filter(m => m.estat), data)
    })
    setHiHaMes(data.length === PAGINA)
    setEstat(e => (e === 'prohibit' ? e : 'llest'))
    useDataCache.getState().put(`missatges_${id}`, data)
  }, [id])

  useEffect(() => {
    let viu = true
    const tot = () => { carregaXat(); carregaUltims(); marcaLlegit() }
    let primera = true
    tot()
    const canal = supabase.channel(`xat-${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'xat_missatges', filter: `xat_id=eq.${id}` }, p => {
        if (!viu) return
        const nou = p.new as Missatge
        setMissatges(m => fusiona(m, [nou]))
        if (nou.user_id !== useAuthStore.getState().session?.user.id && AppState.currentState === 'active') marcaLlegit()
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'xat_missatges', filter: `xat_id=eq.${id}` }, p => {
        if (viu) setMissatges(m => m.map(x => (x.id === p.new.id ? p.new as Missatge : x)))
      })
      .subscribe(s => {
        if (s !== 'SUBSCRIBED') return
        if (!primera) tot() // hem perdut la connexió un moment: recuperem el que falta
        primera = false
      })
    const app = AppState.addEventListener('change', s => { if (s === 'active') tot() })
    return () => { viu = false; supabase.removeChannel(canal); app.remove() }
  }, [id])

  async function carregaMes() {
    if (!hiHaMes || carregantMes.current) return
    const ultim = missatges.filter(m => !m.estat).at(-1)
    if (!ultim) return
    carregantMes.current = true
    const { data } = await supabase.from('xat_missatges').select('*').eq('xat_id', id).lt('created_at', ultim.created_at)
      .order('created_at', { ascending: false }).limit(PAGINA)
    if (data) { setMissatges(m => fusiona(m, data)); setHiHaMes(data.length === PAGINA) }
    carregantMes.current = false
  }

  const envia = useCallback(async (m: Missatge) => {
    setMissatges(ms => fusiona(ms, [{ ...m, estat: 'enviant' }]))
    const { data, error } = await supabase.from('xat_missatges')
      .insert({ id: m.id, xat_id: m.xat_id, user_id: m.user_id, text: m.text, image_url: m.image_url, enquesta: m.enquesta ?? null, resposta_id: m.resposta_id })
      .select().single()
    // 23505: ja havia arribat i només es va perdre la resposta
    if (error && error.code !== '23505') {
      setMissatges(ms => ms.map(x => (x.id === m.id ? { ...x, estat: 'error' } : x)))
      return
    }
    if (data) setMissatges(ms => fusiona(ms, [data]))
    else carregaUltims()
    setXat(x => (x && !x.segueix ? { ...x, segueix: true, participants: x.participants + 1 } : x))
    refrescaLlista()
  }, [carregaUltims])

  function esborrany(cos: Partial<Missatge>): Missatge {
    return {
      id: uuid(), xat_id: id, user_id: jo ?? null, autor_nom: profile?.sobrenom || profile?.nom || '', autor_avatar: profile?.avatar_url ?? null,
      text: '', image_url: null, resposta_id: resposta?.id ?? null, resposta_autor: resposta?.autor_nom ?? null,
      resposta_text: resposta?.text ?? null, eliminat: false, created_at: new Date().toISOString(), ...cos,
    }
  }

  function enviaText() {
    const net = text.trim()
    if (!net || !jo) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    envia(esborrany({ text: net }))
    setText(''); setResposta(null); seleccio.current = null
  }

  function posaEmoji(e: string) {
    const on = Math.min(seleccio.current ?? text.length, text.length)
    seleccio.current = on + e.length
    setText(text.slice(0, on) + e + text.slice(on))
  }

  async function enviaFoto() {
    const a = await triaFoto()
    if (!a || !jo) return
    setPujant(true)
    const m = esborrany({ image_url: a.uri })
    setResposta(null)
    setMissatges(ms => fusiona(ms, [{ ...m, estat: 'enviant' }]))
    try {
      await envia({ ...m, image_url: await pujaImatge('xat-imatges', `${id}/foto`, a.uri, a.mime) })
    } catch (e: any) {
      setMissatges(ms => ms.filter(x => x.id !== m.id))
      Alert.alert(t('xat.foto.error'), e.message)
    } finally { setPujant(false) }
  }

  function enviaEnquesta(pregunta: string, enquesta: DadesEnquesta) {
    setMenu(null)
    envia(esborrany({ text: pregunta, enquesta }))
    setResposta(null)
  }

  const vota = useCallback(async (m: Missatge, opcions: number[]) => {
    if (!jo || !m.enquesta) return
    Haptics.selectionAsync().catch(() => {})
    const vots = { ...m.enquesta.vots }
    if (opcions.length) vots[jo] = { n: profile?.sobrenom || profile?.nom || '', o: opcions }
    else delete vots[jo]
    const posa = (enquesta: Missatge['enquesta']) => setMissatges(ms => ms.map(x => (x.id === m.id ? { ...x, enquesta } : x)))
    posa({ ...m.enquesta, vots })
    const { error } = await supabase.rpc('vota_enquesta', { p_missatge: m.id, p_opcions: opcions })
    if (error) { posa(m.enquesta); Alert.alert(t('common.error'), error.message) }
  }, [jo, profile, t])

  const obriInfo = () => router.push(`/xat/info/${id}` as any)

  function obriEmojis() {
    if (emojis) { setEmojis(false); camp.current?.focus(); return }
    camp.current?.blur(); setEmojis(true)
  }

  async function commutaSeguir() {
    if (!xat || !jo) return
    setMenu(null)
    const { error } = xat.segueix
      ? await supabase.from('xat_participants').delete().eq('xat_id', id).eq('user_id', jo)
      : await supabase.from('xat_participants').insert({ xat_id: id, user_id: jo })
    if (error) return Alert.alert(t('common.error'), error.message)
    await carregaXat(); refrescaLlista()
  }

  async function eliminaMissatge(m: Missatge) {
    setTriat(null)
    if (m.estat) { setMissatges(ms => ms.filter(x => x.id !== m.id)); return }
    if (!(await confirma(t('xat.missatge.eliminar'), t('xat.missatge.eliminar.sub'), t('common.delete'), t('common.cancel')))) return
    const { error } = await supabase.rpc('elimina_missatge', { p_missatge: m.id })
    if (error) return Alert.alert(t('common.error'), error.message)
    setMissatges(ms => ms.map(x => (x.id === m.id ? { ...x, eliminat: true, text: '', image_url: null } : x)))
  }

  const toca = useCallback((m: Missatge) => {
    if (m.estat === 'error') { envia(m); return }
    if (m.eliminat || m.estat) return
    Haptics.selectionAsync().catch(() => {})
    setTriat(m)
  }, [envia])

  const obriVots = useCallback((m: Missatge) => setVots(m.id), [])
  const votada = missatges.find(m => m.id === vots)

  const fotos = useMemo(() => missatges.filter(m => !m.eliminat).slice().reverse().flatMap(m => [
    ...(m.image_url ? [{ uri: m.image_url, peu: `${m.autor_nom} · ${hora(m.created_at)}` }] : []),
    ...(m.enquesta?.fotos ?? []).flatMap((uri, i) => (uri ? [{ uri, peu: m.enquesta!.opcions[i] }] : [])),
  ]), [missatges])

  const files = useMemo(() => missatges.map((m, i) => {
    const vell = missatges[i + 1], nou = missatges[i - 1]
    const mateix = (a?: Missatge) => !!a && a.user_id === m.user_id && Math.abs(+new Date(a.created_at) - +new Date(m.created_at)) < 5 * 60000
    const dia = !vell || diaLocal(new Date(vell.created_at)) !== diaLocal(new Date(m.created_at))
    return { m, dia, primer: dia || !mateix(vell), ultim: !mateix(nou) || diaLocal(new Date(nou.created_at)) !== diaLocal(new Date(m.created_at)) }
  }), [missatges])

  if (estat === 'prohibit' || (estat === 'error' && !xat)) {
    return (
      <View style={[styles.pantalla, { paddingTop: insets.top }]}>
        <ScreenHeader title={t('xat')} />
        {estat === 'prohibit'
          ? <EmptyState icon="lock-simple" title={t('xat.tancat')} subtitle={t('xat.tancat.sub')} />
          : <EmptyState icon="warning" title={t('error.connexio')} subtitle={t('error.connexio.sub')} actionLabel={t('error.reintenta')} onAction={() => { setEstat('carregant'); carregaXat(); carregaUltims() }} />}
      </View>
    )
  }

  const titol = xat ? (xat.es_general ? xat.grup_nom ?? '' : xat.titol) : ''
  const context = !xat ? '' : [xat.es_general ? t('xats.general') : xat.grup_nom, t('xat.participants', { count: xat.participants })].filter(Boolean).join(' · ')

  return (
    <View style={[styles.pantalla, { paddingTop: insets.top }]}>
      <ScreenHeader title={titol} subtitle={context} onTitlePress={xat ? obriInfo : undefined}
        right={<IconButton icon="info" size={26} label={t('xat.info')} onPress={obriInfo} style={{ marginRight: -8 }} />} />
      {xat?.event_id && (
        <Tap style={styles.event} onPress={() => router.push(`/event/${xat.event_id}` as any)}>
          <Icon name="calendar-dots" size={19} color={colors.gold[700]} />
          <Text style={styles.eventText} numberOfLines={1}>{xat.event_inici ? `${nomDelDia(xat.event_inici)}, ${hora(xat.event_inici)}` : t('xat.event')}</Text>
          <Text style={styles.eventVeure}>{t('xat.event.veure')}</Text>
        </Tap>
      )}

      {xat?.aniversari_de && (
        <View style={styles.event}>
          <Icon name="eye-slash" size={19} color={colors.gold[700]} />
          <Text style={styles.eventText} numberOfLines={2}>{t('aniversari.secret')}</Text>
        </View>
      )}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {files.length === 0 ? (
          <View style={styles.buit}>
            {estat === 'carregant' ? <ActivityIndicator color={colors.primary[600]} /> : <EmptyState icon="hand-waving" title={t('xat.buit')} subtitle={t(xat?.event_id ? 'xat.buit.event' : 'xat.buit.sub')} />}
          </View>
        ) : (
          <FlatList
            inverted
            data={files}
            keyExtractor={f => f.m.id}
            renderItem={({ item }) => <Bafarada {...item} meu={item.m.user_id === jo} onPress={toca} jo={jo} onVota={vota} onQui={obriVots} onFoto={setVisor} />}
            contentContainerStyle={styles.llista}
            onEndReached={carregaMes}
            onEndReachedThreshold={0.4}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: 80 }}
            ListFooterComponent={hiHaMes ? <ActivityIndicator color={colors.primary[600]} style={{ margin: spacing[4] }} /> : null}
          />
        )}

        {xat && !xat.segueix && (
          <View style={styles.seguir}>
            <Text style={styles.seguirText}>{t('xat.seguir.sub')}</Text>
            <Button size="sm" label={t('xat.seguir')} onPress={commutaSeguir} />
          </View>
        )}
        {resposta && (
          <View style={styles.responent}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.citaAutor, { color: colorDe(resposta.autor_nom) }]}>{resposta.autor_nom}</Text>
              <Text style={styles.citaText} numberOfLines={1}>{resposta.text ? pla(resposta.text) : t('xats.foto')}</Text>
            </View>
            <IconButton icon="x" size={18} label={t('common.cancel')} onPress={() => setResposta(null)} />
          </View>
        )}
        {trossos(text).some(x => typeof x !== 'string') && (
          // Al camp de text només hi caben lletres: ací es veu com quedarà
          <View style={styles.previa}><TextAmbEmojis style={styles.text}>{text}</TextAmbEmojis></View>
        )}
        <View style={[styles.redacta, { paddingBottom: emojis ? spacing[2] : Math.max(insets.bottom, spacing[2]) }]}>
          {pujant ? <ActivityIndicator color={colors.primary[600]} style={styles.boto} /> : <IconButton icon="plus" label={t('xat.afig')} color={colors.primary[600]} style={styles.boto} onPress={() => setMenu('afig')} />}
          <IconButton icon={emojis ? 'keyboard' : 'smiley'} label={t(emojis ? 'emoji.teclat' : 'emoji.obri')} color={colors.primary[600]} style={styles.boto} onPress={obriEmojis} />
          <AreaText altMax={130} ref={camp} onFocus={() => setEmojis(false)}
            onBlur={e => { const el = e.target as any; if (Platform.OS === 'web') seleccio.current = el.selectionStart ?? null }}
            onSelectionChange={e => { seleccio.current = e.nativeEvent.selection.start }} style={styles.camp} value={text} onChangeText={setText} maxLength={4000}
            placeholder={t('xat.escriu')} placeholderTextColor={colors.gray[400]} accessibilityLabel={t('xat.escriu')} />
          <IconButton icon="paper-plane-right" label={t('xat.envia')} color={colors.white} fons={colors.primary[600]} style={styles.boto} disabled={!text.trim()} onPress={enviaText} />
        </View>
        {emojis && <PanellEmojis onTria={posaEmoji} style={{ marginBottom: insets.bottom }} />}
      </KeyboardAvoidingView>

      <Full visible={!!triat} onClose={() => setTriat(null)} title={triat?.autor_nom ?? ''}>
        {!!triat?.text && !triat.enquesta && <Text selectable style={styles.copia}>{pla(triat.text)}</Text>}
        <View style={{ marginHorizontal: -spacing[4], gap: spacing[1] }}>
          <ListItem icon="arrow-bend-up-left" title={t('forum.reply')} chevron={false} onPress={() => { setResposta(triat); setTriat(null); setTimeout(() => camp.current?.focus(), 250) }} />
          {!!triat?.text && <ListItem icon="copy" title={t('xat.copia')} chevron={false} onPress={() => { Clipboard.setStringAsync(pla(triat.text)); setTriat(null) }} />}
          {triat && (triat.user_id === jo || xat?.puc_moderar) && <ListItem icon="trash" danger title={t('common.delete')} chevron={false} onPress={() => eliminaMissatge(triat)} />}
        </View>
      </Full>

      <Full visible={menu === 'afig'} onClose={() => setMenu(null)} title={t('xat.afig')}>
          <View style={{ marginHorizontal: -spacing[4], gap: spacing[1] }}>
            <ListItem icon="images-square" title={t('xats.foto')} chevron={false} onPress={() => { setMenu(null); if (Platform.OS === 'web') enviaFoto(); else setTimeout(enviaFoto, 400) }} />
            <ListItem icon="chart-bar-horizontal" title={t('enquesta')} subtitle={t('enquesta.sub')} chevron={false} onPress={() => { if (Platform.OS === 'web') return setMenu('enquesta'); setMenu(null); setTimeout(() => setMenu('enquesta'), 400) }} />
          </View>
      </Full>
      {menu === 'enquesta' && <FormEnquesta xatId={id} onCrea={enviaEnquesta} onClose={() => setMenu(null)} />}

      <Full visible={!!votada?.enquesta} onClose={() => setVots(null)} title={votada?.text ?? ''}>
        {votada?.enquesta && <QuiHaVotat enquesta={votada.enquesta} />}
      </Full>
      <VisorFotos fotos={fotos} inici={visor === null ? null : Math.max(0, fotos.findIndex(f => f.uri === visor))} onClose={() => setVisor(null)} />
    </View>
  )
}

const Bafarada = memo(function Bafarada({ m, meu, dia, primer, ultim, onPress, jo, onVota, onQui, onFoto }: {
  m: Missatge; meu: boolean; dia: boolean; primer: boolean; ultim: boolean; onPress: (m: Missatge) => void
  jo?: string; onVota: (m: Missatge, opcions: number[]) => void; onQui: (m: Missatge) => void; onFoto: (uri: string) => void
}) {
  const { t } = useTranslation()
  const tinta = meu ? colors.white : colors.gray[900]
  const suau = meu ? colors.primary[100] : colors.gray[500]
  return (
    <View>
      {dia && <View style={styles.dia}><View style={styles.ratlla} /><Text style={styles.diaText}>{nomDelDia(m.created_at)}</Text><View style={styles.ratlla} /></View>}
      <View style={[styles.fila, meu && styles.filaMeua, { marginTop: primer ? spacing[3] : 3 }]}>
        {!meu && <View style={styles.cara}>{ultim && <Avatar name={m.autor_nom} uri={m.autor_avatar} size="sm" />}</View>}
        <Pressable onLongPress={() => onPress(m)} onPress={m.estat === 'error' ? () => onPress(m) : undefined} delayLongPress={260}
          accessibilityActions={[{ name: 'longpress', label: t('common.more') }]} onAccessibilityAction={() => onPress(m)}
          style={({ pressed }) => [styles.bafarada, meu ? styles.meua : styles.altra, ultim && (meu ? styles.cuaMeua : styles.cuaAltra), m.eliminat && styles.eliminat, pressed && { opacity: 0.85 }]}>
          {!meu && primer && <Text style={[styles.autor, { color: colorDe(m.autor_nom) }]}>{m.autor_nom}</Text>}
          {!m.eliminat && m.resposta_autor && (
            <View style={[styles.cita, { borderLeftColor: meu ? colors.gold[300] : colorDe(m.resposta_autor), backgroundColor: meu ? colors.primary[700] : colors.gray[50] }]}>
              <Text style={[styles.citaAutor, { color: meu ? colors.gold[300] : colorDe(m.resposta_autor) }]}>{m.resposta_autor}</Text>
              <Text style={[styles.citaText, { color: suau }]} numberOfLines={2}>{m.resposta_text ? pla(m.resposta_text) : t('xats.foto')}</Text>
            </View>
          )}
          {!m.eliminat && m.image_url && <Pressable onPress={() => onFoto(m.image_url!)} onLongPress={() => onPress(m)} delayLongPress={260} accessibilityRole="imagebutton" accessibilityLabel={t('xats.foto')}><Image source={{ uri: m.image_url }} style={styles.foto} /></Pressable>}
          {!m.eliminat && m.enquesta && <Enquesta m={m} meu={meu} jo={jo} onVota={onVota} onQui={onQui} onFoto={onFoto} onLlarg={onPress} />}
          <View style={styles.cosText}>
            {m.eliminat
              ? <Text style={styles.eliminatText}>{t('xat.eliminat')}</Text>
              : m.text && !m.enquesta ? <TextAmbEmojis selectable={false} style={[styles.text, { color: tinta }]}>{m.text}</TextAmbEmojis> : null}
            <View style={styles.peu}>
              {m.estat === 'enviant' && <Icon name="clock" size={13} color={suau} />}
              <Text style={[styles.hora, { color: m.eliminat ? colors.gray[500] : suau }]}>{hora(m.created_at)}</Text>
            </View>
          </View>
        </Pressable>
      </View>
      {m.estat === 'error' && <Text style={styles.error} onPress={() => onPress(m)}>{t('xat.error')}</Text>}
    </View>
  )
})

const styles = StyleSheet.create({
  pantalla:   { flex: 1, backgroundColor: colors.white },
  event:      { flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 44, paddingHorizontal: spacing.screenH, backgroundColor: colors.gold[50], borderBottomWidth: 1, borderBottomColor: colors.gold[100] },
  eventText:  { ...typography.label, color: colors.gray[800], flex: 1 },
  eventVeure: { ...typography.label, color: colors.gold[700] },
  buit:       { flex: 1, justifyContent: 'center', backgroundColor: colors.gray[50] },
  llista:     { paddingHorizontal: spacing[3], paddingVertical: spacing[3], backgroundColor: colors.gray[50], flexGrow: 1 },
  dia:        { flexDirection: 'row', alignItems: 'center', gap: spacing[3], marginTop: spacing[5], marginBottom: spacing[1], paddingHorizontal: spacing[2] },
  ratlla:     { flex: 1, height: 1, backgroundColor: colors.gray[200] },
  diaText:    { ...typography.caption, fontWeight: '600', color: colors.gray[500] },
  fila:       { flexDirection: 'row', alignItems: 'flex-end' },
  filaMeua:   { justifyContent: 'flex-end' },
  cara:       { width: 40 },
  bafarada:   { maxWidth: '80%', borderRadius: radius.lg, overflow: 'hidden' },
  meua:       { backgroundColor: colors.primary[600] },
  altra:      { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.gray[200] },
  cuaMeua:    { borderBottomRightRadius: radius.xs },
  cuaAltra:   { borderBottomLeftRadius: radius.xs },
  eliminat:   { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.gray[200] },
  autor:      { ...typography.label, paddingHorizontal: 12, paddingTop: 7, marginBottom: -4 },
  cosText:    { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'flex-end', columnGap: 10, paddingHorizontal: 12, paddingVertical: 7 },
  text:       { fontSize: 16, lineHeight: 22, flexGrow: 1, flexShrink: 1 },
  eliminatText: { ...typography.body, color: colors.gray[500] },
  peu:        { flexDirection: 'row', alignItems: 'center', gap: 3 },
  hora:       { fontSize: 12, lineHeight: 17 },
  foto:       { width: 248, height: 248 },
  cita:       { margin: 6, marginBottom: 0, borderLeftWidth: 3, borderRadius: radius.xs, paddingHorizontal: 9, paddingVertical: 5 },
  citaAutor:  { ...typography.label },
  citaText:   { ...typography.bodySm, color: colors.gray[500] },
  error:      { ...typography.bodySm, fontWeight: '600', color: colors.danger[500], textAlign: 'right', marginTop: 3 },
  seguir:     { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingHorizontal: spacing.screenH, paddingVertical: spacing[3], backgroundColor: colors.primary[50] },
  seguirText: { ...typography.bodySm, color: colors.gray[700], flex: 1 },
  responent:  { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing[4], paddingRight: spacing[2], paddingVertical: spacing[1], borderTopWidth: 1, borderTopColor: colors.gray[200], backgroundColor: colors.white },
  previa:     { paddingHorizontal: spacing[4], paddingVertical: spacing[2], borderTopWidth: 1, borderTopColor: colors.gray[200], backgroundColor: colors.primary[50], maxHeight: 120, overflow: 'hidden' },
  redacta:    { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: spacing[2], paddingTop: spacing[2], borderTopWidth: 1, borderTopColor: colors.gray[200], backgroundColor: colors.white },
  camp:       { flex: 1, fontSize: 16, lineHeight: 22, color: colors.gray[900], minHeight: 44, borderRadius: 22, backgroundColor: colors.gray[100], paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, marginHorizontal: spacing[2] },
  boto:       { width: 42, height: 44, borderRadius: 22 },
  copia:      { ...typography.bodyLg, color: colors.gray[800], backgroundColor: colors.gray[50], borderRadius: radius.md, padding: spacing[4] },
})
