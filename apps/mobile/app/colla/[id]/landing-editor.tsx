import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { confirma } from '@/lib/confirma'
import { useTancaAmbEnrere, useTorna } from '@/lib/enrere'
import { triaFoto } from '@/lib/fotos'
import { supabase } from '@/lib/supabase'
import { pujaImatge } from '@/lib/upload'
import { useCollaStore } from '@/stores/colla'
import { colors, radius, spacing, surfaces, typography } from '@/theme'
import { CapPagina } from '@/components/colla/CapPagina'
import { Button, IconButton } from '@/components/ui/Button'
import { EditorBlocs, Paleta, TOTS_BLOCS } from '@/components/ui/EditorBlocs'
import { Emoji } from '@/components/ui/Emoji'
import { Icon } from '@/components/ui/Icon'
import { blocksFromSaved, makeTextBlock, RichBodyView, uidBloc, uploadBlocks, type CollaData, type RichBlock, type SavedBlock } from '@/components/ui/RichBody'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

const PLANTILLES = [
  { clau: 'festa', emoji: '🎉', color: '#B03527' },
  { clau: 'penya', emoji: '🍻', color: '#1B3A94' },
  { clau: 'equip', emoji: '⚽', color: '#2A7553' },
] as const

/** Com es veuria ara mateix, amb les fotos que encara no s'han pujat */
const aVista = (blocks: RichBlock[]): SavedBlock[] => blocks.flatMap((b): SavedBlock[] => {
  if (b.type === 'image') { const url = b.uri ?? b.url; return url ? [{ type: 'image', url, peu: b.peu }] : [] }
  if (b.type === 'galeria') { const urls = b.fotos.map(f => f.uri ?? f.url!).filter(Boolean); return urls.length ? [{ type: 'galeria', urls }] : [] }
  if ('content' in b && !b.content.trim()) return []
  return [b as SavedBlock]
})

export default function LandingEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { t } = useTranslation()
  const torna = useTorna()
  const [colla, setColla] = useState<any>(null)
  const [dades, setDades] = useState<CollaData>({})
  const [blocks, setBlocks] = useState<RichBlock[]>([makeTextBlock()])
  const [color, setColor] = useState<string>(colors.primary[600])
  const [fotos, setFotos] = useState<{ portada_url?: string | null; avatar_url?: string | null }>({})
  const [vista, setVista] = useState(false)
  const [brut, setBrut] = useState(false)
  const [desant, setDesant] = useState(false)
  const pagina = useRef<ScrollView>(null)
  const y = useRef(0)
  const [quieta, setQuieta] = useState(false)

  useEffect(() => {
    const any = new Date().getFullYear()
    const events = () => supabase.from('events').select('id', { count: 'exact', head: true }).eq('colla_id', id)
    Promise.all([
      supabase.from('colles').select('landing_blocks, nom, localitat, any_fundacio, descripcio, portada_url, avatar_url').eq('id', id).single(),
      supabase.rpc('get_colla_membres_count', { p_colla_id: id }),
      events().gte('data_inici', `${any}-01-01`).lte('data_inici', `${any}-12-31`),
      events().lt('data_inici', new Date().toISOString()),
    ]).then(([c, membres, enguany, total]) => {
      if (!c.data) { Alert.alert(t('common.error'), c.error?.message); return }
      const desats = (Array.isArray(c.data.landing_blocks) ? c.data.landing_blocks : []) as SavedBlock[]
      setColor(desats.find(b => b.type === 'estil')?.color ?? colors.primary[600])
      const fets = blocksFromSaved(desats.filter(b => b.type !== 'estil'))
      setBlocks(fets.length ? fets : [makeTextBlock(c.data.descripcio ?? '')])
      setDades({ nom: c.data.nom, localitat: c.data.localitat, any_fundacio: c.data.any_fundacio, membresCount: membres.data ?? 0, eventsYear: enguany.count ?? 0, eventsTotal: total.count ?? 0 })
      setColla(c.data)
    })
  }, [id])

  const canvia = (b: RichBlock[]) => { setBlocks(b); setBrut(true) }

  async function surt() {
    if (brut && !(await confirma(t('pagina.surt'), t('pagina.surt.sub'), t('pagina.surt.si'), t('pagina.surt.no')))) return
    torna()
  }
  useTancaAmbEnrere(brut && !vista, surt)
  useTancaAmbEnrere(vista, () => setVista(false))

  async function posaFoto(quina: 'portada_url' | 'avatar_url') {
    const f = await triaFoto(quina === 'avatar_url' ? { aspecte: [1, 1], rodona: true } : { aspecte: [5, 4] })
    if (f) { setFotos(a => ({ ...a, [quina]: f.uri })); setBrut(true) }
  }

  function posaPlantilla(clau: string, nouColor: string) {
    const dins = { nom: dades.nom, poble: dades.localitat || '…', any: dades.any_fundacio || '…' }
    const tx = (k: string) => t(`plantilla.${clau}.${k}`, dins)
    setColor(nouColor)
    canvia([
      { type: 'heading', id: uidBloc(), content: tx('t1') }, { type: 'text', id: uidBloc(), content: tx('x1') },
      { type: 'xifres', id: uidBloc(), auto: dades.any_fundacio ? ['members', 'years'] : ['members', 'events_total'], propies: [] },
      { type: 'heading', id: uidBloc(), content: tx('t2') }, { type: 'text', id: uidBloc(), content: tx('x2') },
      { type: 'cita', id: uidBloc(), content: tx('cita') },
      { type: 'callout', id: uidBloc(), icon: '👋', content: tx('avis') },
    ])
  }

  async function publica() {
    setDesant(true)
    try {
      const canvis: Record<string, unknown> = {}
      const [cos] = await Promise.all([
        uploadBlocks(blocks, 'colla-landing', id),
        ...(['portada_url', 'avatar_url'] as const).filter(k => fotos[k] !== undefined).map(async k => {
          canvis[k] = fotos[k] ? await pujaImatge('colla-fotos', `${id}/${k === 'portada_url' ? 'portada' : 'avatar'}`, fotos[k]!) : null
        }),
      ])
      canvis.landing_blocks = cos.length || color !== colors.primary[600] ? [{ type: 'estil', color }, ...cos] : null
      const { error } = await supabase.from('colles').update(canvis).eq('id', id)
      if (error) throw error
      useCollaStore.getState().loadColles()
      setBrut(false)
      torna()
    } catch (e: any) {
      Alert.alert(t('common.error'), e.message)
    } finally { setDesant(false) }
  }

  if (!colla) return <View style={styles.espera}><ActivityIndicator size="large" color={colors.primary[600]} /></View>

  const portada = fotos.portada_url !== undefined ? fotos.portada_url : colla.portada_url
  const avatar = fotos.avatar_url !== undefined ? fotos.avatar_url : colla.avatar_url
  const buida = blocks.every(b => b.type === 'text' && !b.content.trim())
  const cap = { nom: colla.nom, localitat: colla.localitat, any: colla.any_fundacio, portada, avatar, color }

  return (
    <SafeAreaView style={styles.pantalla} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.dalt}>
        <IconButton icon="x" label={t('common.close')} onPress={surt} />
        <Text style={styles.titol} numberOfLines={1}>{t(vista ? 'pagina.vista' : 'pagina.titol')}</Text>
        <IconButton icon={vista ? 'pencil-simple' : 'eye'} label={t(vista ? 'common.edit' : 'pagina.vista')} color={color} onPress={() => setVista(v => !v)} />
        <Button size="sm" label={t('pagina.publica')} loading={desant} disabled={!brut} onPress={publica} />
      </View>

      {vista ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          <CapPagina {...cap} alt={400} />
          <View style={styles.vista}><RichBodyView blocks={aVista(blocks)} colla={dades} color={color} /></View>
        </ScrollView>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <EditorBlocs blocks={blocks} onChange={canvia} tipus={TOTS_BLOCS} color={color} colla={dades} placeholder={t('pagina.ph')} scroll={{ ref: pagina, y, bloqueja: setQuieta }}
            embolcall={(cos, barra) => (
              <>
                <ScrollView ref={pagina} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} scrollEnabled={Platform.OS === 'web' || !quieta}
                  onScroll={e => { y.current = e.nativeEvent.contentOffset.y }} scrollEventThrottle={16} contentContainerStyle={{ paddingBottom: spacing[12] }}>
                  <CapPagina {...cap} alt={340}
                    dalt={
                      <View style={styles.eines}>
                        <Button size="sm" variant="secondary" icon="camera" label={t(portada ? 'pagina.portada.canvia' : 'pagina.portada.posa')} style={{ borderColor: colors.white }} textStyle={{ color }} onPress={() => posaFoto('portada_url')} />
                        {portada ? <IconButton icon="trash" label={t('pagina.portada.lleva')} fons={colors.white} color={colors.danger[500]} style={{ width: 36, height: 36 }} onPress={() => { setFotos(a => ({ ...a, portada_url: null })); setBrut(true) }} /> : null}
                      </View>
                    }
                    avatarDins={a => (
                      <Tap onPress={() => posaFoto('avatar_url')} style={{ alignSelf: 'flex-start' }} accessibilityLabel={t('pagina.avatar')}>
                        {a}<View style={styles.camera}><Icon name="camera" size={17} color={color} /></View>
                      </Tap>
                    )} />
                  <View style={styles.seccio}>
                    <Text style={styles.etiqueta}>{t('pagina.color')}</Text>
                    <Paleta valor={color} onTria={c => { setColor(c); setBrut(true) }} />
                  </View>
                  {buida && (
                    <View style={[styles.seccio, { gap: spacing[3] }]}>
                      <Text style={styles.etiqueta}>{t('pagina.plantilles')}</Text>
                      {PLANTILLES.map(p => (
                        <Tap key={p.clau} style={styles.plantilla} onPress={() => posaPlantilla(p.clau, p.color)}>
                          <View style={[styles.mostra, { backgroundColor: p.color }]}><Emoji e={p.emoji} size={38} /></View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.plantillaNom}>{t(`plantilla.${p.clau}`)}</Text>
                            <Text style={styles.sub}>{t(`plantilla.${p.clau}.sub`)}</Text>
                          </View>
                          <Icon name="caret-right" size={18} color={colors.gray[400]} />
                        </Tap>
                      ))}
                      <Text style={styles.sub}>{t('pagina.zero')}</Text>
                    </View>
                  )}
                  {cos}
                </ScrollView>
                {barra}
              </>
            )} />
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  pantalla:  { flex: 1, backgroundColor: colors.white },
  espera:    { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dalt:      { flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 60, paddingHorizontal: spacing[3], borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  titol:     { ...typography.h3, flex: 1, color: colors.gray[900] },
  eines:     { position: 'absolute', top: spacing[4], right: spacing[4], flexDirection: 'row', gap: spacing[2] },
  camera:    { position: 'absolute', right: -4, bottom: 0, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  seccio:    { paddingHorizontal: spacing.screenH, paddingTop: spacing[6], gap: spacing[3] },
  etiqueta:  { ...typography.label, color: colors.gray[700] },
  sub:       { ...typography.bodySm, color: colors.gray[500] },
  plantilla: { flexDirection: 'row', alignItems: 'center', gap: spacing[4], padding: spacing[3], paddingRight: spacing[4], borderRadius: radius.lg, ...surfaces.card },
  mostra:    { width: 64, height: 64, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  plantillaNom: { ...typography.h3, color: colors.gray[900] },
  vista:     { padding: spacing[6], paddingTop: spacing[8], paddingBottom: spacing[16] },
})
