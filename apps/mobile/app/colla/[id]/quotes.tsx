import { View, ScrollView, StyleSheet, ActivityIndicator, Alert } from 'react-native'
import { useAlEntrar } from '@/lib/dades'
import { Modal } from '@/components/ui/Modal'
import { useLocalSearchParams } from 'expo-router'
import { useState, useEffect } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { diaLocal, idiomaData } from '@/lib/temps'
import { confirma } from '@/lib/confirma'
import { supabase } from '@/lib/supabase'
import { useCollaStore } from '@/stores/colla'
import { colors, typography, spacing, radius, surfaces } from '@/theme'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { DatePicker } from '@/components/ui/DatePicker'
import { Text, TextInput } from '@/components/ui/Text'
import { Tap } from '@/components/ui/Tap'
import { Icon } from '@/components/ui/Icon'

const PERIODES = ['mensual', 'trimestral', 'semestral', 'anual'] as const
type Periode = typeof PERIODES[number]
const NOM_PERIODE: Record<Periode, string> = { mensual: 'Cada mes', trimestral: 'Cada 3 mesos', semestral: 'Cada 6 mesos', anual: 'Cada any' }
const dataCurta = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(idiomaData(), { day: 'numeric', month: 'short', year: 'numeric' })
const hui = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d }

type Tab = 'Pendent' | 'Pagat' | 'Tots'
const TABS: Tab[] = ['Pendent', 'Pagat', 'Tots']

export default function QuotesScreen() {
  const { id: collaId } = useLocalSearchParams<{ id: string }>()
  const { isComissioActiva } = useCollaStore()
  const [tab, setTab] = useState<Tab>('Pendent')
  const [quotes, setQuotes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [totalPendent, setTotalPendent] = useState(0)
  const [totalRecaptat, setTotalRecaptat] = useState(0)

  // Create modal state
  const [showCreate, setShowCreate] = useState(false)
  const [membres, setMembres] = useState<any[]>([])
  // null: tota la colla
  const [triats, setTriats] = useState<string[] | null>(null)
  const [periode, setPeriode] = useState<Periode | null>(null)
  const [inici, setInici] = useState<Date>(hui)
  const [periodiques, setPeriodiques] = useState<any[]>([])
  const [nouConcepte, setNouConcepte] = useState('')
  const [nouImport, setNouImport] = useState('')
  const [nouDataLimit, setNouDataLimit] = useState<Date | null>(null)
  const [creating, setCreating] = useState(false)

  useEffect(() => { setLoading(true) }, [tab])
  useAlEntrar(() => { loadQuotes() }, [collaId, tab])

  async function loadQuotes() {
    await supabase.rpc('genera_quotes', { p_colla: collaId })
    let q = supabase
      .from('quotes')
      .select('*, profiles(nom, cognoms, avatar_url)')
      .eq('colla_id', collaId)
      .order('created_at', { ascending: false })

    if (tab === 'Pendent') q = q.eq('estat', 'pendent')
    else if (tab === 'Pagat') q = q.eq('estat', 'pagat')

    const [quotesRes, statsRes, periodRes] = await Promise.all([
      q,
      supabase.from('quotes').select('import, estat').eq('colla_id', collaId),
      supabase.from('quotes_periodiques').select('*').eq('colla_id', collaId).order('propera'),
    ])

    setPeriodiques(periodRes.data ?? [])
    setQuotes(quotesRes.data ?? [])

    const stats = statsRes.data ?? []
    setTotalPendent(stats.filter(q => q.estat === 'pendent').reduce((s, q) => s + (q.import ?? 0), 0))
    setTotalRecaptat(stats.filter(q => q.estat === 'pagat').reduce((s, q) => s + (q.import ?? 0), 0))
    setLoading(false)
  }

  async function handleDelete(quota: any) {
    Alert.alert('Eliminar quota', `Eliminar la quota de ${quota.profiles?.nom}?`, [
      { text: 'Cancel·lar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => {
        await supabase.from('quotes').delete().eq('id', quota.id)
        setQuotes(prev => prev.filter(x => x.id !== quota.id))
      }},
    ])
  }

  async function handleMarcarPagat(quota: any) {
    if (!isComissioActiva()) return
    Alert.alert('Marcar com a pagat', `Confirmes el pagament de ${quota.profiles?.nom}?`, [
      { text: 'Cancel·lar', style: 'cancel' },
      { text: 'Confirmar', onPress: async () => {
        await supabase.from('quotes').update({ estat: 'pagat', data_pagament: new Date().toISOString() }).eq('id', quota.id)
        loadQuotes()
      }},
    ])
  }

  async function openCreate() {
    const { data } = await supabase
      .from('colla_membres')
      .select('user_id, profiles(nom, cognoms, avatar_url)')
      .eq('colla_id', collaId)
      .eq('estat', 'actiu')
    setMembres(data ?? [])
    setTriats(null); setPeriode(null); setInici(hui())
    setNouConcepte('')
    setNouImport('')
    setNouDataLimit(null)
    setShowCreate(true)
  }

  async function handleCreate() {
    const num = parseFloat(nouImport.replace(',', '.'))
    if (triats && !triats.length) { Alert.alert('Falta gent', 'Tria almenys una persona, o tota la colla'); return }
    if (isNaN(num) || num <= 0) { Alert.alert('Import invàlid', 'Escriu una quantitat, per exemple 20'); return }
    const concepte = nouConcepte.trim() || (periode ? `Quota ${periode}` : 'Quota')
    if (periode && nouDataLimit && diaLocal(nouDataLimit) < diaLocal(inici)) { Alert.alert('Venciment', 'Ha de ser després del dia que comença'); return }
    setCreating(true)
    const { error } = periode
      ? await supabase.from('quotes_periodiques').insert({
          colla_id: collaId, user_ids: triats, concepte, import: num, periodicitat: periode, inici: diaLocal(inici), propera: diaLocal(inici),
          dies_termini: nouDataLimit ? Math.round((Date.parse(diaLocal(nouDataLimit)) - Date.parse(diaLocal(inici))) / 86400000) : null,
        })
      : await supabase.from('quotes').insert((triats ?? membres.map(m => m.user_id)).map(user_id => ({
          colla_id: collaId, user_id, concepte, import: num, data_limit: nouDataLimit ? diaLocal(nouDataLimit) : null, estat: 'pendent',
        })))
    setCreating(false)
    if (error) { Alert.alert('Error', error.message); return }
    setShowCreate(false)
    loadQuotes()
  }

  async function atura(p: any) {
    if (!(await confirma('Parar la quota', `«${p.concepte}» no es tornarà a demanar. Les que ja estan fetes es queden.`, 'Parar', 'Cancel·lar'))) return
    const { error } = await supabase.from('quotes_periodiques').delete().eq('id', p.id)
    if (error) Alert.alert('Error', error.message)
    else loadQuotes()
  }

  const commuta = (id: string) => setTriats(t => (!t ? [id] : t.includes(id) ? t.filter(x => x !== id) : [...t, id]))

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title="Quotes"
        rightAction={isComissioActiva() ? { label: '+ Nova', onPress: openCreate } : undefined}
      />

      {/* Resum */}
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Text style={styles.statNum}>{totalRecaptat.toFixed(2)} €</Text>
          <Text style={styles.statLabel}>Recaptat</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={[styles.statNum, { color: colors.danger[500] }]}>{totalPendent.toFixed(2)} €</Text>
          <Text style={styles.statLabel}>Pendent</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabsRow}>
        {TABS.map(t => (
          <Tap
            key={t}
            style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>{t}</Text>
          </Tap>
        ))}
      </View>

      {!loading && periodiques.length > 0 && (
        <View style={styles.periodiques}>
          {periodiques.map(p => (
            <View key={p.id} style={styles.periodica}>
              <Icon name="arrows-clockwise" size={20} color={colors.primary[600]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.nom} numberOfLines={1}>{p.concepte} · {Number(p.import).toFixed(2)} €</Text>
                <Text style={styles.concepte}>{NOM_PERIODE[p.periodicitat as Periode]} · pròxima {dataCurta(p.propera)}</Text>
              </View>
              {isComissioActiva() && <Tap onPress={() => atura(p)} style={styles.para} accessibilityLabel={`Parar ${p.concepte}`}><Icon name="trash" size={18} color={colors.gray[500]} /></Tap>}
            </View>
          ))}
        </View>
      )}

      {loading ? (
        <ActivityIndicator color={colors.primary[600]} style={{ marginTop: spacing[8] }} />
      ) : quotes.length === 0 ? (
        <EmptyState icon="clipboard-text" title={`Cap quota ${tab.toLowerCase()}`} subtitle={isComissioActiva() ? 'Crea la primera quota amb el botó + Nova' : ''} />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {quotes.map(quota => (
            <View key={quota.id} style={styles.card}>
              <Avatar
                name={`${quota.profiles?.nom ?? ''} ${quota.profiles?.cognoms ?? ''}`}
                uri={quota.profiles?.avatar_url}
                size="md"
              />
              <View style={styles.info}>
                <Text style={styles.nom}>{quota.profiles?.nom} {quota.profiles?.cognoms}</Text>
                <Text style={styles.concepte}>{quota.concepte ?? 'Quota'}{quota.periode ? ` · ${new Date(`${quota.periode}T12:00:00`).toLocaleDateString(idiomaData(), { month: 'long', year: 'numeric' })}` : ''}</Text>
                {quota.data_limit && (
                  <Text style={styles.dataLimit}>Venciment: {dataCurta(quota.data_limit)}</Text>
                )}
              </View>
              <View style={styles.right}>
                <Text style={styles.import}>{quota.import?.toFixed(2) ?? '—'} €</Text>
                {quota.estat === 'pagat' ? (
                  <Badge label="Pagat" variant="success" size="sm" />
                ) : (
                  isComissioActiva()
                    ? (
                      <Tap style={styles.pagarBtn} onPress={() => handleMarcarPagat(quota)}>
                        <Text style={styles.pagarText}>Confirmar</Text>
                      </Tap>
                    )
                    : <Badge label="Pendent" variant="warning" size="sm" />
                )}
                {isComissioActiva() && (
                  <Tap onPress={() => handleDelete(quota)} hitSlop={8}>
                    <Icon name="trash" size={14} color={colors.gray[400]} />
                  </Tap>
                )}
              </View>
            </View>
          ))}
          <View style={{ height: spacing[8] }} />
        </ScrollView>
      )}

      {/* Create modal */}
      <Modal visible={showCreate} transparent animationType="slide" onRequestClose={() => setShowCreate(false)}>
        <View style={styles.overlay}>
          <ScrollView style={styles.modal} contentContainerStyle={{ gap: spacing[3], paddingBottom: spacing[8] }} keyboardShouldPersistTaps="handled">
            <Text style={styles.modalTitle}>Nova quota</Text>

            <Text style={styles.fieldLabel}>Qui paga</Text>
            <View style={styles.opcions}>
              <Tap style={[styles.opcio, !triats && styles.opcioOn]} onPress={() => setTriats(null)} accessibilityRole="radio" accessibilityState={{ checked: !triats }}><Text style={[styles.opcioText, !triats && styles.opcioTextOn]}>Tota la colla</Text></Tap>
              <Tap style={[styles.opcio, !!triats && styles.opcioOn]} onPress={() => setTriats(t => t ?? [])} accessibilityRole="radio" accessibilityState={{ checked: !!triats }}><Text style={[styles.opcioText, !!triats && styles.opcioTextOn]}>Tria persones{triats?.length ? ` (${triats.length})` : ''}</Text></Tap>
            </View>
            {triats && (
              <View style={styles.membersList}>
                {membres.map(m => {
                  const si = triats.includes(m.user_id)
                  return (
                    <Tap key={m.user_id} style={[styles.memberRow, si && styles.memberRowSel]} onPress={() => commuta(m.user_id)} accessibilityRole="checkbox" accessibilityState={{ checked: si }}>
                      <Avatar name={`${m.profiles?.nom ?? ''} ${m.profiles?.cognoms ?? ''}`} uri={m.profiles?.avatar_url} size="sm" />
                      <Text style={[styles.memberName, si && { color: colors.primary[700], fontWeight: '700' }]}>{m.profiles?.nom} {m.profiles?.cognoms}</Text>
                      {si && <Icon name="check" size={16} color={colors.primary[600]} />}
                    </Tap>
                  )
                })}
              </View>
            )}

            <Text style={styles.fieldLabel}>Concepte</Text>
            <TextInput
              style={styles.input}
              value={nouConcepte}
              onChangeText={setNouConcepte}
              placeholder="Ex: Quota de soci"
              placeholderTextColor={colors.gray[400]}
            />

            <Text style={styles.fieldLabel}>Import (€) *</Text>
            <TextInput
              style={styles.input}
              value={nouImport}
              onChangeText={setNouImport}
              placeholder="0,00"
              placeholderTextColor={colors.gray[400]}
              keyboardType="decimal-pad"
            />

            <Text style={styles.fieldLabel}>Es repetix?</Text>
            <View style={styles.opcions}>
              {[null, ...PERIODES].map(p => (
                <Tap key={p ?? 'no'} style={[styles.opcio, periode === p && styles.opcioOn]} onPress={() => setPeriode(p)} accessibilityRole="radio" accessibilityState={{ checked: periode === p }}>
                  <Text style={[styles.opcioText, periode === p && styles.opcioTextOn]}>{p ? NOM_PERIODE[p] : 'Una vegada'}</Text>
                </Tap>
              ))}
            </View>

            {periode && <DatePicker label="Comença" value={inici} onChange={setInici} minimumDate={hui()} />}
            <DatePicker label={periode ? 'Venciment de la primera (opcional)' : 'Venciment (opcional)'} value={nouDataLimit} onChange={setNouDataLimit} onClear={() => setNouDataLimit(null)} placeholder="Sense venciment" />
            {periode && <Text style={styles.concepte}>Es crearà una quota nova {NOM_PERIODE[periode].toLowerCase()}{triats ? '' : ', també per a qui entre després'}.</Text>}

            <View style={styles.modalBtns}>
              <Button label="Cancel·lar" variant="secondary" size="md" onPress={() => setShowCreate(false)} style={{ flex: 1 }} />
              <Button label="Crear" size="md" loading={creating} onPress={handleCreate} style={{ flex: 1 }} />
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: colors.gray[50] },
  statsRow:     { flexDirection: 'row', backgroundColor: colors.white, paddingVertical: spacing[4], borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  statItem:     { flex: 1, alignItems: 'center', gap: 2 },
  statNum:      { ...typography.h2, color: colors.gray[900] },
  statLabel:    { ...typography.caption, color: colors.gray[500] },
  statDivider:  { width: 1, backgroundColor: colors.gray[200] },
  tabsRow:      { flexDirection: 'row', paddingHorizontal: spacing.screenH, paddingVertical: spacing[2], backgroundColor: colors.white, gap: spacing[2], borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  tabBtn:       { paddingHorizontal: spacing[4], paddingVertical: 7, borderRadius: radius.xs, backgroundColor: colors.gray[100] },
  tabBtnActive: { backgroundColor: colors.primary[50], borderWidth: 1.5, borderColor: colors.primary[600] },
  tabText:      { ...typography.bodySm, color: colors.gray[500], fontWeight: '600' },
  tabTextActive:{ color: colors.primary[600] },
  list:         { padding: spacing.screenH, gap: spacing[3] },
  card:         { backgroundColor: colors.white, borderRadius: radius.md, padding: spacing[4], flexDirection: 'row', alignItems: 'center', gap: spacing[3], ...surfaces.card },
  info:         { flex: 1, gap: 2 },
  nom:          { ...typography.body, color: colors.gray[900], fontWeight: '600' },
  concepte:     { ...typography.bodySm, color: colors.gray[500] },
  dataLimit:    { ...typography.caption, color: colors.gray[400] },
  right:        { alignItems: 'flex-end', gap: spacing[1] },
  import:       { ...typography.h3, color: colors.gray[900] },
  pagarBtn:     { backgroundColor: colors.primary[600], borderRadius: radius.sm, paddingHorizontal: spacing[2], paddingVertical: 4 },
  pagarText:    { ...typography.caption, color: colors.white, fontWeight: '600' },
  deleteBtn:    { fontSize: 14, color: colors.gray[400] },
  periodiques:  { backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.gray[200] },
  periodica:    { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 58, paddingLeft: spacing.screenH, paddingRight: spacing[2] },
  para:         { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  opcions:      { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  opcio:        { minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing[3], borderRadius: radius.sm, borderWidth: 1.5, borderColor: colors.gray[200] },
  opcioOn:      { borderColor: colors.primary[600], backgroundColor: colors.primary[50] },
  opcioText:    { ...typography.label, color: colors.gray[700] },
  opcioTextOn:  { color: colors.primary[700] },
  // Modal
  overlay:      { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  modal:        { backgroundColor: colors.white, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing[5], maxHeight: '90%', flexGrow: 0 },
  modalTitle:   { ...typography.h2, color: colors.gray[900], textAlign: 'center' },
  fieldLabel:   { ...typography.label, color: colors.gray[600] },
  membersList:  { overflow: 'hidden', borderWidth: 1, borderColor: colors.gray[200], borderRadius: radius.sm },
  memberRow:    { flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: spacing[3], borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  memberRowSel: { backgroundColor: colors.primary[50] },
  memberName:   { ...typography.body, color: colors.gray[800], flex: 1 },
  input:        { borderWidth: 1, borderColor: colors.gray[200], borderRadius: radius.sm, paddingHorizontal: spacing[3], paddingVertical: spacing[3], ...typography.body, color: colors.gray[900] },
  modalBtns:    { flexDirection: 'row', gap: spacing[2] },
})
