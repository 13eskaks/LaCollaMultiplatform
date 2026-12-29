import { useEffect, useState } from 'react'
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useTorna } from '@/lib/enrere'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import * as ImagePicker from 'expo-image-picker'
import { supabase } from '@/lib/supabase'
import { pujaImatge } from '@/lib/upload'
import { useAuthStore } from '@/stores/auth'
import { useCollaStore } from '@/stores/colla'
import { useXats } from '@/stores/xats'
import { colors, radius, spacing, typography } from '@/theme'
import { Button } from '@/components/ui/Button'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PanellEmojis } from '@/components/ui/Emoji'
import { esEmoji, esFoto, ImatgeGrup } from '@/components/ui/ImatgeGrup'
import { Segments } from '@/components/ui/Segments'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

const ICONES: IconName[] = [
  'chats-circle', 'soccer-ball', 'fork-knife', 'film-slate', 'music-notes', 'game-controller', 'book-open',
  'airplane-tilt', 'mountains', 'bicycle', 'barbell', 'beer-stein', 'paint-brush', 'dog', 'heart',
  'shopping-bag', 'briefcase', 'camera', 'confetti', 'trophy', 'lightbulb',
]
const IDEES: { clau: string; icona: IconName }[] = [
  { clau: 'sports', icona: 'soccer-ball' }, { clau: 'menjars', icona: 'fork-knife' }, { clau: 'pelis', icona: 'film-slate' },
  { clau: 'viatges', icona: 'airplane-tilt' }, { clau: 'musica', icona: 'music-notes' }, { clau: 'jocs', icona: 'game-controller' },
]

export default function GrupFormScreen() {
  const router = useRouter()
  const torna = useTorna()
  const { t } = useTranslation()
  const { grupId } = useLocalSearchParams<{ grupId?: string }>()
  const colla = useCollaStore(s => s.collaActiva)
  const [nom, setNom] = useState('')
  const [descripcio, setDescripcio] = useState('')
  const [icona, setIcona] = useState('chats-circle')
  const [tipus, setTipus] = useState<'emoji' | 'icona' | 'foto'>('emoji')
  const jo = useAuthStore(s => s.session?.user.id)
  const [foto, setFoto] = useState<{ uri: string; mime?: string } | null>(null)
  const [publica, setPublica] = useState(false)
  const [tots, setTots] = useState(true)
  const [desant, setDesant] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!grupId) return
    supabase.from('grups').select('*').eq('id', grupId).maybeSingle().then(({ data }) => {
      if (!data) return
      setNom(data.nom); setDescripcio(data.descripcio ?? ''); setIcona(data.icona); setTipus(esFoto(data.icona) ? 'foto' : esEmoji(data.icona) ? 'emoji' : 'icona'); setPublica(data.visibilitat === 'public')
    })
  }, [grupId])

  async function triaFoto() {
    const tria = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 })
    if (!tria.canceled) setFoto({ uri: tria.assets[0].uri, mime: tria.assets[0].mimeType })
  }
  const posa = (nova: string) => { setIcona(nova); setFoto(null) }
  const mostra = foto?.uri ?? icona

  async function desa() {
    if (!nom.trim()) { setError(t('grup.error.nom')); return }
    if (!grupId && !colla) return
    setDesant(true)
    const visibilitat = publica ? 'public' : 'colla'
    let imatge = icona
    if (foto) {
      try { imatge = await pujaImatge('avatars', `${jo}/grup`, foto.uri, foto.mime) }
      catch (e: any) { setDesant(false); Alert.alert(t('common.error'), e.message); return }
    }
    const res = grupId
      ? await supabase.from('grups').update({ nom: nom.trim(), descripcio: descripcio.trim() || null, icona: imatge, visibilitat }).eq('id', grupId)
      : await supabase.rpc('crear_grup', { p_colla: colla!.id, p_nom: nom, p_descripcio: descripcio, p_icona: imatge, p_visibilitat: visibilitat, p_afegir_tots: tots })
    setDesant(false)
    if (res.error) { Alert.alert(t('common.error'), res.error.message); return }
    useXats.getState().carrega(colla?.id ?? null)
    if (grupId) torna()
    else router.replace(`/grup/${res.data}` as any)
  }

  return (
    <SafeAreaView style={styles.pantalla} edges={['top', 'bottom']}>
      <ScreenHeader title={t(grupId ? 'grup.editar' : 'xats.nouGrup')} subtitle={grupId ? undefined : colla?.nom} backIcon="x" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <View style={styles.mostra}>
            <ImatgeGrup nom={nom.trim() || 'LaColla'} icona={mostra} size={120} />
            {!esFoto(mostra) && <Text style={styles.mostraText}>{t('grup.rajola')}</Text>}
          </View>

          <Input label={t('grup.nom')} value={nom} maxLength={60} placeholder={t('grup.nom.ph')} error={error} onChangeText={v => { setNom(v); setError('') }} />

          {!grupId && (
            <View style={styles.idees}>
              {IDEES.map(i => (
                <Tap key={i.clau} style={styles.idea} onPress={() => { setNom(t(`grup.idea.${i.clau}`)); posa(i.icona); setTipus('icona'); setError('') }}>
                  <Icon name={i.icona} size={17} color={colors.primary[600]} />
                  <Text style={styles.ideaText}>{t(`grup.idea.${i.clau}`)}</Text>
                </Tap>
              ))}
            </View>
          )}

          <Input label={t('grup.descripcio')} value={descripcio} onChangeText={setDescripcio} maxLength={400} multiline placeholder={t('grup.descripcio.ph')} />

          <View style={{ gap: spacing[3] }}>
            <Text style={styles.etiqueta}>{t('grup.imatge')}</Text>
            <Segments<'emoji' | 'icona' | 'foto'> style={{ paddingHorizontal: 0 }} valor={tipus} onChange={v => setTipus(v)}
              opcions={[{ key: 'emoji', label: 'Emoji' }, { key: 'icona', label: t('grup.icona') }, { key: 'foto', label: t('grup.foto') }]} />
            {tipus === 'emoji' && <PanellEmojis style={styles.panell} triat={foto ? undefined : icona} onTria={posa} />}
            {tipus === 'icona' && (
              <View style={styles.icones}>
                {ICONES.map(i => {
                  const triada = !foto && i === icona
                  return (
                    <Tap key={i} style={[styles.icona, triada && styles.iconaActiva]} onPress={() => posa(i)} accessibilityLabel={i} accessibilityState={{ selected: triada }}>
                      <Icon name={i} size={25} color={triada ? colors.white : colors.gray[600]} />
                    </Tap>
                  )
                })}
              </View>
            )}
            {tipus === 'foto' && <Button variant="secondary" icon="camera" label={t(esFoto(mostra) ? 'grup.foto.canvia' : 'grup.foto.tria')} onPress={triaFoto} />}
          </View>

          <View style={{ gap: spacing[2] }}>
            <Text style={styles.etiqueta}>{t('grup.qui')}</Text>
            {[false, true].map(p => {
              const triat = p === publica
              return (
                <Tap key={String(p)} style={[styles.opcio, triat && styles.opcioTriada]} onPress={() => setPublica(p)} accessibilityRole="radio" accessibilityState={{ checked: triat }}>
                  <Icon name={p ? 'globe' : 'lock-simple'} size={24} color={triat ? colors.primary[600] : colors.gray[500]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.opcioTitol}>{t(p ? 'grup.public' : 'grup.colla')}</Text>
                    <Text style={styles.opcioSub}>{t(p ? 'grup.public.sub' : 'grup.colla.sub')}</Text>
                  </View>
                  {triat && <Icon name="check-circle" size={22} color={colors.primary[600]} />}
                </Tap>
              )
            })}
          </View>

          {!grupId && (
            <View style={styles.tots}>
              <View style={{ flex: 1 }}>
                <Text style={styles.opcioTitol}>{t('grup.tots')}</Text>
                <Text style={styles.opcioSub}>{t('grup.tots.sub')}</Text>
              </View>
              <Switch value={tots} onValueChange={setTots} trackColor={{ true: colors.primary[600], false: colors.gray[300] }} thumbColor={colors.white} accessibilityLabel={t('grup.tots')} />
            </View>
          )}
          <Button size="lg" label={t(grupId ? 'common.save' : 'grup.crear')} loading={desant} onPress={desa} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  panell:      { height: 340, borderWidth: 1, borderColor: colors.gray[200], borderRadius: radius.md, overflow: 'hidden' },
  pantalla:    { flex: 1, backgroundColor: colors.white },
  form:        { padding: spacing.screenH, gap: spacing[5], paddingBottom: spacing[8] },
  mostra:      { alignItems: 'center', gap: spacing[3] },
  mostraText:  { ...typography.bodySm, color: colors.gray[500], textAlign: 'center' },
  idees:       { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginTop: -spacing[2] },
  idea:        { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: radius.xs, backgroundColor: colors.primary[50] },
  ideaText:    { ...typography.label, color: colors.primary[700] },
  etiqueta:    { ...typography.label, color: colors.gray[700] },
  icones:      { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  icona:       { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.gray[50], justifyContent: 'center', alignItems: 'center' },
  iconaActiva: { backgroundColor: colors.primary[600] },
  opcio:       { flexDirection: 'row', alignItems: 'center', gap: spacing[3], borderWidth: 1.5, borderColor: colors.gray[200], borderRadius: radius.sm, padding: spacing[4] },
  opcioTriada: { borderColor: colors.primary[600], backgroundColor: colors.primary[50] },
  opcioTitol:  { ...typography.body, fontWeight: '600', color: colors.gray[900] },
  opcioSub:    { ...typography.bodySm, color: colors.gray[500] },
  tots:        { flexDirection: 'row', alignItems: 'center', gap: spacing[4] },
})
