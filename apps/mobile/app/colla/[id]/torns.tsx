import { View, ScrollView, StyleSheet, ActivityIndicator, Alert } from 'react-native'
import { useTancaAmbEnrere } from '@/lib/enrere'
import { useAlEntrar } from '@/lib/dades'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getUsuari, supabase } from '@/lib/supabase'
import { useCollaStore } from '@/stores/colla'
import { clauTorn, grupsDeTorns, marcaTorn, nomsTorn, tornAra, tornComençat, tornFet, tornPassat, type CanviTorn, type Torn } from '@/lib/torns'
import { SERVIDOR_AL_DIA } from '@/lib/servidor'
import { idiomaData } from '@/lib/temps'
import { LlegendaTorns, TicTorn } from '@/components/Torns'
import { colors, typography, spacing, radius, surfaces } from '@/theme'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button, IconButton } from '@/components/ui/Button'
import { DatePicker } from '@/components/ui/DatePicker'
import { Full } from '@/components/ui/Full'
import { EmptyState } from '@/components/ui/EmptyState'
import { Text } from '@/components/ui/Text'
import { Tap } from '@/components/ui/Tap'
import { Icon } from '@/components/ui/Icon'
import { ScreenHeader } from '@/components/ui/ScreenHeader'

type ViewMode = 'list' | 'config'
type Periodicitat = 'setmanal' | 'quinzenal' | 'mensual'
type Grup = { id: string; membres: string[] }

const PERIOD_LABELS: Record<Periodicitat, string> = {
  setmanal:  'Setmanal',
  quinzenal: 'Quinzenal',
  mensual:   'Mensual',
}

const PERIOD_DAYS: Record<Periodicitat, number> = {
  setmanal: 7, quinzenal: 14, mensual: 30,
}

function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16)
  })
}

export default function TornsScreen() {
  const { t } = useTranslation()
  const { id: collaId } = useLocalSearchParams<{ id: string }>()
  const { isComissioActiva } = useCollaStore()
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  useTancaAmbEnrere(viewMode !== 'list', () => setViewMode('list'))
  const [torns, setTorns] = useState<Torn[]>([])
  const [canvis, setCanvis] = useState<CanviTorn[]>([])
  const [canviant, setCanviant] = useState<Torn | null>(null)
  const [fent, setFent] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)

  // Config state
  const [configLoading, setConfigLoading] = useState(false)
  const [membresDisponibles, setMembresDisponibles] = useState<any[]>([])
  const [grups, setGrups] = useState<Grup[]>([])
  const [periodicitat, setPeriodicitat] = useState<Periodicitat>('setmanal')
  const [dataInici, setDataInici] = useState<Date>(new Date())
  const [saving, setSaving] = useState(false)
  const [configGrups, setConfigGrups] = useState<{ membres: string[] }[]>([])

  useAlEntrar(() => { loadTorns() }, [collaId])

  async function loadTorns() {
    const { data: { user } } = await getUsuari()
    setUserId(user?.id ?? null)

    const oneMonthAgo = new Date(); oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1)
    const sixMonthsAhead = new Date(); sixMonthsAhead.setMonth(sixMonthsAhead.getMonth() + 6)

    const [tornsRes, configRes, canvisRes] = await Promise.all([
      supabase
        .from('torns_neteja')
        .select('*, torn_membres(*, profiles(nom, avatar_url))')
        .eq('colla_id', collaId)
        .gte('data_inici', oneMonthAgo.toISOString().slice(0, 10))
        .lte('data_inici', sixMonthsAhead.toISOString().slice(0, 10))
        .order('data_inici', { ascending: true }),
      supabase.from('torns_config').select('grups').eq('colla_id', collaId).maybeSingle(),
      SERVIDOR_AL_DIA ? supabase.from('torn_canvis').select('id, torn_id, amb_id, demanat_per, profiles(nom)').eq('colla_id', collaId).order('created_at') : null,
    ])

    setCanvis((canvisRes?.data ?? []) as unknown as CanviTorn[])
    setTorns((tornsRes.data ?? []) as Torn[])
    if (configRes.data?.grups) setConfigGrups(configRes.data.grups)
    setLoading(false)
  }

  async function openConfig() {
    setConfigLoading(true)
    setViewMode('config')

    const [membresRes, configRes] = await Promise.all([
      supabase.from('colla_membres')
        .select('user_id, profiles(nom, avatar_url)')
        .eq('colla_id', collaId).eq('estat', 'actiu'),
      supabase.from('torns_config').select('*').eq('colla_id', collaId).maybeSingle(),
    ])

    setMembresDisponibles(membresRes.data ?? [])

    if (configRes.data) {
      const cfg = configRes.data
      setPeriodicitat(cfg.periodicitat as Periodicitat)
      setDataInici(new Date(cfg.data_inici + 'T00:00:00'))

      if (cfg.grups && Array.isArray(cfg.grups) && cfg.grups.length > 0) {
        setGrups(cfg.grups.map((g: any) => ({ id: uuidv4(), membres: g.membres ?? [] })))
      } else if (cfg.membres_ordre?.length > 0) {
        // Migrate from legacy format: split flat list into groups of num_per_torn
        const n = cfg.num_per_torn ?? 1
        const ordre: string[] = cfg.membres_ordre
        const legacyGrups: Grup[] = []
        for (let i = 0; i < ordre.length; i += n) {
          legacyGrups.push({ id: uuidv4(), membres: ordre.slice(i, i + n) })
        }
        setGrups(legacyGrups)
      } else {
        setGrups([{ id: uuidv4(), membres: [] }])
      }
    } else {
      setPeriodicitat('setmanal')
      setDataInici(new Date())
      setGrups([{ id: uuidv4(), membres: [] }])
    }

    setConfigLoading(false)
  }

  // ── Group management ──────────────────────────────────────────

  function addGrup() {
    setGrups(prev => [...prev, { id: uuidv4(), membres: [] }])
  }

  function removeGrup(id: string) {
    setGrups(prev => prev.filter(g => g.id !== id))
  }

  function toggleGrupMembre(grupId: string, uid: string) {
    setGrups(prev => prev.map(g => {
      if (g.id !== grupId) return g
      const membres = g.membres.includes(uid)
        ? g.membres.filter(id => id !== uid)
        : [...g.membres, uid]
      return { ...g, membres }
    }))
  }

  // ── Save config ───────────────────────────────────────────────

  async function handleSaveConfig() {
    if (grups.length === 0) {
      Alert.alert('Error', 'Cal com a mínim un grup de neteja')
      return
    }
    const buit = grups.findIndex(g => g.membres.length === 0)
    if (buit !== -1) {
      Alert.alert('Error', `El grup ${buit + 1} no té cap membre`)
      return
    }

    setSaving(true)
    try {
      const grupsData = grups.map(g => ({ membres: g.membres }))

      // Upsert config — one row per colla (UNIQUE on colla_id)
      await supabase.from('torns_config').upsert({
        colla_id:      collaId,
        periodicitat,
        data_inici:    dataInici.toISOString().slice(0, 10),
        grups:         grupsData,
        // keep legacy cols updated for any external readers
        num_per_torn:  Math.max(...grups.map(g => g.membres.length)),
        membres_ordre: grups.flatMap(g => g.membres),
        updated_at:    new Date().toISOString(),
      }, { onConflict: 'colla_id' })

      // Delete ALL pendent turns (past + future) — keeps 'fet' records intact
      await supabase.from('torns_neteja').delete()
        .eq('colla_id', collaId).eq('estat', 'pendent')

      // Generate turns starting from today (or dataInici if in the future)
      const periodDays = PERIOD_DAYS[periodicitat]
      const periodMs   = periodDays * 24 * 60 * 60 * 1000
      const dataIniciMs = new Date(dataInici.toISOString().slice(0, 10) + 'T00:00:00').getTime()
      const todayMs     = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00').getTime()
      const endMs       = todayMs + 6 * 30 * 24 * 60 * 60 * 1000

      // Find the first turn >= today, preserving rotation parity from dataInici
      let turnNumber: number
      let firstTurnMs: number
      if (todayMs <= dataIniciMs) {
        turnNumber  = 0
        firstTurnMs = dataIniciMs
      } else {
        turnNumber  = Math.ceil((todayMs - dataIniciMs) / periodMs)
        firstTurnMs = dataIniciMs + turnNumber * periodMs
      }

      const tornsNeteja: any[] = []
      const tornMembresRows: any[] = []

      let curMs  = firstTurnMs
      let tNum   = turnNumber

      while (curMs < endMs) {
        const grup  = grupsData[tNum % grupsData.length]
        const fiMs  = curMs + periodMs - 24 * 60 * 60 * 1000
        const id    = uuidv4()

        tornsNeteja.push({
          id,
          colla_id:   collaId,
          data_inici: new Date(curMs).toISOString().slice(0, 10),
          data_fi:    new Date(fiMs).toISOString().slice(0, 10),
          estat:      'pendent',
        })

        for (const uid of grup.membres) {
          tornMembresRows.push({ torn_id: id, user_id: uid })
        }

        curMs += periodMs
        tNum++
      }

      for (let i = 0; i < tornsNeteja.length; i += 50)
        await supabase.from('torns_neteja').insert(tornsNeteja.slice(i, i + 50))
      for (let i = 0; i < tornMembresRows.length; i += 50)
        await supabase.from('torn_membres').insert(tornMembresRows.slice(i, i + 50))

      setViewMode('list')
      loadTorns()
    } catch (e: any) {
      Alert.alert('Error', e.message)
    } finally {
      setSaving(false)
    }
  }

  async function canvia(id: string, fet: boolean) {
    const posa = (estat: string) => setTorns(ts => ts.map(x => (x.id === id ? { ...x, estat } : x)))
    posa(fet ? 'fet' : 'pendent')
    if (!(await marcaTorn(id, fet))) posa(fet ? 'pendent' : 'fet')
  }

  /** Demanar, retirar, acceptar o dir que no: una crida i a tornar a llegir */
  async function fes(clau: string, crida: PromiseLike<{ error: { message: string } | null }>) {
    setFent(clau)
    const { error } = await crida
    if (error) Alert.alert(t('common.error'), error.message)
    await loadTorns()
    setFent(null)
    return !error
  }

  // ── Config view ───────────────────────────────────────────────

  if (viewMode === 'config') {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScreenHeader title="Configurar torns" onBack={() => setViewMode('list')} />

        {configLoading ? (
          <ActivityIndicator color={colors.primary[600]} style={{ marginTop: spacing[8] }} />
        ) : (
          <ScrollView contentContainerStyle={styles.configContent} showsVerticalScrollIndicator={false}>

            {/* Periodicitat */}
            <Text style={styles.sectionLabel}>Freqüència de rotació</Text>
            <View style={styles.optionRow}>
              {(Object.entries(PERIOD_LABELS) as [Periodicitat, string][]).map(([key, label]) => (
                <Tap
                  key={key}
                  style={[styles.optionBtn, periodicitat === key && styles.optionBtnActive]}
                  onPress={() => setPeriodicitat(key)}
                >
                  <Text style={[styles.optionText, periodicitat === key && styles.optionTextActive]}>
                    {label}
                  </Text>
                </Tap>
              ))}
            </View>

            {/* Data inici */}
            <DatePicker
              label="Inici de la rotació"
              value={dataInici}
              onChange={setDataInici}
            />

            {/* Grups */}
            <View style={styles.grupsSectionHeader}>
              <Text style={styles.sectionLabel}>
                Grups de neteja ({grups.length})
              </Text>
              <Text style={styles.sectionSub}>
                Cada {PERIOD_LABELS[periodicitat].toLowerCase()} li toca a un grup diferent, en ordre
              </Text>
            </View>

            {grups.map((grup, gIdx) => {
              const totalMembres = membresDisponibles.length
              return (
                <View key={grup.id} style={styles.grupCard}>
                  <View style={styles.grupCardHeader}>
                    <Text style={styles.grupTitol}>Grup {gIdx + 1}</Text>
                    <View style={styles.grupHeaderRight}>
                      <Text style={styles.grupComptador}>
                        {grup.membres.length}/{totalMembres} membres
                      </Text>
                      {grups.length > 1 && (
                        <Tap onPress={() => removeGrup(grup.id)} hitSlop={8}>
                          <Icon name="trash" size={16} color={colors.gray[400]} />
                        </Tap>
                      )}
                    </View>
                  </View>

                  <View style={styles.grupMembres}>
                    {membresDisponibles.map(m => {
                      const uid = m.user_id
                      const isIn = grup.membres.includes(uid)
                      return (
                        <Tap
                          key={uid}
                          style={[styles.membreChip, isIn && styles.membreChipActive]}
                          onPress={() => toggleGrupMembre(grup.id, uid)}
                          activeOpacity={0.7}
                        >
                          <Avatar
                            name={m.profiles?.nom ?? ''}
                            uri={m.profiles?.avatar_url}
                            size="xs"
                          />
                          <Text style={[styles.membreChipText, isIn && styles.membreChipTextActive]}
                            numberOfLines={1}
                          >
                            {m.profiles?.nom}
                          </Text>
                          {isIn && <Icon name="check" size={11} color={colors.primary[600]} />}
                        </Tap>
                      )
                    })}
                  </View>
                </View>
              )
            })}

            <Tap style={styles.addGrupBtn} onPress={addGrup}>
              <Text style={styles.addGrupText}>+ Afegir grup</Text>
            </Tap>

            <Button
              label="Guardar i generar torns"
              size="lg"
              loading={saving}
              onPress={handleSaveConfig}
            />
            <View style={{ height: spacing[8] }} />
          </ScrollView>
        )}
      </SafeAreaView>
    )
  }

  // ── List view ─────────────────────────────────────────────────

  const actual = torns.find(tornAra)
  const grupsTorn = grupsDeTorns(torns, configGrups)
  const esMeu = (x: Torn) => x.torn_membres.some(m => m.user_id === userId)
  const torn = (id: string) => torns.find(x => x.id === id)
  const rebuts = canvis.filter(c => { const a = torn(c.torn_id), b = torn(c.amb_id); return a && b && esMeu(b) && !tornFet(a) && !tornFet(b) && !tornPassat(a) && !tornPassat(b) })
  const canviable = (x: Torn) => SERVIDOR_AL_DIA && esMeu(x) && !tornFet(x) && !tornPassat(x)
  // Els dels altres que encara s'han de fer, sense ningú que estiga també en el meu
  const possibles = canviant ? torns.filter(x => !tornFet(x) && !tornPassat(x) && !x.torn_membres.some(m => canviant.torn_membres.some(y => y.user_id === m.user_id))) : []
  const botoCanvi = (x: Torn) => {
    const c = canvis.find(y => y.torn_id === x.id), amb = c && torn(c.amb_id)
    return <Button size="sm" variant={c ? 'ghost' : 'secondary'} icon={c ? 'clock' : 'arrows-clockwise'} label={t(amb ? 'torns.swap.pendingShort' : 'torns.canvi.demana')} accessibilityLabel={`${t(amb ? 'torns.swap.pendingShort' : 'torns.canvi.demana')}: ${dates(x)}`} onPress={() => setCanviant(x)} />
  }
  const demanat = canviant && canvis.find(c => c.torn_id === canviant.id), demanatAmb = demanat && torn(demanat.amb_id)
  const dates = (x: Torn) => [x.data_inici, x.data_fi].map(d => new Date(d + 'T00:00:00').toLocaleDateString(idiomaData(), { day: 'numeric', month: 'short' })).join(' – ')

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title={t('torns.list.title')} right={isComissioActiva() ? <IconButton icon="gear-six" label={t('torns.config.title')} onPress={openConfig} /> : undefined} />

      {loading ? (
        <ActivityIndicator color={colors.primary[600]} style={{ marginTop: spacing[8] }} />
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {rebuts.map(c => (
            <View key={c.id} style={styles.canvi}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
                <Icon name="arrows-clockwise" size={26} color={colors.primary[600]} />
                <Text style={styles.canviTitol}>{t('torns.canvi.vol', { nom: c.profiles?.nom ?? '?' })}</Text>
              </View>
              <Text style={styles.canviText}>{t('torns.canvi.tu', { dates: dates(torn(c.torn_id)!) })}{'\n'}{t('torns.canvi.ell', { nom: nomsTorn(torn(c.torn_id)!), dates: dates(torn(c.amb_id)!) })}</Text>
              <View style={{ flexDirection: 'row', gap: spacing[2] }}>
                <Button style={{ flex: 1 }} variant="secondary" label={t('torns.canvi.no')} disabled={!!fent} onPress={() => fes(c.id, supabase.rpc('respon_canvi_torn', { p_canvi: c.id, p_si: false }))} />
                <Button style={{ flex: 1 }} label={t('torns.swap.accept')} loading={fent === c.id} onPress={() => fes(c.id, supabase.rpc('respon_canvi_torn', { p_canvi: c.id, p_si: true }))} />
              </View>
            </View>
          ))}

          {actual ? (
            <View style={[styles.actual, { borderTopColor: grupsTorn.get(clauTorn(actual))!.color }]}>
              <View style={styles.actualDalt}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.actualTitol}>{t(tornFet(actual) ? 'torns.fet' : esMeu(actual) ? 'torns.list.myTurn' : 'torns.ara')}</Text>
                  <Text style={styles.dates}>{dates(actual)}</Text>
                </View>
                {tornFet(actual) && <Icon name="check-circle" size={44} color={colors.success[600]} />}
              </View>
              <View style={styles.membres}>
                {actual.torn_membres.map(m => (
                  <View key={m.user_id} style={styles.membre}>
                    <Avatar name={m.profiles?.nom ?? ''} uri={m.profiles?.avatar_url} size="sm" />
                    <Text style={styles.membreNom}>{m.profiles?.nom}</Text>
                  </View>
                ))}
              </View>
              {tornFet(actual)
                ? <Button variant="secondary" icon="arrow-bend-up-left" label={t('torns.list.unmarkDone')} onPress={() => canvia(actual.id, false)} />
                : <Button icon="check" label={t('torns.list.markDone')} onPress={() => canvia(actual.id, true)} />}
              {canviable(actual) && botoCanvi(actual)}
            </View>
          ) : torns.length > 0 && (
            <View style={styles.noTorn}>
              <Text style={styles.dates}>{t('torns.cap')}</Text>
            </View>
          )}

          {torns.length === 0 ? (
            <EmptyState icon="broom" title={t('torns.list.empty')} subtitle={t('torns.list.emptyHint')} />
          ) : (
            <>
              <Text style={styles.sectionTitle}>{t('torns.list.calendar')}</Text>
              <LlegendaTorns grups={[...grupsTorn.values()]} />
              <View style={styles.tornsList}>
                {torns.map((x, i) => (
                  <View key={x.id} style={[styles.tornRow, i > 0 && styles.separa, tornAra(x) && { backgroundColor: colors.primary[50] }]}>
                    <View style={[styles.franja, { backgroundColor: grupsTorn.get(clauTorn(x))!.color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowNoms}>{nomsTorn(x)}</Text>
                      <Text style={styles.rowDates}>{dates(x)}</Text>
                    </View>
                    {canviable(x) && !tornAra(x) ? botoCanvi(x) : esMeu(x) && !tornFet(x) ? <View><Badge label={t('torns.list.badge.me')} variant="primary" size="sm" /></View> : null}
                    {tornComençat(x) && <TicTorn fet={tornFet(x)} noms={nomsTorn(x)} onChange={f => canvia(x.id, f)} />}
                  </View>
                ))}
              </View>
            </>
          )}
        </ScrollView>
      )}

      <Full visible={!!canviant} onClose={() => setCanviant(null)} title={t('torns.swap.title')}>
        {canviant && (demanatAmb ? (
          <>
            <Text style={styles.canviText}>{t('torns.canvi.esperant', { nom: nomsTorn(demanatAmb), meu: dates(canviant), seu: dates(demanatAmb) })}</Text>
            <Button variant="secondary" label={t('torns.canvi.retira')} loading={fent === 'retira'} onPress={async () => { if (await fes('retira', supabase.rpc('respon_canvi_torn', { p_canvi: demanat!.id, p_si: false }))) setCanviant(null) }} />
          </>
        ) : (
          <>
            <Text style={styles.canviText}>{t('torns.canvi.tria', { dates: dates(canviant) })}</Text>
            {possibles.length === 0 && <Text style={styles.dates}>{t('torns.swap.noTorns')}</Text>}
            <View style={{ gap: spacing[2] }}>
              {possibles.map(x => (
                <Tap key={x.id} style={styles.opcio} disabled={!!fent} accessibilityRole="button" onPress={async () => { if (await fes(x.id, supabase.rpc('demana_canvi_torn', { p_torn: canviant.id, p_amb: x.id }))) setCanviant(null) }}>
                  <View style={[styles.franja, { backgroundColor: grupsTorn.get(clauTorn(x))!.color }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowNoms}>{nomsTorn(x)}</Text>
                    <Text style={styles.rowDates}>{dates(x)}</Text>
                  </View>
                  {fent === x.id ? <ActivityIndicator color={colors.primary[600]} /> : <Icon name="caret-right" size={18} color={colors.gray[400]} />}
                </Tap>
              ))}
            </View>
          </>
        ))}
      </Full>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: colors.gray[50] },

  // List view
  content:           { padding: spacing.screenH, gap: spacing[4] },
  actual:        { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing[5], gap: spacing[4], ...surfaces.card, borderTopWidth: 6 },
  actualDalt:    { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  actualTitol:   { ...typography.h2, color: colors.gray[900] },
  dates:         { ...typography.body, color: colors.gray[500] },
  membres:       { flexDirection: 'row', gap: spacing[3], flexWrap: 'wrap' },
  membre:        { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  membreNom:     { ...typography.body, color: colors.gray[700] },
  canvi:         { backgroundColor: colors.primary[50], borderRadius: radius.lg, padding: spacing[5], gap: spacing[4], borderWidth: 1.5, borderColor: colors.primary[200] },
  canviTitol:    { ...typography.h3, color: colors.gray[900], flex: 1 },
  canviText:     { ...typography.body, color: colors.gray[700] },
  opcio:         { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 64, paddingRight: spacing[4], borderRadius: radius.md, borderWidth: 1, borderColor: colors.gray[200], overflow: 'hidden' },
  noTorn:        { backgroundColor: colors.gray[100], borderRadius: radius.md, padding: spacing[4], alignItems: 'center' },
  sectionTitle:  { ...typography.h2, color: colors.gray[900] },
  tornsList:     { backgroundColor: colors.white, borderRadius: radius.md, overflow: 'hidden', ...surfaces.card },
  tornRow:       { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingRight: spacing[2], gap: spacing[3] },
  separa:        { borderTopWidth: 1, borderTopColor: colors.gray[100] },
  franja:        { width: 6, alignSelf: 'stretch' },
  rowNoms:       { ...typography.body, fontWeight: '600', color: colors.gray[900] },
  rowDates:      { ...typography.bodySm, color: colors.gray[500] },

  // Config view
  configContent:      { padding: spacing.screenH, gap: spacing[4] },
  sectionLabel:       { ...typography.label, color: colors.gray[500] },
  sectionSub:         { ...typography.caption, color: colors.gray[400] },
  grupsSectionHeader: { gap: spacing[1] },
  optionRow:          { flexDirection: 'row', gap: spacing[2] },
  optionBtn:          { flex: 1, paddingVertical: spacing[3], borderRadius: radius.sm, alignItems: 'center', backgroundColor: colors.gray[100] },
  optionBtnActive:    { backgroundColor: colors.primary[50], borderWidth: 1.5, borderColor: colors.primary[600] },
  optionText:         { ...typography.bodySm, color: colors.gray[500], fontWeight: '600' },
  optionTextActive:   { color: colors.primary[600] },

  grupCard:         { backgroundColor: colors.white, borderRadius: radius.md, padding: spacing[4], gap: spacing[3], ...surfaces.card },
  grupCardHeader:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grupTitol:        { ...typography.h3, color: colors.gray[900] },
  grupHeaderRight:  { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  grupComptador:    { ...typography.caption, color: colors.gray[400] },
  grupDeleteIcon:   { fontSize: 16, color: colors.gray[400] },

  grupMembres:         { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  membreChip:          { flexDirection: 'row', alignItems: 'center', gap: spacing[1], paddingHorizontal: spacing[2], paddingVertical: 6, borderRadius: radius.xs, backgroundColor: colors.gray[100], borderWidth: 1.5, borderColor: 'transparent' },
  membreChipActive:    { backgroundColor: colors.primary[50], borderColor: colors.primary[500] },
  membreChipText:      { ...typography.caption, color: colors.gray[600], fontWeight: '600', maxWidth: 80 },
  membreChipTextActive:{ color: colors.primary[700] },
  membreChipCheck:     { fontSize: 11, color: colors.primary[600], fontWeight: '700' },

  addGrupBtn:  { borderWidth: 1.5, borderColor: colors.primary[400], borderStyle: 'dashed', borderRadius: radius.md, paddingVertical: spacing[3], alignItems: 'center' },
  addGrupText: { ...typography.body, color: colors.primary[600], fontWeight: '600' },
})
