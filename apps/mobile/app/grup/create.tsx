import { useEffect, useState } from 'react'
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useTorna } from '@/lib/enrere'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { useCollaStore } from '@/stores/colla'
import { useXats } from '@/stores/xats'
import { colors, radius, spacing, typography } from '@/theme'
import { Button } from '@/components/ui/Button'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Rajola } from '@/components/ui/Rajola'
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
  const [icona, setIcona] = useState<IconName>('chats-circle')
  const [publica, setPublica] = useState(false)
  const [tots, setTots] = useState(true)
  const [desant, setDesant] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!grupId) return
    supabase.from('grups').select('*').eq('id', grupId).maybeSingle().then(({ data }) => {
      if (!data) return
      setNom(data.nom); setDescripcio(data.descripcio ?? ''); setIcona(data.icona); setPublica(data.visibilitat === 'public')
    })
  }, [grupId])

  async function desa() {
    if (!nom.trim()) { setError(t('grup.error.nom')); return }
    if (!grupId && !colla) return
    setDesant(true)
    const visibilitat = publica ? 'public' : 'colla'
    const res = grupId
      ? await supabase.from('grups').update({ nom: nom.trim(), descripcio: descripcio.trim() || null, icona, visibilitat }).eq('id', grupId)
      : await supabase.rpc('crear_grup', { p_colla: colla!.id, p_nom: nom, p_descripcio: descripcio, p_icona: icona, p_visibilitat: visibilitat, p_afegir_tots: tots })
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
            <Rajola llavor={nom.trim() || 'LaColla'} icona={icona} size={120} />
            <Text style={styles.mostraText}>{t('grup.rajola')}</Text>
          </View>

          <Input label={t('grup.nom')} value={nom} maxLength={60} placeholder={t('grup.nom.ph')} error={error} onChangeText={v => { setNom(v); setError('') }} />

          {!grupId && (
            <View style={styles.idees}>
              {IDEES.map(i => (
                <Tap key={i.clau} style={styles.idea} onPress={() => { setNom(t(`grup.idea.${i.clau}`)); setIcona(i.icona); setError('') }}>
                  <Icon name={i.icona} size={17} color={colors.primary[600]} />
                  <Text style={styles.ideaText}>{t(`grup.idea.${i.clau}`)}</Text>
                </Tap>
              ))}
            </View>
          )}

          <Input label={t('grup.descripcio')} value={descripcio} onChangeText={setDescripcio} maxLength={400} multiline placeholder={t('grup.descripcio.ph')} />

          <View style={{ gap: spacing[2] }}>
            <Text style={styles.etiqueta}>{t('grup.icona')}</Text>
            <View style={styles.icones}>
              {ICONES.map(i => (
                <Tap key={i} style={[styles.icona, i === icona && styles.iconaActiva]} onPress={() => setIcona(i)} accessibilityLabel={i} accessibilityState={{ selected: i === icona }}>
                  <Icon name={i} size={25} color={i === icona ? colors.white : colors.gray[600]} />
                </Tap>
              ))}
            </View>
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
