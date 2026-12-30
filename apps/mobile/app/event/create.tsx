import { useState, useEffect } from 'react'
import { View, ScrollView, StyleSheet, Switch, Alert } from 'react-native'
import { useTorna } from '@/lib/enrere'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getUsuari, supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { useDataCache } from '@/stores/dataCache'
import { useCollaStore } from '@/stores/colla'
import { uuid } from '@/lib/uuid'
import { useXats } from '@/stores/xats'
import { useTranslation } from 'react-i18next'
import { colors, typography, spacing, radius, OXIDS } from '@/theme'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DatePicker } from '@/components/ui/DatePicker'
import { LocationInput } from '@/components/ui/LocationInput'
import type { LocVal } from '@/components/ui/LocationInput'
import { uploadBlocks, blocksFromSaved, makeTextBlock } from '@/components/ui/RichBody'
import { triaFoto } from '@/lib/fotos'
import { pujaAvançada, avançaImatge } from '@/lib/upload'
import { QuiVe } from '@/components/QuiVe'
import { Image } from '@/components/ui/Image'
import { Enrajolat } from '@/components/ui/Rajola'
import { Vel } from '@/components/colla/CapPagina'
import { EditorBlocs } from '@/components/ui/EditorBlocs'
import type { RichBlock, SavedBlock } from '@/components/ui/RichBody'
import { CampTitol } from '@/components/ui/CampTitol'
import { TextTitol } from '@/components/ui/Emoji'
import { Text } from '@/components/ui/Text'
import { ImatgeGrup } from '@/components/ui/ImatgeGrup'
import { Tap } from '@/components/ui/Tap'
import { Icon } from '@/components/ui/Icon'
import { ScreenHeader } from '@/components/ui/ScreenHeader'


export default function CreateEventScreen() {
  const router = useRouter()
  const torna = useTorna()
  const { eventId, grupId: grupInicial, titol: titolInicial, dia, exclou, aniversari } = useLocalSearchParams<{ eventId?: string; grupId?: string; titol?: string; dia?: string; exclou?: string; aniversari?: string }>()
  const isEdit = !!eventId
  const { collaActiva } = useCollaStore()

  const [titol, setTitol] = useState(titolInicial ?? '')
  const [exclosos, setExclosos] = useState<string[]>(exclou ? [exclou] : [])
  const [creador, setCreador] = useState<string | null>(null)
  const [portada, setPortada] = useState<{ uri?: string; url?: string } | null>(null)
  const [grupId, setGrupId] = useState<string | null>(grupInicial ?? null)
  const { t } = useTranslation()
  const tots = useXats(s => s.grups)
  const grups = tots.filter(g => g.colla_id === collaActiva?.id && (g.soc_membre || g.id === grupId))
  const [blocks, setBlocks] = useState<RichBlock[]>([makeTextBlock()])
  const [lloc, setLloc] = useState('')
  const [llocLat, setLlocLat] = useState<number | null>(null)
  const [llocLng, setLlocLng] = useState<number | null>(null)
  const [llocId, setLlocId] = useState<string | null>(null)
  const [dataInici, setDataInici] = useState<Date | null>(dia ? new Date(dia + 'T12:00:00') : null)
  const [horaInici, setHoraInici] = useState<Date | null>(null)
  const [dataFi, setDataFi] = useState<Date | null>(null)
  const [horaFi, setHoraFi] = useState<Date | null>(null)
  const [permRsvp, setPermRsvp] = useState(true)
  const [permConvidats, setPermConvidats] = useState(false)
  const [visibleExtern, setVisibleExtern] = useState(false)
  const [limitPlaces, setLimitPlaces] = useState(false)
  const [numPlaces, setNumPlaces] = useState('')
  const [notificar, setNotificar] = useState(true)
  const [color, setColor] = useState<string>(OXIDS[0])
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Des d'un enllaç directe els grups encara no s'han demanat
  useEffect(() => {
    if (collaActiva && !useXats.getState().carregat) useXats.getState().carrega(collaActiva.id)
  }, [collaActiva?.id])

  useEffect(() => {
    if (!eventId) return
    supabase.from('events').select('*').eq('id', eventId).single().then(({ data }) => {
      if (!data) return
      setTitol(data.titol ?? '')
      if (data.descripcio_blocks) setBlocks(blocksFromSaved(data.descripcio_blocks as SavedBlock[]))
      else if (data.descripcio) setBlocks([makeTextBlock(data.descripcio)])
      setLloc(data.lloc ?? '')
      setLlocLat(data.lloc_lat ?? null)
      setLlocLng(data.lloc_lng ?? null)
      setLlocId(data.lloc_id ?? null)
      if (data.data_inici) setDataInici(new Date(data.data_inici))
      if (data.data_inici) setHoraInici(new Date(data.data_inici))
      if (data.data_fi) setDataFi(new Date(data.data_fi))
      if (data.data_fi) setHoraFi(new Date(data.data_fi))
      setPermRsvp(data.permet_rsvp ?? true)
      setPermConvidats(data.permet_convidats_externs ?? false)
      setVisibleExtern(data.visible_extern ?? false)
      if (data.limit_places) { setLimitPlaces(true); setNumPlaces(String(data.limit_places)) }
      setColor(data.color ?? OXIDS[0])
      setGrupId(data.grup_id ?? null)
      setExclosos(data.exclosos ?? [])
      setCreador(data.created_by ?? null)
      setPortada(data.imatge_url ? { url: data.imatge_url } : null)
    })
  }, [eventId])

  function validate() {
    const e: Record<string, string> = {}
    if (!titol.trim()) e.titol = 'El títol és obligatori'
    if (!dataInici) e.dataInici = 'La data és obligatòria'
    const inici = buildDatetime(dataInici, horaInici)
    const fi = buildDatetime(dataFi, horaFi, [23, 59])
    if (inici && fi && fi < inici) e.dataFi = 'Ha d\'acabar després de començar'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  // El dia i l'hora són locals; toISOString() els converteix bé a UTC
  function buildDatetime(date: Date | null, time: Date | null, fallback: [number, number] = [0, 0]): string | null {
    if (!date) return null
    const d = new Date(date)
    d.setHours(time ? time.getHours() : fallback[0], time ? time.getMinutes() : fallback[1], 0, 0)
    return d.toISOString()
  }

  const pujaPortada = async (id: string) => portada?.url ?? (portada?.uri ? pujaAvançada('imatges', `event/${id}/portada`, portada.uri) : null)

  async function triaPortada() {
    const f = await triaFoto({ aspecte: [3, 2] })
    if (!f) return
    avançaImatge('imatges', `event/${eventId ?? 'nou'}/portada`, f.uri)
    setPortada({ uri: f.uri })
  }

  async function handleCreate() {
    if (!validate()) return
    setLoading(true)

    const payload = {
      titol: titol.trim(),
      descripcio: null as string | null,
      lloc: lloc.trim() || null,
      lloc_lat: llocLat,
      lloc_lng: llocLng,
      lloc_id: llocId,
      data_inici: buildDatetime(dataInici, horaInici),
      data_fi: buildDatetime(dataFi, horaFi, [23, 59]),
      permet_rsvp: permRsvp,
      permet_convidats_externs: permConvidats,
      visible_extern: visibleExtern && exclosos.length === 0,
      exclosos,
      limit_places: limitPlaces && numPlaces ? parseInt(numPlaces) : null,
      color,
      grup_id: grupId,
    }

    try {
      if (isEdit) {
        const [saved, imatge_url] = await Promise.all([uploadBlocks(blocks, 'event', eventId!), pujaPortada(eventId!)])
        const { error } = await supabase.from('events').update({ ...payload, imatge_url, descripcio_blocks: saved }).eq('id', eventId)
        if (error) throw error
        torna()
      } else {
        if (!collaActiva) return
        const id = uuid()
        const [saved, imatge_url] = await Promise.all([uploadBlocks(blocks, 'event', id), pujaPortada(id)])
        const { data: { user } } = await getUsuari()
        const nou = {
          ...payload,
          id,
          imatge_url,
          descripcio_blocks: saved.length ? saved : null,
          colla_id: collaActiva.id,
          ...(aniversari ? { aniversari_de: aniversari } : {}),
          notificar_membres: notificar,
        }
        const { error } = await supabase.from('events').insert(nou)
        if (error) throw error
        // Apuntar qui el crea no ha de fer esperar: la pantalla de l'event ho recull quan arriba
        if (user) supabase.from('event_rsvp').insert({ event_id: id, user_id: user.id, estat: 'apuntat' }).then(() => {})
        useDataCache.getState().put(`event_${id}`, { event: { ...nou, created_by: user?.id, colles: { nom: collaActiva.nom } }, rsvps: user ? [{ user_id: user.id, estat: 'apuntat', profiles: useAuthStore.getState().profile }] : [] })
        router.replace(`/event/${id}`)
      }
    } catch (e: any) {
      Alert.alert("No s'ha pogut guardar", e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader backIcon="x" title={isEdit ? 'Editar event' : 'Nou event'} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.portada}>
          {portada ? <Image source={{ uri: portada.uri ?? portada.url }} style={StyleSheet.absoluteFill} /> : <Enrajolat llavor={titol.trim() || 'LaColla'} mida={64} />}
          <Vel color={color} />
          <TextTitol style={styles.portadaTitol} numberOfLines={2}>{titol.trim() || 'El teu event'}</TextTitol>
          <View style={styles.portadaEines}>
            <Button size="sm" variant="secondary" icon="camera" style={{ borderColor: colors.white }} label={t(portada ? 'event.foto.canvia' : 'event.foto.posa')} onPress={triaPortada} />
            {portada && <Button size="sm" variant="secondary" style={{ borderColor: colors.white }} label={t('event.foto.rajola')} onPress={() => setPortada(null)} />}
          </View>
        </View>

        <CampTitol
          label="Títol *"
          value={titol}
          onChangeText={setTitol}
          placeholder="Nom de l'event"
          error={errors.titol}
        />

        {grups.length > 0 && (
          <View style={{ gap: spacing[2] }}>
            <Text style={{ ...typography.label, color: colors.gray[700] }}>{t('event.grup')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing.screenH }} contentContainerStyle={{ gap: spacing[2], paddingHorizontal: spacing.screenH }}>
              {[null, ...grups].map(g => {
                const triat = (g?.id ?? null) === grupId
                return (
                  <Tap key={g?.id ?? 'cap'} style={[styles.grup, triat && styles.grupTriat]} onPress={() => setGrupId(g?.id ?? null)} accessibilityState={{ selected: triat }}>
                    {g ? <ImatgeGrup nom={g.nom} icona={g.icona} size={28} /> : <Icon name="users-three" size={22} color={colors.primary[600]} />}
                    <Text style={styles.grupText}>{g?.nom ?? t('event.grup.colla')}</Text>
                  </Tap>
                )
              })}
            </ScrollView>
            <Text style={{ ...typography.bodySm, color: colors.gray[500] }}>{t('event.grup.sub')}</Text>
          </View>
        )}

        {collaActiva && <QuiVe collaId={collaActiva.id} creador={creador} exclosos={exclosos} onChange={setExclosos} />}

        <View style={{ gap: spacing[2] }}>
          <Text style={{ ...typography.label, color: colors.gray[700] }}>Descripció</Text>
          <EditorBlocs blocks={blocks} onChange={setBlocks} placeholder="Detalls de l'event..." />
        </View>

        <LocationInput
          label="Lloc"
          value={lloc}
          onChangeText={t => { setLloc(t); setLlocLat(null); setLlocLng(null); setLlocId(null) }}
          onSelect={(loc: LocVal) => { setLloc(loc.nom); setLlocLat(loc.lat); setLlocLng(loc.lng); setLlocId(loc.lloc_id ?? null) }}
          placeholder="Ex: Casal faller, Plaça Major..."
          collaId={collaActiva?.id}
        />

        <View style={{ gap: spacing[2] }}>
          <Text style={{ ...typography.label, color: colors.gray[700] }}>Color</Text>
          <View style={{ flexDirection: 'row', gap: spacing[3], flexWrap: 'wrap' }}>
            {OXIDS.map(c => (
              <Tap
                key={c}
                onPress={() => setColor(c)}
                style={{
                  width: 32, height: 32, borderRadius: 16,
                  backgroundColor: c,
                  justifyContent: 'center', alignItems: 'center',
                  borderWidth: color === c ? 3 : 0,
                  borderColor: colors.gold[300],
                }}
              >
                {color === c && <Icon name="check" size={13} color={'#fff'} />}
              </Tap>
            ))}
          </View>
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <DatePicker
              label="Data inici *"
              value={dataInici}
              onChange={setDataInici}
              error={errors.dataInici}
            />
          </View>
          <View style={{ width: spacing[3] }} />
          <View style={{ flex: 1 }}>
            <DatePicker
              label="Hora inici"
              value={horaInici}
              onChange={setHoraInici}
              onClear={() => setHoraInici(null)}
              mode="time"
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <DatePicker
              label="Data fi (opcional)"
              value={dataFi}
              onChange={setDataFi}
              onClear={() => { setDataFi(null); setHoraFi(null) }}
              error={errors.dataFi}
              minimumDate={dataInici ?? undefined}
            />
          </View>
          <View style={{ width: spacing[3] }} />
          <View style={{ flex: 1 }}>
            <DatePicker
              label="Hora fi"
              value={horaFi}
              onChange={setHoraFi}
              onClear={() => setHoraFi(null)}
              mode="time"
            />
          </View>
        </View>

        <Text style={styles.sectionLabel}>Opcions</Text>

        {[
          { label: 'Permet confirmació d\'assistència (RSVP)', value: permRsvp, onChange: setPermRsvp },
          { label: 'Permet invitats externs', value: permConvidats, onChange: setPermConvidats },
          ...(exclosos.length ? [] : [{ label: 'Visible a la landing pública', value: visibleExtern, onChange: setVisibleExtern }]),
          { label: 'Limitar nombre de places', value: limitPlaces, onChange: setLimitPlaces },
          ...(!isEdit ? [{ label: 'Notificar als membres', value: notificar, onChange: setNotificar }] : []),
        ].map(({ label, value, onChange }) => (
          <View key={label} style={styles.toggle}>
            <Text style={styles.toggleLabel}>{label}</Text>
            <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary[600], false: colors.gray[300] }} thumbColor={colors.white} />
          </View>
        ))}

        {limitPlaces && (
          <Input
            label="Nombre màxim de places"
            value={numPlaces}
            onChangeText={setNumPlaces}
            placeholder="Ex: 30"
            keyboardType="number-pad"
          />
        )}

        <Button
          label={isEdit ? 'Guardar canvis' : 'Crear event'}
          size="lg"
          loading={loading}
          onPress={handleCreate}
          style={{ marginTop: spacing[4] }}
        />

        <View style={{ height: spacing[8] }} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: colors.white },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.screenH, paddingVertical: spacing[3], borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  closeBtn:     { width: 44 },
  headerTitle:  { ...typography.h3, color: colors.gray[900] },
  scroll:       { flex: 1 },
  form:         { padding: spacing.screenH, gap: spacing[6] },
  portada:      { height: 210, borderRadius: radius.lg, overflow: 'hidden', justifyContent: 'flex-end', padding: spacing[4] },
  portadaTitol: { ...typography.h1, color: colors.white },
  portadaEines: { position: 'absolute', top: spacing[3], right: spacing[3], flexDirection: 'row', gap: spacing[2] },
  grup:         { flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 44, paddingHorizontal: spacing[3], borderWidth: 1.5, borderColor: colors.gray[200], borderRadius: radius.sm },
  grupTriat:    { borderColor: colors.primary[600], backgroundColor: colors.primary[50] },
  grupText:     { ...typography.label, color: colors.gray[800] },
  row:          { flexDirection: 'row' },
  sectionLabel: { ...typography.label, color: colors.gray[500], marginTop: spacing[2] },
  toggle:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing[2] },
  toggleLabel:  { ...typography.body, color: colors.gray[700], flex: 1, paddingRight: spacing[4] },
})
