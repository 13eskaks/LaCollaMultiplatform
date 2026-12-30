import { View, ScrollView, StyleSheet, ActivityIndicator, Alert } from 'react-native'
import { useAlEntrar } from '@/lib/dades'
import { Modal } from '@/components/ui/Modal'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState, useMemo } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getUsuari, supabase } from '@/lib/supabase'
import { colors, typography, spacing, radius, surfaces } from '@/theme'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { Avatar } from '@/components/ui/Avatar'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { TextTitol } from '@/components/ui/Emoji'
import { Text } from '@/components/ui/Text'
import { Tap } from '@/components/ui/Tap'
import { Icon, type IconName } from '@/components/ui/Icon'
import { useTranslation } from 'react-i18next'
import { balanços, marcaPagat, pagaments, type Liquidacio, type Pagament } from '@/lib/deutes'
import { Fab } from '@/components/ui/Fab'

// ── Types ─────────────────────────────────────────────────────────────────────

type Membre = {
  user_id: string
  nom: string
  cognoms: string | null
  avatar_url: string | null
}

type Despesa = {
  id: string
  titol: string
  import: number
  categoria: string
  data: string
  nota: string | null
  pagador_id: string
  created_by: string | null
  xat_id: string | null
  pagador: { nom: string; cognoms: string | null; avatar_url: string | null }
  parts: { user_id: string; pes: number }[]
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const CATEGORIES: Record<string, IconName> = {
  general:      'coins',
  menjar:       'fork-knife',
  transport:    'car-profile',
  activitat:    'mask-happy',
  allotjament:  'house',
  altres:       'package',
  regal:        'gift',
}

function nomCurt(m: { nom: string; cognoms: string | null }) {
  return [m.nom, m.cognoms?.split(' ')[0]].filter(Boolean).join(' ')
}

function fmt(n: number) {
  return n.toFixed(2).replace('.', ',') + ' €'
}

// ── Component ─────────────────────────────────────────────────────────────────

const clauDe = (p: Pagament) => `${p.from}-${p.to}-${p.regal?.id ?? ''}`

const TABS = ['Despeses', 'Balanç'] as const
type Tab = typeof TABS[number]

export default function TricountScreen() {
  const { id: collaId } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { t } = useTranslation()

  const [tab, setTab] = useState<Tab>('Despeses')
  const [membres, setMembres] = useState<Membre[]>([])
  const [despeses, setDespeses] = useState<Despesa[]>([])
  const [liquidacions, setLiquidacions] = useState<Liquidacio[]>([])
  const [loading, setLoading] = useState(true)
  const [myId, setMyId] = useState<string | null>(null)
  const [settlingId, setSettlingId] = useState<string | null>(null)  // settlement being confirmed
  const [confirmModal, setConfirmModal] = useState<Pagament | null>(null)

  useAlEntrar(() => { loadAll() }, [collaId])

  async function loadAll() {
    const { data: { user } } = await getUsuari()
    setMyId(user?.id ?? null)

    const [membresRes, despesesRes, liquidacionsRes] = await Promise.all([
      supabase.from('colla_membres')
        .select('user_id, profiles(nom, cognoms, avatar_url)')
        .eq('colla_id', collaId)
        .eq('estat', 'actiu'),
      supabase.from('despeses_compartides')
        .select('id, titol, import, categoria, data, nota, pagador_id, created_by, xat_id, pagador:profiles!pagador_id(nom, cognoms, avatar_url), parts:despesa_parts(user_id, pes)')
        .eq('colla_id', collaId)
        .order('data', { ascending: false }),
      supabase.from('liquidacions_tricount')
        .select('*')
        .eq('colla_id', collaId)
        .order('data', { ascending: false }),
    ])

    const mList: Membre[] = (membresRes.data ?? []).map((m: any) => ({
      user_id: m.user_id,
      nom: m.profiles?.nom ?? 'Membre',
      cognoms: m.profiles?.cognoms ?? null,
      avatar_url: m.profiles?.avatar_url ?? null,
    }))

    setMembres(mList)
    setDespeses((despesesRes.data ?? []) as unknown as Despesa[])
    setLiquidacions(liquidacionsRes.data ?? [])
    setLoading(false)
  }

  const memberMap = useMemo(() => {
    const map: Record<string, Membre> = {}
    for (const m of membres) map[m.user_id] = m
    return map
  }, [membres])

  const balances = useMemo(
    () => balanços(despeses, liquidacions),
    [despeses, liquidacions],
  )

  const settlements = useMemo(() => pagaments(despeses, liquidacions), [despeses, liquidacions])

  const totalDespeses = useMemo(
    () => despeses.reduce((s, d) => s + d.import, 0),
    [despeses],
  )

  const myBalance = myId ? (balances[myId] ?? 0) : 0

  async function handleDeleteDespesa(despesa: Despesa) {
    Alert.alert(
      'Eliminar despesa',
      `Eliminar "${despesa.titol}" (${fmt(despesa.import)})?`,
      [
        { text: 'Cancel·lar', style: 'cancel' },
        {
          text: 'Eliminar', style: 'destructive', onPress: async () => {
            await supabase.from('despeses_compartides').delete().eq('id', despesa.id)
            setDespeses(prev => prev.filter(d => d.id !== despesa.id))
          },
        },
      ],
    )
  }

  async function handleSettle(s: Pagament) {
    setConfirmModal(s)
  }

  async function confirmSettle() {
    if (!confirmModal || !myId) return
    setSettlingId(clauDe(confirmModal))
    const { error } = await marcaPagat(collaId, confirmModal)
    setSettlingId(null)
    setConfirmModal(null)
    if (error) Alert.alert('Error', error.message)
    else loadAll()
  }

  // ── Render helpers ────────────────────────────────────────────────────────

  function renderDespesa(d: Despesa) {
    const icon = CATEGORIES[d.categoria] ?? 'coins'
    const nParts = d.parts.length
    const canModify = d.created_by === myId && !d.xat_id

    return (
      <Tap key={d.id} style={styles.card} disabled={!d.xat_id} onPress={() => router.push(`/xat/regal/${d.xat_id}` as any)}>
        <View style={styles.cardLeft}>
          <Icon name={icon} size={26} color={colors.primary[600]} />
        </View>
        <View style={styles.cardBody}>
          <TextTitol style={styles.cardTitle}>{d.titol}</TextTitol>
          <Text style={styles.cardMeta}>
            {nomCurt(d.pagador)} · {new Date(d.data + 'T00:00:00').toLocaleDateString('ca-ES', { day: 'numeric', month: 'short' })}
            {nParts > 1 ? ` · ${nParts} persones` : ''}
          </Text>
          {d.xat_id ? <Text style={styles.cardNota}>{t('regal.tricount')}</Text> : null}
          {d.nota ? <Text style={styles.cardNota} numberOfLines={1}>{d.nota}</Text> : null}
        </View>
        <View style={styles.cardRight}>
          <Text style={styles.cardImport}>{fmt(d.import)}</Text>
          {nParts > 0 && (
            <Text style={styles.cardShare}>
              {fmt(d.import / d.parts.reduce((s, p) => s + p.pes, 0))} /p
            </Text>
          )}
        </View>
        {canModify && (
          <Tap
            onPress={() => router.push({ pathname: '/colla/[id]/tricount/nova', params: { id: collaId, eid: d.id } } as any)}
            hitSlop={8}
            style={{ paddingLeft: spacing[2] }}
          >
            <Icon name="pencil-simple" size={15} color={colors.gray[400]} />
          </Tap>
        )}
        {canModify && (
          <Tap onPress={() => handleDeleteDespesa(d)} hitSlop={8} style={{ paddingLeft: spacing[1] }}>
            <Icon name="trash" size={15} color={colors.gray[300]} />
          </Tap>
        )}
        {d.xat_id && <Icon name="caret-right" size={16} color={colors.gray[400]} />}
      </Tap>
    )
  }

  function renderBalance() {
    const sorted = [...membres].sort((a, b) => {
      const ba = balances[a.user_id] ?? 0
      const bb = balances[b.user_id] ?? 0
      return bb - ba
    })

    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.listContent}>
        {/* My balance summary */}
        {myId && (
          <View style={[
            styles.myBalanceBox,
            { borderColor: myBalance > 0.005 ? colors.success[400] : myBalance < -0.005 ? colors.danger[400] : colors.gray[200] },
          ]}>
            <Text style={styles.myBalanceLabel}>El teu balanç</Text>
            <Text style={[
              styles.myBalanceNum,
              { color: myBalance > 0.005 ? colors.success[600] : myBalance < -0.005 ? colors.danger[600] : colors.gray[500] },
            ]}>
              {myBalance > 0.005 ? `+${fmt(myBalance)}` : myBalance < -0.005 ? `-${fmt(-myBalance)}` : 'En paus'}
            </Text>
            {myBalance > 0.005 && <Text style={styles.myBalanceSub}>te deuen diners</Text>}
            {myBalance < -0.005 && <Text style={styles.myBalanceSub}>deus diners</Text>}
          </View>
        )}

        {/* Member balances */}
        <Text style={styles.sectionLabel}>BALANÇOS INDIVIDUALS</Text>
        {sorted.map(m => {
          const bal = balances[m.user_id] ?? 0
          const isMe = m.user_id === myId
          return (
            <View key={m.user_id} style={styles.balRow}>
              <Avatar name={`${m.nom} ${m.cognoms}`} uri={m.avatar_url} size="sm" />
              <Text style={[styles.balName, isMe && { fontWeight: '700' }]}>
                {nomCurt(m)}{isMe ? ' (tu)' : ''}
              </Text>
              <Text style={[
                styles.balAmount,
                bal > 0.005 ? { color: colors.success[600] } : bal < -0.005 ? { color: colors.danger[600] } : { color: colors.gray[400] },
              ]}>
                {bal > 0.005 ? `+${fmt(bal)}` : bal < -0.005 ? `-${fmt(-bal)}` : '—'}
              </Text>
            </View>
          )
        })}

        {/* Settlements */}
        {settlements.length > 0 && (
          <>
            <Text style={[styles.sectionLabel, { marginTop: spacing[4] }]}>PAGAMENTS SUGGERITS</Text>
            <Text style={styles.sectionSub}>
              {settlements.length} transacció{settlements.length !== 1 ? 'ns' : ''} per liquidar tot
            </Text>
            {settlements.map((s, i) => {
              const from = memberMap[s.from]
              const to   = memberMap[s.to]
              if (!from || !to) return null
              const key = clauDe(s)
              const isMyPayment = s.from === myId || s.to === myId

              return (
                <View key={i} style={styles.settlementCard}>
                  <View style={styles.settlementRow}>
                    <Avatar name={`${from.nom} ${from.cognoms}`} uri={from.avatar_url} size="sm" />
                    <View style={styles.settlementArrow}>
                      <Icon name="arrow-right" size={20} color={colors.gray[400]} />
                      <Text style={styles.settlementAmount}>{fmt(s.amount)}</Text>
                    </View>
                    <Avatar name={`${to.nom} ${to.cognoms}`} uri={to.avatar_url} size="sm" />
                  </View>
                  <Text style={styles.settlementDesc}>
                    <Text style={{ fontWeight: '700' }}>{nomCurt(from)}</Text>
                    {' ha de pagar '}
                    <Text style={{ fontWeight: '700' }}>{nomCurt(to)}</Text>
                    {s.regal ? `\n🤫 ${s.regal.titol}` : ''}
                  </Text>
                  {isMyPayment && (
                    <Button
                      label={settlingId === key ? '' : s.from === myId ? 'Marcar com a pagat' : "Ja m'ho ha pagat"}
                      loading={settlingId === key}
                      size="sm"
                      onPress={() => handleSettle(s)}
                      style={{ marginTop: spacing[2] }}
                    />
                  )}
                </View>
              )
            })}
          </>
        )}

        {settlements.length === 0 && membres.length > 0 && (
          <View style={styles.settledBox}>
            <Icon name="check-circle" size={32} color={colors.gray[600]} />
            <Text style={styles.settledText}>Tot liquidat!</Text>
            <Text style={styles.settledSub}>Ningú deu res a ningú</Text>
          </View>
        )}

        <View style={{ height: spacing[10] }} />
      </ScrollView>
    )
  }

  // ── Main render ───────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="Tricount" />

      {/* Summary bar */}
      <View style={styles.summaryBar}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryNum}>{fmt(totalDespeses)}</Text>
          <Text style={styles.summaryLabel}>Total despeses</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryNum}>{despeses.length}</Text>
          <Text style={styles.summaryLabel}>Transaccions</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={[
            styles.summaryNum,
            myBalance > 0.005 ? { color: colors.success[600] }
              : myBalance < -0.005 ? { color: colors.danger[600] }
              : { color: colors.gray[400] },
          ]}>
            {myBalance > 0.005 ? `+${fmt(myBalance)}` : myBalance < -0.005 ? `-${fmt(-myBalance)}` : '—'}
          </Text>
          <Text style={styles.summaryLabel}>El teu saldo</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {TABS.map(t => (
          <Tap
            key={t}
            style={[styles.tab, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>{t}</Text>
            {t === 'Balanç' && settlements.length > 0 && (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>{settlements.length}</Text>
              </View>
            )}
          </Tap>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator color={colors.primary[600]} style={{ marginTop: spacing[8] }} />
      ) : tab === 'Despeses' ? (
        despeses.length === 0 ? (
          <EmptyState icon="coins" title="Cap despesa registrada" subtitle="Afegeix la primera despesa compartida" />
        ) : (
          <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            {despeses.map(renderDespesa)}
            <View style={{ height: spacing[10] }} />
          </ScrollView>
        )
      ) : (
        renderBalance()
      )}

      {/* FAB */}
      <Fab label="Afegir" onPress={() => router.push(`/colla/${collaId}/tricount/nova` as any)} />

      {/* Confirm settlement modal */}
      <Modal visible={!!confirmModal} transparent animationType="fade" onRequestClose={() => setConfirmModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Confirmar pagament</Text>
            {confirmModal && (
              <>
                <Text style={styles.modalBody}>
                  {confirmModal.from === myId ? 'Confirmes que has pagat' : 'Confirmes que has rebut'}{' '}
                  <Text style={{ fontWeight: '700', color: colors.primary[600] }}>
                    {fmt(confirmModal.amount)}
                  </Text>
                  {confirmModal.from === myId ? ' a ' : ' de '}
                  <Text style={{ fontWeight: '700' }}>
                    {memberMap[confirmModal.from === myId ? confirmModal.to : confirmModal.from] ? nomCurt(memberMap[confirmModal.from === myId ? confirmModal.to : confirmModal.from]) : '—'}
                  </Text>
                  ?
                </Text>
                <Text style={styles.modalSub}>
                  Això quedarà registrat i actualitzarà els balanços de tothom.
                </Text>
              </>
            )}
            <View style={{ flexDirection: 'row', gap: spacing[2], marginTop: spacing[2] }}>
              <Button label="Cancel·lar" variant="secondary" size="md" style={{ flex: 1 }} onPress={() => setConfirmModal(null)} />
              <Button label="Confirmar" size="md" style={{ flex: 1 }} onPress={confirmSettle} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.gray[50] },

  summaryBar:     { flexDirection: 'row', backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.gray[100], paddingVertical: spacing[3] },
  summaryItem:    { flex: 1, alignItems: 'center', gap: 2 },
  summaryNum:     { ...typography.h3, color: colors.gray[900], fontWeight: '700' },
  summaryLabel:   { ...typography.caption, color: colors.gray[500] },
  summaryDivider: { width: 1, backgroundColor: colors.gray[100] },

  tabs:           { flexDirection: 'row', backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  tab:            { flex: 1, paddingVertical: spacing[3], alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: spacing[1] },
  tabActive:      { borderBottomWidth: 2, borderBottomColor: colors.primary[600] },
  tabText:        { ...typography.body, color: colors.gray[500], fontWeight: '600' },
  tabTextActive:  { color: colors.primary[600] },
  tabBadge:       { backgroundColor: colors.danger[500], borderRadius: 8, minWidth: 16, height: 16, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3 },
  tabBadgeText:   { color: colors.white, fontSize: 10, fontWeight: '800' },

  listContent:    { padding: spacing.screenH, gap: spacing[3] },

  // Despesa card
  card:       { backgroundColor: colors.white, borderRadius: radius.md, padding: spacing[3], flexDirection: 'row', alignItems: 'center', gap: spacing[3], ...surfaces.card },
  cardLeft:   { width: 40, height: 40, borderRadius: radius.sm, backgroundColor: colors.gray[50], justifyContent: 'center', alignItems: 'center' },
  cardIcon:   { fontSize: 22 },
  cardBody:   { flex: 1, gap: 2 },
  cardTitle:  { ...typography.body, color: colors.gray[900], fontWeight: '600' },
  cardMeta:   { ...typography.caption, color: colors.gray[500] },
  cardNota:   { ...typography.caption, color: colors.gray[400], fontStyle: 'italic' },
  cardRight:  { alignItems: 'flex-end', gap: 2 },
  cardImport: { ...typography.h3, color: colors.gray[900], fontWeight: '700' },
  cardShare:  { ...typography.caption, color: colors.gray[400] },

  // Balance tab
  myBalanceBox:   { borderWidth: 2, borderRadius: radius.lg, padding: spacing[4], alignItems: 'center', gap: spacing[1], backgroundColor: colors.white, marginBottom: spacing[3] },
  myBalanceLabel: { ...typography.label, color: colors.gray[500] },
  myBalanceNum:   { fontSize: 32, fontWeight: '800' },
  myBalanceSub:   { ...typography.caption, color: colors.gray[400] },

  sectionLabel:   { ...typography.label, color: colors.gray[400], fontSize: 11, letterSpacing: 0.5, marginBottom: spacing[2] },
  sectionSub:     { ...typography.caption, color: colors.gray[400], marginBottom: spacing[2], marginTop: -spacing[1] },

  balRow:     { flexDirection: 'row', alignItems: 'center', gap: spacing[3], backgroundColor: colors.white, borderRadius: radius.md, padding: spacing[3], ...surfaces.card },
  balName:    { ...typography.body, color: colors.gray[800], flex: 1 },
  balAmount:  { ...typography.h3, fontWeight: '700' },

  settlementCard: { backgroundColor: colors.white, borderRadius: radius.md, padding: spacing[4], gap: spacing[2], ...surfaces.card, borderLeftWidth: 3, borderLeftColor: colors.primary[400] },
  settlementRow:  { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  settlementArrow:{ flex: 1, alignItems: 'center', gap: 2 },
  settlementArrowText: { fontSize: 20, color: colors.gray[400] },
  settlementAmount:    { ...typography.h3, color: colors.gray[900], fontWeight: '700' },
  settlementDesc: { ...typography.body, color: colors.gray[600], textAlign: 'center' },

  settledBox:  { alignItems: 'center', gap: spacing[2], paddingVertical: spacing[8] },
  settledText: { ...typography.h2, color: colors.success[600] },
  settledSub:  { ...typography.body, color: colors.gray[400] },


  modalOverlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', paddingHorizontal: spacing.screenH },
  modal:        { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing[5], gap: spacing[3] },
  modalTitle:   { ...typography.h2, color: colors.gray[900], textAlign: 'center' },
  modalBody:    { ...typography.bodyLg, color: colors.gray[700], textAlign: 'center', lineHeight: 24 },
  modalSub:     { ...typography.caption, color: colors.gray[400], textAlign: 'center' },
})
