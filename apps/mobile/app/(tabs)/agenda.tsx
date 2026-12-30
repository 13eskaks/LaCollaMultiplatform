import { View, ScrollView, StyleSheet, ActivityIndicator, Alert } from 'react-native'
import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Calendar, LocaleConfig } from 'react-native-calendars'
import { useTranslation } from 'react-i18next'
import { getUsuari, supabase } from '@/lib/supabase'
import { useCollaStore } from '@/stores/colla'
import { useDataCache } from '@/stores/dataCache'
import { useAlEntrar } from '@/lib/dades'
import { colors, typography, spacing, radius, surfaces, TIPUS_AGENDA, fonts } from '@/theme'
import { diaLocal, idiomaData } from '@/lib/temps'
import { carregaAniversaris, diaEnAny, type Aniversari } from '@/lib/aniversaris'
import { clauTorn, grupsDeTorns, marcaTorn, nomsTorn, tornComençat, tornFet, type Torn } from '@/lib/torns'
import { LlegendaTorns, TicTorn } from '@/components/Torns'
import { useAuthStore } from '@/stores/auth'
import { Avatar } from '@/components/ui/Avatar'
import { Emoji, TextTitol } from '@/components/ui/Emoji'
import { EventDateBox } from '@/components/ui/EventDateBox'
import i18n from '@/lib/i18n'
import { Text } from '@/components/ui/Text'
import { Tap } from '@/components/ui/Tap'
import { Button, IconButton } from '@/components/ui/Button'
import { Segments } from '@/components/ui/Segments'
import { Icon } from '@/components/ui/Icon'
import { IconText } from '@/components/ui/IconText'

LocaleConfig.locales['ca'] = {
  monthNames: ['Gener','Febrer','Març','Abril','Maig','Juny','Juliol','Agost','Setembre','Octubre','Novembre','Desembre'],
  monthNamesShort: ['Gen','Feb','Mar','Abr','Mai','Jun','Jul','Ago','Set','Oct','Nov','Des'],
  dayNames: ['Diumenge','Dilluns','Dimarts','Dimecres','Dijous','Divendres','Dissabte'],
  dayNamesShort: ['Du','Dl','Dt','Dc','Dj','Dv','Ds'],
  today: 'Avui',
}
LocaleConfig.locales['es'] = {
  monthNames: ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'],
  monthNamesShort: ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'],
  dayNames: ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'],
  dayNamesShort: ['Do','Lu','Ma','Mi','Ju','Vi','Sa'],
  today: 'Hoy',
}
LocaleConfig.locales['en'] = {
  monthNames: ['January','February','March','April','May','June','July','August','September','October','November','December'],
  monthNamesShort: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
  dayNames: ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],
  dayNamesShort: ['Su','Mo','Tu','We','Th','Fr','Sa'],
  today: 'Today',
}
LocaleConfig.defaultLocale = i18n.language in LocaleConfig.locales ? i18n.language : 'en'

const { event: C_EVENT, torn: C_TORN, acta: C_ACTA, aniversari: C_ANIV } = TIPUS_AGENDA

// Les hores vénen en UTC: un sopar a les 00:30 és d'eixe dia, no de l'anterior
const diaIso = (iso: string) => diaLocal(new Date(iso))

const HEADER_THEME = {
  calendarBackground:      colors.white,
  textSectionTitleColor:   colors.gray[400],
  arrowColor:              colors.gray[600],
  monthTextColor:          colors.gray[900],
  textMonthFontFamily:     fonts.titol,
  textMonthFontSize:       21,
  textDayHeaderFontFamily: fonts.semibold,
  textDayHeaderFontSize:   12,
}

function toDateStr(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function fmtDate(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString(idiomaData(), { day: '2-digit', month: 'short' })
}

function fmtRange(start: string, end: string) {
  return start === end ? fmtDate(start) : `${fmtDate(start)} – ${fmtDate(end)}`
}

function fullDayLabel(dateStr: string, todayStr: string) {
  const label = new Date(dateStr + 'T00:00:00')
    .toLocaleDateString(idiomaData(), { weekday: 'long', day: 'numeric', month: 'long' })
  return dateStr === todayStr ? `${i18n.t('temps.avui')}, ${label}` : label
}

type ItemType = 'event' | 'torn' | 'acta' | 'aniversari'
const CAP: Aniversari[] = []
interface DadesAgenda { events: any[]; torns: Torn[]; actes: any[]; rsvpMap: Record<string, string>; configGrups: { membres: string[] }[] }
const BUIDA: DadesAgenda = { events: [], torns: [], actes: [], rsvpMap: {}, configGrups: [] }
type AgendaItem = { type: ItemType; data: any }

// ─────────────────────────────────────────────────────────────────────────────

export default function AgendaScreen() {
  const { collaActiva } = useCollaStore()
  const router          = useRouter()
  const { t, i18n: i18nInst } = useTranslation()

  useEffect(() => {
    const lang = i18nInst.language
    LocaleConfig.defaultLocale = lang in LocaleConfig.locales ? lang : 'en'
  }, [i18nInst.language])
  const today    = useMemo(() => new Date(), [])
  const todayStr = useMemo(() => diaLocal(today), [today])

  const [viewMode, setViewMode] = useState<'month' | 'agenda'>('month')
  const [selected, setSelected] = useState<string>(todayStr)
  const [year, setYear]         = useState(today.getFullYear())
  const [month, setMonth]       = useState(today.getMonth())
  const clau = `agenda_${collaActiva?.id}_${year}_${month}`
  const dades = useDataCache(d => d._d[clau]?.v) as DadesAgenda | undefined
  const { events, torns, actes, rsvpMap, configGrups } = dades ?? BUIDA
  const loading = !dades
  const showTorns = useDataCache(d => d._d.mostra_torns?.v) === true
  const jo = useAuthStore(s => s.session?.user.id)
  const clauAniv = `aniversaris_${collaActiva?.id}`
  const tartes = (useDataCache(d => d._d[clauAniv]?.v) as Aniversari[] | undefined) ?? CAP
  // Es recorda si els vols veure o no
  const showAniv = useDataCache(d => d._d.mostra_aniversaris?.v) !== false
  const [obrint, setObrint] = useState(false)

  useAlEntrar(() => { loadData() }, [collaActiva?.id, year, month])

  async function loadData() {
    if (!collaActiva) return

    const rangeStart = new Date(year, month, 1)
    rangeStart.setDate(rangeStart.getDate() - 7)
    const rangeEnd = new Date(year, month + 1, 0, 23, 59, 59)
    rangeEnd.setDate(rangeEnd.getDate() + 7)

    const inici  = rangeStart.toISOString()
    const fi     = rangeEnd.toISOString()
    const dInici = inici.slice(0, 10)
    const dFi    = fi.slice(0, 10)

    const { data: { user } } = await getUsuari()
    carregaAniversaris(collaActiva.id).then(a => { if (a) useDataCache.getState().put(clauAniv, a) })

    const [eventsRes, rsvpRes, tornsRes, actesRes, configRes] = await Promise.all([
      supabase.from('events')
        .select('*, event_rsvp(estat)')
        .eq('colla_id', collaActiva.id)
        .lte('data_inici', fi)
        .or(`data_fi.gte.${inici},and(data_fi.is.null,data_inici.gte.${inici})`)
        .order('data_inici'),
      user ? supabase.from('event_rsvp').select('event_id, estat').eq('user_id', user.id) : null,
      supabase.from('torns_neteja')
        .select('id, data_inici, data_fi, estat, torn_membres(user_id, profiles(nom, avatar_url))')
        .eq('colla_id', collaActiva.id)
        .lte('data_inici', dFi)
        .gte('data_fi', dInici),
      supabase.from('actes')
        .select('id, titol, data_acta')
        .eq('colla_id', collaActiva.id)
        .gte('data_acta', dInici)
        .lte('data_acta', dFi),
      supabase.from('torns_config').select('grups').eq('colla_id', collaActiva.id).maybeSingle(),
    ])

    if (eventsRes.error) return // sense connexió: es queda el que ja es veia
    useDataCache.getState().put(clau, {
      events: eventsRes.data ?? [], torns: tornsRes.data ?? [], actes: actesRes.data ?? [], configGrups: configRes.data?.grups ?? [],
      rsvpMap: Object.fromEntries((rsvpRes?.data ?? []).map((r: any) => [r.event_id, r.estat])),
    })
  }

  const visibleTorns = useMemo(() => showTorns ? torns : [], [showTorns, torns])

  const grupsTorn = useMemo(() => grupsDeTorns(torns, configGrups), [torns, configGrups])
  const llegenda = showTorns && grupsTorn.size > 0 ? <LlegendaTorns grups={[...grupsTorn.values()]} /> : null

  async function canviaTorn(id: string, fet: boolean) {
    const posa = (estat: string) => { const d = useDataCache.getState().get<DadesAgenda>(clau); if (d) useDataCache.getState().put(clau, { ...d, torns: d.torns.map(x => (x.id === id ? { ...x, estat } : x)) }) }
    posa(fet ? 'fet' : 'pendent')
    if (!(await marcaTorn(id, fet))) posa(fet ? 'pendent' : 'fet')
  }

  // Els que cauen en el que es veu: el mes i les setmanes que assomen
  const aniversaris = useMemo(() => {
    if (!showAniv) return []
    const de = diaLocal(new Date(year, month, -6)), a = diaLocal(new Date(year, month + 1, 7))
    return tartes.flatMap(x => [year - 1, year, year + 1].map(n => ({ ...x, id: `${x.user_id}-${n}`, dia: diaEnAny(x.aniversari, n) })))
      .filter(x => x.dia >= de && x.dia <= a).sort((x, y) => x.dia.localeCompare(y.dia))
  }, [tartes, showAniv, year, month])

  async function obriXat(uid: string) {
    if (!collaActiva || obrint) return
    setObrint(true)
    const { data, error } = await supabase.rpc('obri_xat_aniversari', { p_colla: collaActiva.id, p_user: uid })
    setObrint(false)
    if (error) Alert.alert(t('common.error'), error.message)
    else router.push(`/xat/${data}` as any)
  }

  // Items per day (for list views)
  const eventsByDay = useMemo<Record<string, AgendaItem[]>>(() => {
    const map: Record<string, AgendaItem[]> = {}

    function push(dateStr: string, item: AgendaItem) {
      if (!map[dateStr]) map[dateStr] = []
      if (!map[dateStr].some(i => i.type === item.type && i.data.id === item.data.id))
        map[dateStr].push(item)
    }

    for (const e of events) {
      const cur = new Date(diaIso(e.data_inici) + 'T00:00:00')
      const end = e.data_fi ? new Date(diaIso(e.data_fi) + 'T00:00:00') : new Date(cur)
      while (cur <= end) { push(diaLocal(cur), { type: 'event', data: e }); cur.setDate(cur.getDate() + 1) }
    }
    for (const t of visibleTorns) {
      if (!t.data_inici) continue
      const cur = new Date(t.data_inici + 'T00:00:00')
      const end = new Date((t.data_fi || t.data_inici) + 'T00:00:00')
      while (cur <= end) { push(diaLocal(cur), { type: 'torn', data: t }); cur.setDate(cur.getDate() + 1) }
    }
    for (const x of aniversaris) push(x.dia, { type: 'aniversari', data: x })
    for (const a of actes) {
      if (a.data_acta) push(a.data_acta, { type: 'acta', data: a })
    }

    return map
  }, [events, visibleTorns, actes, aniversaris])

  // Stable lane assignment — greedy interval scheduling so items keep the same row across days
  const lanesByDay = useMemo<Record<string, (AgendaItem | null)[]>>(() => {
    type Span = { item: AgendaItem; start: string; end: string; priority: number }
    const spans: Span[] = []

    for (const x of aniversaris) spans.push({ item: { type: 'aniversari', data: x }, start: x.dia, end: x.dia, priority: 0 })
    for (const e of events)
      spans.push({ item: { type: 'event', data: e }, start: diaIso(e.data_inici), end: diaIso(e.data_fi ?? e.data_inici), priority: 0 })
    for (const t of visibleTorns) {
      if (!t.data_inici) continue
      spans.push({ item: { type: 'torn', data: t }, start: t.data_inici, end: t.data_fi || t.data_inici, priority: 1 })
    }
    for (const a of actes) {
      if (!a.data_acta) continue
      spans.push({ item: { type: 'acta', data: a }, start: a.data_acta, end: a.data_acta, priority: 2 })
    }

    spans.sort((a, b) =>
      a.priority !== b.priority ? a.priority - b.priority
      : a.start !== b.start ? a.start.localeCompare(b.start)
      : b.end.localeCompare(a.end)
    )

    const laneEnd: string[] = []
    const laneMap = new Map<string, number>()

    for (const s of spans) {
      const key = `${s.item.type}-${s.item.data.id}`
      let lane = 0
      while (lane < laneEnd.length && laneEnd[lane] >= s.start) lane++
      laneMap.set(key, lane)
      laneEnd[lane] = s.end
    }

    const result: Record<string, (AgendaItem | null)[]> = {}

    for (const s of spans) {
      const lane = laneMap.get(`${s.item.type}-${s.item.data.id}`)!
      const cur = new Date(s.start + 'T00:00:00')
      const end = new Date(s.end + 'T00:00:00')
      while (cur <= end) {
        const ds = diaLocal(cur)
        if (!result[ds]) result[ds] = []
        while (result[ds].length <= lane) result[ds].push(null)
        result[ds][lane] = s.item
        cur.setDate(cur.getDate() + 1)
      }
    }

    return result
  }, [events, visibleTorns, actes, aniversaris])

  // Month view: events for selected day
  const dayItems = useMemo(() => eventsByDay[selected] ?? [], [eventsByDay, selected])

  // Agenda view: all days with events, sorted
  const agendaDays = useMemo(() =>
    Object.entries(eventsByDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateStr, items]) => ({
        dateStr,
        items: [...items].sort((a, b) => a.type.localeCompare(b.type)),
      }))
  , [eventsByDay])

  // ── Day cell: spanning bars (Google Calendar month style) ────────────────
  function renderDayCell({ date, state }: any) {
    const dateStr     = date.dateString
    const lanes       = lanesByDay[dateStr] ?? []
    const isSelected  = dateStr === selected
    const isToday     = dateStr === todayStr
    const isDisabled  = state === 'disabled'
    const isWeekStart = new Date(dateStr + 'T00:00:00').getDay() === 1

    const visibleLanes   = lanes.slice(0, 3)
    const overflowCount  = lanes.slice(3).filter(Boolean).length

    return (
      <Tap
        style={styles.dayCell}
        onPress={() => { if (!isDisabled) setSelected(dateStr) }}
        activeOpacity={0.7}
      >
        <View style={[
          styles.dayNum,
          isToday && !isSelected && styles.dayNumToday,
          isSelected && styles.dayNumSelected,
        ]}>
          <Text style={[
            styles.dayNumText,
            isDisabled && styles.dayNumTextDisabled,
            isToday && !isSelected && styles.dayNumTextToday,
            isSelected && styles.dayNumTextSelected,
          ]}>
            {date.day}
          </Text>
        </View>

        {!isDisabled && visibleLanes.map((item, i) => {
          if (!item) return <View key={i} style={styles.bar} />
          if (item.type === 'aniversari') return (
            <View key={item.data.id} style={[styles.bar, styles.barAniv]}>
              <Emoji e="🎂" size={13} /><Text style={[styles.barText, { color: colors.primary[900], flexShrink: 1 }]} numberOfLines={1}>{item.data.nom}</Text>
            </View>
          )

          const color = item.type === 'event' ? (item.data.color ?? C_EVENT)
                      : item.type === 'torn'  ? grupsTorn.get(clauTorn(item.data))?.color ?? C_TORN : C_ACTA
          const label = item.type === 'torn' ? nomsTorn(item.data) : item.data.titol
          const fet = item.type === 'torn' && tornFet(item.data)

          const iStart = item.type === 'event' ? diaIso(item.data.data_inici)
                       : item.type === 'torn'  ? item.data.data_inici
                       : item.data.data_acta
          const iEnd   = item.type === 'event' ? (item.data.data_fi ? diaIso(item.data.data_fi) : iStart)
                       : item.type === 'torn'  ? (item.data.data_fi ?? iStart)
                       : iStart

          const isStart  = dateStr === iStart
          const isEnd    = dateStr === iEnd
          const showText = isStart || isWeekStart

          return (
            <View
              key={`${item.type}-${item.data.id}`}
              style={[
                styles.bar,
                { backgroundColor: color },
                isStart && styles.barRoundLeft,
                isEnd   && styles.barRoundRight,
              ]}
            >
              {showText && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                  {fet && <Icon name="check" size={10} color={colors.white} />}
                  <Text style={[styles.barText, { flexShrink: 1 }]} numberOfLines={1}>{label}</Text>
                </View>
              )}
            </View>
          )
        })}

        {!isDisabled && overflowCount > 0 && (
          <Text style={styles.barMore}>+{overflowCount}</Text>
        )}
      </Tap>
    )
  }

  // ── Shared item card ──────────────────────────────────────────────────────
  function renderItem(item: AgendaItem, idx: number, keyPrefix = '') {
    if (item.type === 'event') {
      const evColor = item.data.color ?? C_EVENT
      return (
        <Tap
          key={`${keyPrefix}ev-${item.data.id}`}
          style={styles.itemCard}
          onPress={() => router.push({ pathname: '/event/[id]', params: { id: item.data.id } } as any)}
          activeOpacity={0.75}
        >
          <EventDateBox inici={item.data.data_inici} fi={item.data.data_fi} color={evColor} />
          <View style={{ flex: 1, gap: 2 }}>
            <TextTitol style={styles.itemTitle} numberOfLines={1}>{item.data.titol}</TextTitol>
            {item.data.lloc && <IconText icon="map-pin" style={styles.itemMeta}>{item.data.lloc}</IconText>}
            <IconText icon="users-three" style={styles.itemMeta}>
              {(() => {
                const n = (item.data.event_rsvp ?? []).filter((r: any) => r.estat === 'apuntat').length
                return item.data.limit_places ? `${n}/${item.data.limit_places}` : `${n}`
              })()}
            </IconText>
          </View>
          {rsvpMap[item.data.id] === 'apuntat' && <Icon name="check" size={16} color={evColor} />}
        </Tap>
      )
    }

    if (item.type === 'aniversari') {
      const x = item.data, meu = x.user_id === jo
      const festa = events.find(e => (e as any).aniversari_de === x.user_id && Math.abs(+new Date(e.data_inici) - +new Date(x.dia + 'T12:00:00')) < 45 * 86400000)
      return (
        <View key={`${keyPrefix}${x.id}`} style={styles.aniv}>
          <View style={styles.anivDalt}>
            <Avatar name={x.nom} uri={x.avatar_url} size="lg" />
            <View style={{ flex: 1 }}>
              <Text style={styles.anivTitol}>{meu ? t('aniversari.teu') : t('aniversari.de', { nom: x.nom })}</Text>
              <Text style={styles.itemMeta}>{fullDayLabel(x.dia, todayStr)}</Text>
            </View>
            <Emoji e="🎂" size={44} />
          </View>
          <View style={styles.anivBotons}>
            {!meu && <Button size="sm" icon="eye-slash" style={{ flexGrow: 1 }} label={t('aniversari.xat', { nom: x.nom })} loading={obrint} onPress={() => obriXat(x.user_id)} />}
            <Button size="sm" variant="secondary" icon="calendar-dots" style={{ flexGrow: 1 }} label={t(festa ? 'aniversari.festa' : 'aniversari.event')} onPress={() => router.push((festa ? `/event/${festa.id}` : { pathname: '/event/create', params: { titol: t('aniversari.de', { nom: x.nom }), dia: x.dia, aniversari: x.user_id } }) as any)} />
          </View>
          {!meu && <Text style={styles.anivPeu}>{t('aniversari.xat.sub', { nom: x.nom })}</Text>}
        </View>
      )
    }

    if (item.type === 'torn') {
      const torn = item.data as Torn, noms = nomsTorn(torn), fet = tornFet(torn)
      return (
        <View key={`${keyPrefix}torn-${torn.id}-${idx}`} style={[styles.tornCard, { borderLeftColor: grupsTorn.get(clauTorn(torn))?.color ?? C_TORN }]}>
          <Icon name="broom" size={22} color={grupsTorn.get(clauTorn(torn))?.color ?? C_TORN} />
          <View style={{ flex: 1, gap: 1 }}>
            <Text style={styles.itemTitle}>{noms}</Text>
            <Text style={styles.itemMeta}>{t(fet ? 'torns.fet' : 'agenda.torn')} · {fmtRange(torn.data_inici, torn.data_fi)}</Text>
          </View>
          {tornComençat(torn) && <TicTorn fet={fet} noms={noms} onChange={f => canviaTorn(torn.id, f)} />}
        </View>
      )
    }

    return (
      <Tap
        key={`${keyPrefix}acta-${item.data.id}`}
        style={styles.itemCard}
        onPress={() => collaActiva && router.push({ pathname: '/colla/[id]/actes', params: { id: collaActiva.id, actaId: item.data.id } } as any)}
        activeOpacity={0.75}
      >
        <View style={[styles.timeChip, { backgroundColor: colors.accent[50] }]}>
          <Icon name="bank" size={20} color={colors.gray[600]} />
        </View>
        <View style={{ flex: 1 }}>
          <TextTitol style={styles.itemTitle} numberOfLines={1}>{item.data.titol}</TextTitol>
          <Text style={styles.itemMeta}>{fmtDate(item.data.data_acta)}</Text>
        </View>
      </Tap>
    )
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>

      <View style={styles.topBar}>
        <Text style={styles.titol} accessibilityRole="header">{t('tabs.agenda')}</Text>
        <View style={styles.topRight}>
          {selected !== todayStr && (
            <Button size="sm" variant="ghost" label={t('common.today')} onPress={() => {
              setSelected(todayStr); setYear(today.getFullYear()); setMonth(today.getMonth())
            }} />
          )}
          <IconButton icon="cake" label={t('aniversari.mostra')} color={showAniv ? colors.primary[900] : colors.gray[500]} fons={showAniv ? C_ANIV : undefined} onPress={() => useDataCache.getState().put('mostra_aniversaris', !showAniv)} />
          <IconButton icon="broom" label={t('modul.torns')} color={showTorns ? colors.white : colors.gray[500]} fons={showTorns ? C_TORN : undefined} onPress={() => useDataCache.getState().put('mostra_torns', !showTorns)} />
          <IconButton icon="plus" label={t('home.qa.event')} color={colors.white} fons={colors.primary[600]} onPress={() => router.push('/event/create')} />
        </View>
      </View>
      <Segments<'month' | 'agenda'> valor={viewMode} onChange={setViewMode} opcions={[
        { key: 'month', label: t('agenda.mes') }, { key: 'agenda', label: t('agenda.llista') },
      ]} />

      {viewMode === 'month' ? (
        // ── Month: Google Calendar–style grid + selected day list ─────────
        <ScrollView showsVerticalScrollIndicator={false}>
          <View>
            <Calendar
              key={`${year}-${month}`}
              current={toDateStr(year, month, 1)}
              firstDay={1}
              enableSwipeMonths
              onMonthChange={({ year: y, month: m }) => { setYear(y); setMonth(m - 1) }}
              theme={HEADER_THEME}
              dayComponent={renderDayCell}
            />
          </View>

          {llegenda && <View style={styles.llegenda}>{llegenda}</View>}

          <View style={[styles.listContent, styles.dia]}>
            <Text style={styles.dayHeader}>{fullDayLabel(selected, todayStr)}</Text>
            {loading ? (
              <ActivityIndicator color={C_EVENT} style={{ marginTop: spacing[6] }} />
            ) : dayItems.length === 0 ? (
              <Text style={styles.emptyText}>{t('agenda.buit')}</Text>
            ) : (
              dayItems.map((item, idx) => renderItem(item, idx))
            )}
          </View>
        </ScrollView>

      ) : (
        // ── Agenda: infinite chronological list ───────────────────────────
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          {llegenda}
          {loading ? (
            <ActivityIndicator color={C_EVENT} style={{ marginTop: spacing[8] }} />
          ) : agendaDays.length === 0 ? (
            <Text style={styles.emptyText}>{t('agenda.buit')}</Text>
          ) : (
            agendaDays.map(({ dateStr, items }) => (
              <View key={dateStr}>
                <Tap
                  style={[styles.agendaDayRow, dateStr === selected && styles.agendaDayRowActive]}
                  onPress={() => { setSelected(dateStr); setViewMode('month') }}
                  activeOpacity={0.6}
                >
                  <Text style={[
                    styles.agendaDayText,
                    dateStr === todayStr && styles.agendaDayTextToday,
                    dateStr === selected && styles.agendaDayTextActive,
                  ]}>
                    {fullDayLabel(dateStr, todayStr)}
                  </Text>
                </Tap>
                {items.map((item, idx) => renderItem(item, idx, `${dateStr}-`))}
              </View>
            ))
          )}
          <View style={{ height: spacing[8] }} />
        </ScrollView>
      )}
    </SafeAreaView>
  )
}

// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.white },

  topBar:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.screenH, paddingTop: spacing[4] },
  titol:    { ...typography.display, color: colors.gray[900] },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
  dia:      { borderTopWidth: 1, borderTopColor: colors.gray[200], backgroundColor: colors.gray[50], minHeight: 260, paddingBottom: spacing[8], marginTop: spacing[2] },

  aniv:       { backgroundColor: colors.gold[50], borderRadius: radius.lg, borderWidth: 1, borderColor: colors.gold[100], padding: spacing[4], gap: spacing[4], marginBottom: spacing[2] },
  anivDalt:   { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  anivTitol:  { ...typography.h2, color: colors.gray[900] },
  anivBotons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  anivPeu:    { ...typography.bodySm, color: colors.gold[700] },
  barAniv:    { backgroundColor: C_ANIV, flexDirection: 'row', alignItems: 'center', gap: 1, borderRadius: 3 },

  // Day cell
  dayCell:             { alignItems: 'center', paddingTop: 2, width: '100%', minHeight: 46 },
  dayNum:              { width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 1 },
  dayNumToday:         { backgroundColor: colors.primary[50] },
  dayNumSelected:      { backgroundColor: colors.primary[600] },
  dayNumText:          { fontSize: 13, color: colors.gray[700] },
  dayNumTextDisabled:  { color: colors.gray[300] },
  dayNumTextToday:     { color: colors.primary[600], fontWeight: '700' },
  dayNumTextSelected:  { color: '#fff', fontWeight: '700' },

  // Spanning bars
  bar:           { width: '100%', height: 14, marginBottom: 1, justifyContent: 'center', paddingHorizontal: 3 },
  barRoundLeft:  { borderTopLeftRadius: 3, borderBottomLeftRadius: 3, marginLeft: 2 },
  barRoundRight: { borderTopRightRadius: 3, borderBottomRightRadius: 3, marginRight: 2 },
  barText:       { fontSize: 10, lineHeight: 12, color: '#fff', fontWeight: '600' },
  barMore:       { fontSize: 10, color: colors.gray[400], marginTop: 1 },

  // List section
  listContent: { paddingHorizontal: spacing.screenH, paddingTop: spacing[3], gap: spacing[3] },
  dayHeader:   { ...typography.h2, color: colors.gray[900] },
  emptyText:   { ...typography.body, color: colors.gray[500] },

  // Agenda view day headers
  agendaDayRow:       { paddingVertical: spacing[2], borderLeftWidth: 2, borderLeftColor: 'transparent', paddingLeft: spacing[2] },
  agendaDayRowActive: { borderLeftColor: colors.primary[600] },
  agendaDayText:      { ...typography.h3, color: colors.gray[700] },
  agendaDayTextToday: { color: colors.primary[600] },
  agendaDayTextActive:{ color: colors.primary[600], fontWeight: '700' },

  // Item cards
  itemCard:   { backgroundColor: colors.white, borderRadius: radius.md, padding: spacing[3], flexDirection: 'row', alignItems: 'center', gap: spacing[3], ...surfaces.card },
  timeChip:   { borderRadius: radius.sm, paddingHorizontal: spacing[2], paddingVertical: spacing[1], minWidth: 50, alignItems: 'center', justifyContent: 'center', height: 40 },
  itemTitle:  { ...typography.h3, color: colors.gray[900] },
  itemMeta:   { ...typography.bodySm, color: colors.gray[500] },

  tornCard:   { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingVertical: spacing[2], paddingHorizontal: spacing[3], backgroundColor: colors.white, borderRadius: radius.md, ...surfaces.card, borderLeftWidth: 5 },
  llegenda:   { paddingHorizontal: spacing.screenH, paddingVertical: spacing[3] },
})
