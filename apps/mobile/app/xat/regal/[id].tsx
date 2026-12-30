import { useState } from 'react'
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { confirma } from '@/lib/confirma'
import { useAlEntrar } from '@/lib/dades'
import { euros, llegeixEuros, marcaPagat, pagaments, type Despesa, type Liquidacio } from '@/lib/deutes'
import { triaFoto } from '@/lib/fotos'
import { supabase } from '@/lib/supabase'
import { avançaImatge, pujaAvançada } from '@/lib/upload'
import { useAuthStore } from '@/stores/auth'
import { useDataCache } from '@/stores/dataCache'
import { colors, radius, spacing, surfaces, typography } from '@/theme'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Emoji, TextTitol } from '@/components/ui/Emoji'
import { EmptyState } from '@/components/ui/EmptyState'
import { Full } from '@/components/ui/Full'
import { Icon } from '@/components/ui/Icon'
import { Image } from '@/components/ui/Image'
import { Input } from '@/components/ui/Input'
import { ListItem } from '@/components/ui/ListItem'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { Segments } from '@/components/ui/Segments'
import { Tap } from '@/components/ui/Tap'
import { CampTitol } from '@/components/ui/CampTitol'
import { Text } from '@/components/ui/Text'

interface Regal { id: string; user_id: string | null; titol: string; url: string | null; imatge_url: string | null; preu: number | null; triat: boolean; regal_vots: { user_id: string }[] }
interface Persona { id: string; nom: string; avatar_url: string | null }
interface Dades { colla: string; nom: string; gent: Persona[]; regals: Regal[]; despesa: (Despesa & { created_by: string | null }) | null; pagats: (Liquidacio & { id: string })[] }
interface Idea { id?: string; titol: string; url: string; preu: string; foto?: { uri?: string; url?: string } | null }

const domini = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '').split(/[/?#]/)[0]

async function carregaRegal(id: string): Promise<Dades | null> {
  const { data: x } = await supabase.from('xats').select('colla_id, aniversari_de').eq('id', id).maybeSingle()
  if (!x?.aniversari_de) return null
  const [membres, regals, despesa] = await Promise.all([
    supabase.from('colla_membres').select('user_id, profiles(nom, cognoms, sobrenom, avatar_url)').eq('colla_id', x.colla_id).eq('estat', 'actiu'),
    supabase.from('regals').select('id, user_id, titol, url, imatge_url, preu, triat, regal_vots(user_id)').eq('xat_id', id).order('created_at'),
    supabase.from('despeses_compartides').select('id, import, pagador_id, data, xat_id, created_by, parts:despesa_parts(user_id, pes)').eq('xat_id', id).maybeSingle(),
  ])
  if (membres.error || regals.error || despesa.error) return null
  const pagats = despesa.data ? (await supabase.from('liquidacions_tricount').select('id, pagador_id, receptor_id, import, despesa_id').eq('despesa_id', despesa.data.id)).data : []
  const tots: Persona[] = (membres.data as any[]).map(m => ({ id: m.user_id, nom: m.profiles?.sobrenom || m.profiles?.nom || '?', avatar_url: m.profiles?.avatar_url ?? null })).sort((a, b) => a.nom.localeCompare(b.nom))
  return {
    colla: x.colla_id, nom: tots.find(p => p.id === x.aniversari_de)?.nom ?? '', gent: tots.filter(p => p.id !== x.aniversari_de),
    regals: (regals.data as Regal[]).sort((a, b) => Number(b.triat) - Number(a.triat) || b.regal_vots.length - a.regal_vots.length),
    despesa: despesa.data as any, pagats: (pagats ?? []) as any,
  }
}

/** Regal d'aniversari: idees, vots i qui posa diners. Qui fa anys no hi pot entrar; els deutes van al Tricount. */
export default function RegalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { t } = useTranslation()
  const jo = useAuthStore(s => s.session?.user.id)
  const clau = `regal_${id}`
  const d = useDataCache(s => s._d[clau]?.v) as Dades | undefined
  const [tancat, setTancat] = useState(false)
  const [oberta, setOberta] = useState<string | null>(null)
  const [idea, setIdea] = useState<Idea | null>(null)
  const [bote, setBote] = useState(false)
  const [fent, setFent] = useState<string | null>(null)

  const carrega = async () => {
    const nou = await carregaRegal(id)
    if (nou) useDataCache.getState().put(clau, nou)
    setTancat(!nou)
  }
  useAlEntrar(carrega, [id])

  async function fes(què: string, acció: () => PromiseLike<{ error: { message: string } | null }>) {
    if (fent) return false
    setFent(què)
    const { error } = await acció()
    if (error) Alert.alert(t('common.error'), error.message)
    await carrega()
    setFent(null)
    return !error
  }

  if (!d) return (
    <SafeAreaView style={styles.pantalla} edges={['top']}>
      <ScreenHeader title={t('regal')} />
      {tancat ? <EmptyState icon="lock-simple" title={t('xat.tancat')} subtitle={t('xat.tancat.sub')} /> : <ActivityIndicator color={colors.primary[600]} style={{ margin: spacing[8] }} />}
    </SafeAreaView>
  )

  const { despesa, pagats, regals } = d
  const qui = (uid: string) => d.gent.find(g => g.id === uid)
  const triats = regals.filter(r => r.triat)
  const suma = triats.reduce((s, r) => s + (r.preu ?? 0), 0)
  const obert = regals.find(r => r.id === oberta)
  const falten = despesa ? pagaments([despesa], pagats) : []
  const meu = falten.find(p => p.from === jo)
  const posen = despesa?.parts.filter(p => p.user_id !== despesa.pagador_id) ?? []
  const perCap = despesa ? despesa.import / despesa.parts.length : 0
  const recaptat = despesa ? despesa.import - falten.reduce((s, p) => s + p.amount, 0) : 0
  const cobre = despesa?.pagador_id === jo
  const potCanviar = cobre || despesa?.created_by === jo

  const vota = (r: Regal) => fes(r.id, () => r.regal_vots.some(v => v.user_id === jo)
    ? supabase.from('regal_vots').delete().eq('regal_id', r.id).eq('user_id', jo!)
    : supabase.from('regal_vots').insert({ regal_id: r.id, user_id: jo! }))
  const desfes = async (uid: string) => {
    const seus = pagats.filter(p => p.pagador_id === uid).map(p => p.id)
    if (await confirma(t('regal.desfer', { nom: qui(uid)?.nom ?? '' }), t('regal.desfer.sub'), t('regal.desfer.si'), t('common.cancel'))) fes(uid, () => supabase.from('liquidacions_tricount').delete().in('id', seus))
  }
  const esborraBote = async () => {
    if (!(await confirma(t('regal.bote.lleva'), t(pagats.length ? 'regal.bote.lleva.pagats' : 'regal.bote.lleva.sub'), t('common.delete'), t('common.cancel')))) return
    if (await fes('bote', () => supabase.from('despeses_compartides').delete().eq('id', despesa!.id))) setBote(false)
  }

  return (
    <SafeAreaView style={styles.pantalla} edges={['top']}>
      <ScreenHeader title={t('regal.de', { nom: d.nom })} subtitle={t('regal.secret', { nom: d.nom })} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.cos}>
        {despesa ? (
          <View style={styles.targeta}>
            <View style={styles.fila}>
              <View style={{ flex: 1 }}>
                <Text style={styles.gran}>{euros(perCap)}</Text>
                <Text style={styles.sub}>{t('regal.cadau', { total: euros(despesa.import), nom: qui(despesa.pagador_id)?.nom ?? '' })}</Text>
              </View>
              {potCanviar && <Button size="sm" variant="secondary" label={t('common.edit')} onPress={() => setBote(true)} />}
            </View>
            <View style={styles.barra}><View style={[styles.barraPlena, { width: `${Math.min(100, (recaptat / despesa.import) * 100)}%` }]} /></View>
            {meu && <Button size="lg" icon="check" label={t('regal.pagat', { import: euros(meu.amount), nom: qui(meu.to)?.nom ?? '' })} loading={fent === jo} onPress={() => fes(jo!, () => marcaPagat(d.colla, meu))} />}
            <View>
              {[...posen].sort((a, b) => (qui(a.user_id)?.nom ?? '').localeCompare(qui(b.user_id)?.nom ?? '')).map(p => {
                const g = qui(p.user_id), deute = falten.find(f => f.from === p.user_id), fet = !deute
                const puc = (cobre || p.user_id === jo) && (deute || pagats.some(x => x.pagador_id === p.user_id))
                return (
                  <Tap key={p.user_id} style={styles.persona} disabled={!puc} accessibilityRole="checkbox" accessibilityState={{ checked: fet }} accessibilityLabel={g?.nom}
                    onPress={() => (deute ? fes(p.user_id, () => marcaPagat(d.colla, deute)) : desfes(p.user_id))}>
                    <Avatar name={g?.nom ?? '?'} uri={g?.avatar_url} size="md" />
                    <Text style={styles.nom}>{g?.nom ?? '?'}{p.user_id === jo ? ` (${t('xat.jo')})` : ''}</Text>
                    <Text style={[styles.sub, fet && { color: colors.success[600], fontWeight: '600' }]}>{fet ? t('regal.jaPagat') : euros(deute.amount)}</Text>
                    {fent === p.user_id ? <ActivityIndicator color={colors.primary[600]} /> : (fet || puc) && <View style={[styles.marca, fet && styles.marcaFeta]}>{fet && <Icon name="check" size={15} color={colors.white} />}</View>}
                  </Tap>
                )
              })}
            </View>
            {cobre && falten.length > 0 && <Text style={styles.sub}>{t('regal.marca')}</Text>}
          </View>
        ) : triats.length > 0 && (
          <View style={styles.targeta}>
            <View style={styles.fila}>
              <Emoji e="🎁" size={52} />
              <View style={{ flex: 1 }}>
                <Text style={styles.titolTargeta}>{suma ? t('regal.estimat', { import: euros(suma / d.gent.length) }) : t('regal.triat')}</Text>
                <Text style={styles.sub}>{suma ? `${t('regal.entre', { count: d.gent.length })} ` : ''}{t('regal.reparteix.sub')}</Text>
              </View>
            </View>
            <Button size="lg" label={t('regal.reparteix')} onPress={() => setBote(true)} />
          </View>
        )}

        {regals.length === 0 ? (
          <View style={styles.buit}>
            <Emoji e="🎁" size={104} />
            <Text style={styles.buitTitol}>{t('regal.buit', { nom: d.nom })}</Text>
            <Text style={[styles.sub, { textAlign: 'center' }]}>{t('regal.buit.sub')}</Text>
          </View>
        ) : (
          <View style={{ gap: spacing[3] }}>
            <Text style={styles.seccio} accessibilityRole="header">{t('regal.idees')}</Text>
            {regals.map(r => {
              const votat = r.regal_vots.some(v => v.user_id === jo)
              return (
                <View key={r.id} style={[styles.idea, r.triat && styles.ideaTriada]}>
                  <Tap style={styles.ideaCos} onPress={() => setOberta(r.id)} accessibilityLabel={r.titol}>
                    <View style={styles.ideaFoto}>{r.imatge_url ? <Image source={{ uri: r.imatge_url }} style={StyleSheet.absoluteFill} /> : <Emoji e="🎁" size={40} />}</View>
                    <View style={{ flex: 1, gap: 3 }}>
                      <TextTitol style={styles.ideaTitol} numberOfLines={2}>{r.titol}</TextTitol>
                      <Text style={styles.sub} numberOfLines={1}>{[r.preu ? euros(r.preu) : null, r.url ? domini(r.url) : null].filter(Boolean).join(' · ') || t('regal.sensePreu')}</Text>
                      {r.triat && <View style={{ alignSelf: 'flex-start' }}><Badge size="sm" icon="check" variant="success" label={t('regal.elegit')} /></View>}
                    </View>
                  </Tap>
                  <Tap style={[styles.vot, votat && styles.votat]} onPress={() => vota(r)} accessibilityRole="checkbox" accessibilityState={{ checked: votat }} accessibilityLabel={t('regal.vota', { que: r.titol })}>
                    <Icon name="heart" size={21} color={votat ? colors.white : colors.primary[600]} />
                    <Text style={[styles.votN, votat && { color: colors.white }]}>{r.regal_vots.length}</Text>
                  </Tap>
                </View>
              )
            })}
          </View>
        )}
      </ScrollView>
      <View style={styles.peu}><Button size="lg" icon="plus" variant={regals.length ? 'secondary' : 'primary'} label={t('regal.proposa')} onPress={() => setIdea({ titol: '', url: '', preu: '' })} /></View>

      <Full visible={!!obert && !idea} onClose={() => setOberta(null)} title={obert?.titol ?? ''}>
        {obert && (
          <>
            {obert.imatge_url && <Image source={{ uri: obert.imatge_url }} style={styles.ideaGran} />}
            {obert.regal_vots.length > 0 && <Text style={styles.sub}>{t('regal.voten', { noms: obert.regal_vots.map(v => qui(v.user_id)?.nom).filter(Boolean).join(', ') })}</Text>}
            <Button size="lg" variant={obert.triat ? 'secondary' : 'primary'} icon={obert.triat ? undefined : 'check'} label={t(obert.triat ? 'regal.destria' : 'regal.tria')} loading={fent === obert.id}
              onPress={async () => { if (await fes(obert.id, () => supabase.from('regals').update({ triat: !obert.triat }).eq('id', obert.id))) setOberta(null) }} />
            <View style={{ marginHorizontal: -spacing[4] }}>
              {obert.url && <ListItem icon="arrow-square-out" title={t('regal.obri')} subtitle={domini(obert.url)} chevron={false} onPress={() => { Linking.openURL(obert.url!).catch(() => {}) }} />}
              <ListItem icon="pencil-simple" title={t('common.edit')} chevron={false} onPress={() => setIdea({ id: obert.id, titol: obert.titol, url: obert.url ?? '', preu: obert.preu ? euros(obert.preu).replace(' €', '') : '', foto: obert.imatge_url ? { url: obert.imatge_url } : null })} />
              {obert.user_id === jo && <ListItem icon="trash" danger title={t('common.delete')} chevron={false} onPress={async () => {
                if (await confirma(t('regal.esborra'), obert.titol, t('common.delete'), t('common.cancel'))) { setOberta(null); fes(obert.id, () => supabase.from('regals').delete().eq('id', obert.id)) }
              }} />}
            </View>
          </>
        )}
      </Full>
      {idea && <FormIdea xatId={id} inicial={idea} onClose={() => { setIdea(null); setOberta(null) }} onFet={carrega} />}
      {bote && <FormBote xatId={id} dades={d} suma={suma} onClose={() => setBote(false)} onFet={carrega} onEsborra={despesa?.created_by === jo ? esborraBote : undefined} />}
    </SafeAreaView>
  )
}

function FormIdea({ xatId, inicial, onClose, onFet }: { xatId: string; inicial: Idea; onClose: () => void; onFet: () => Promise<void> }) {
  const { t } = useTranslation()
  const [i, setI] = useState(inicial)
  const [guardant, setGuardant] = useState(false)
  const url = i.url.trim() && (/^https?:\/\//i.test(i.url.trim()) ? i.url.trim() : `https://${i.url.trim()}`)
  const preuMal = !!i.preu.trim() && !llegeixEuros(i.preu)
  async function posaFoto() {
    const f = await triaFoto({ aspecte: [4, 3] })
    if (!f) return
    avançaImatge('xat-imatges', `${xatId}/regal`, f.uri)
    setI(x => ({ ...x, foto: { uri: f.uri } }))
  }
  async function guarda() {
    setGuardant(true)
    try {
      const imatge_url = i.foto?.url ?? (i.foto?.uri ? await pujaAvançada('xat-imatges', `${xatId}/regal`, i.foto.uri) : null)
      const fila = { titol: i.titol.trim() || domini(url), url: url || null, preu: llegeixEuros(i.preu), imatge_url }
      const { error } = i.id ? await supabase.from('regals').update(fila).eq('id', i.id) : await supabase.from('regals').insert({ ...fila, xat_id: xatId })
      if (error) throw error
      await onFet(); onClose()
    } catch (e: any) { setGuardant(false); Alert.alert(t('common.error'), e.message) }
  }
  return (
    <Full visible onClose={onClose} title={t(i.id ? 'regal.edita' : 'regal.proposa')} peu={<Button size="lg" label={t('common.save')} loading={guardant} disabled={(!i.titol.trim() && !url) || preuMal} onPress={guarda} />}>
      <CampTitol label={t('regal.que')} value={i.titol} onChangeText={titol => setI(x => ({ ...x, titol }))} maxLength={140} autoFocus placeholder={t('regal.que.ph')} />
      <Input label={t('regal.enllac')} value={i.url} onChangeText={v => setI(x => ({ ...x, url: v }))} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={990} placeholder="https://…" />
      <View style={[styles.fila, { alignItems: 'flex-end' }]}>
        <View style={{ flex: 1 }}><Input label={t('regal.preu')} value={i.preu} onChangeText={preu => setI(x => ({ ...x, preu }))} keyboardType="decimal-pad" placeholder="0,00 €" /></View>
        <Tap style={styles.posaFoto} onPress={posaFoto} accessibilityLabel={t('regal.foto')}>
          {i.foto ? <Image source={{ uri: i.foto.uri ?? i.foto.url }} style={StyleSheet.absoluteFill} /> : <Icon name="camera" size={24} color={colors.primary[600]} />}
        </Tap>
      </View>
      {preuMal && <Text style={[styles.sub, { color: colors.danger[600] }]}>{t('regal.preu.mal')}</Text>}
    </Full>
  )
}

function FormBote({ xatId, dades, suma, onClose, onFet, onEsborra }: { xatId: string; dades: Dades; suma: number; onClose: () => void; onFet: () => Promise<void>; onEsborra?: () => void }) {
  const { t } = useTranslation()
  const jo = useAuthStore(s => s.session?.user.id)
  const { despesa, gent } = dades
  const [mode, setMode] = useState<'total' | 'cadau'>('total')
  const [valor, setValor] = useState(despesa || suma ? euros(despesa?.import ?? suma).replace(' €', '') : '')
  const [pagador, setPagador] = useState(despesa?.pagador_id ?? jo!)
  const [posen, setPosen] = useState<string[]>(() => despesa ? despesa.parts.map(p => p.user_id) : gent.map(g => g.id))
  const [guardant, setGuardant] = useState(false)
  const n = llegeixEuros(valor), quants = posen.length
  const total = n && (mode === 'total' ? n : n * quants), perCap = n && (mode === 'total' ? n / quants : n)
  const val = !!total && posen.some(p => p !== pagador)

  async function guarda() {
    setGuardant(true)
    const { error } = await supabase.rpc('reparteix_regal', { p_xat: xatId, p_pagador: pagador, p_import: total, p_gent: posen })
    if (error) { setGuardant(false); Alert.alert(t('common.error'), error.message); return }
    await onFet(); onClose()
  }
  return (
    <Full visible onClose={onClose} title={t('regal.reparteix')}
      peu={<Button size="lg" loading={guardant} disabled={!val} label={val ? t('regal.reparteix.fet', { import: euros(perCap!), count: quants }) : t('regal.reparteix')} onPress={guarda} />}>
      <View style={{ gap: spacing[4] }}>
        <Segments<'total' | 'cadau'> valor={mode} onChange={setMode} style={{ marginHorizontal: -spacing[6], paddingHorizontal: spacing[6] }} opcions={[{ key: 'total', label: t('regal.mode.total') }, { key: 'cadau', label: t('regal.mode.cadau') }]} />
        <Input value={valor} onChangeText={setValor} keyboardType="decimal-pad" placeholder="0,00 €" accessibilityLabel={t(mode === 'total' ? 'regal.mode.total' : 'regal.mode.cadau')} />
        {mode === 'cadau' && !!total && <Text style={styles.sub}>{t('regal.total', { import: euros(total) })}</Text>}
      </View>
      <View style={{ gap: spacing[3] }}>
        <Text style={styles.etiqueta}>{t('regal.quiPaga')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing[6] }} contentContainerStyle={{ gap: spacing[2], paddingHorizontal: spacing[6] }}>
          {[...gent].sort((a, b) => Number(b.id === jo) - Number(a.id === jo)).map(g => (
            <Tap key={g.id} style={[styles.xip, g.id === pagador && styles.xipTriat]} onPress={() => setPagador(g.id)} accessibilityRole="radio" accessibilityState={{ checked: g.id === pagador }} accessibilityLabel={g.nom}>
              <Avatar name={g.nom} uri={g.avatar_url} size="sm" /><Text style={[styles.nom, { flex: 0 }]}>{g.id === jo ? t('regal.jo') : g.nom}</Text>
            </Tap>
          ))}
        </ScrollView>
      </View>
      <View>
        <Text style={styles.etiqueta}>{t('regal.quiPosa')}</Text>
        {gent.map(g => {
          const si = posen.includes(g.id)
          return (
            <Tap key={g.id} style={styles.persona} accessibilityRole="checkbox" accessibilityState={{ checked: si }} accessibilityLabel={t('regal.posa', { nom: g.nom })} onPress={() => setPosen(p => (si ? p.filter(x => x !== g.id) : [...p, g.id]))}>
              <Avatar name={g.nom} uri={g.avatar_url} style={si ? undefined : { opacity: 0.4 }} />
              <Text style={[styles.nom, !si && { color: colors.gray[400] }]}>{g.nom}</Text>
              {si && !!perCap && <Text style={styles.sub}>{euros(perCap)}</Text>}
              <View style={[styles.marca, si && styles.marcaTriada]}>{si && <Icon name="check" size={15} color={colors.white} />}</View>
            </Tap>
          )
        })}
      </View>
      {onEsborra && <Button variant="ghost" icon="trash" label={t('regal.bote.lleva')} onPress={onEsborra} />}
    </Full>
  )
}

const styles = StyleSheet.create({
  pantalla:   { flex: 1, backgroundColor: colors.gray[50] },
  cos:        { padding: spacing.screenH, gap: spacing[8], paddingBottom: spacing[10] },
  targeta:    { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing[5], gap: spacing[4], ...surfaces.card },
  fila:       { flexDirection: 'row', alignItems: 'center', gap: spacing[4] },
  gran:       { ...typography.display, color: colors.primary[700] },
  titolTargeta: { ...typography.h2, color: colors.gray[900] },
  sub:        { ...typography.body, color: colors.gray[500] },
  barra:      { height: 8, borderRadius: 4, backgroundColor: colors.gray[100], overflow: 'hidden' },
  barraPlena: { height: 8, borderRadius: 4, backgroundColor: colors.success[500] },
  persona:    { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 60 },
  nom:        { ...typography.body, fontWeight: '500', color: colors.gray[900], flex: 1 },
  marca:      { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.gray[300], alignItems: 'center', justifyContent: 'center' },
  marcaFeta:  { backgroundColor: colors.success[500], borderColor: colors.success[500] },
  marcaTriada: { backgroundColor: colors.primary[600], borderColor: colors.primary[600] },
  buit:       { alignItems: 'center', gap: spacing[3], paddingVertical: spacing[10], paddingHorizontal: spacing[4] },
  buitTitol:  { ...typography.h1, color: colors.gray[900], textAlign: 'center' },
  seccio:     { ...typography.h2, color: colors.gray[900] },
  idea:       { flexDirection: 'row', alignItems: 'center', gap: spacing[3], backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing[3], ...surfaces.card },
  ideaTriada: { borderColor: colors.success[500], borderWidth: 2 },
  ideaCos:    { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  ideaFoto:   { width: 72, height: 72, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.primary[50], alignItems: 'center', justifyContent: 'center' },
  ideaTitol:  { ...typography.bodyLg, fontWeight: '600', color: colors.gray[900] },
  ideaGran:   { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg },
  vot:        { width: 52, height: 60, borderRadius: radius.md, backgroundColor: colors.primary[50], alignItems: 'center', justifyContent: 'center' },
  votat:      { backgroundColor: colors.primary[600] },
  votN:       { ...typography.label, color: colors.primary[700] },
  peu:        { padding: spacing[4], backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.gray[100] },
  posaFoto:   { width: 72, height: 54, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.primary[50], alignItems: 'center', justifyContent: 'center' },
  etiqueta:   { ...typography.label, color: colors.gray[700] },
  xip:        { flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 48, paddingLeft: spacing[2], paddingRight: spacing[4], borderRadius: 24, borderWidth: 1.5, borderColor: colors.gray[200] },
  xipTriat:   { borderColor: colors.primary[600], backgroundColor: colors.primary[50] },
})
