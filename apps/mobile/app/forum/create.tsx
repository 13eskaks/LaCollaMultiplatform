import { useState } from 'react'
import { View, StyleSheet, Switch, Alert } from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getUsuari, supabase } from '@/lib/supabase'
import { useCollaStore } from '@/stores/colla'
import { colors, typography, spacing } from '@/theme'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { CampTitol } from '@/components/ui/CampTitol'
import { Text } from '@/components/ui/Text'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { IconText } from '@/components/ui/IconText'

export default function CreateForumFilScreen() {
  const router = useRouter()
  const { global: globalParam } = useLocalSearchParams<{ global?: string }>()
  const isGlobal = globalParam === '1'
  const { collaActiva, isComissioActiva } = useCollaStore()
  const [titol, setTitol] = useState('')
  const [cos, setCos] = useState('')
  const [fixat, setFixat] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  function validate() {
    const e: Record<string, string> = {}
    if (!titol.trim()) e.titol = 'El títol és obligatori'
    if (!cos.trim()) e.cos = 'El primer missatge és obligatori'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleCrear() {
    if (!validate() || (!isGlobal && !collaActiva)) return
    setLoading(true)
    try {
      const { data: { user } } = await getUsuari()
      if (!user) return

      const { data: fil, error } = await supabase.from('forum_fils').insert({
        colla_id: isGlobal ? null : collaActiva!.id,
        creador_id: user.id,
        titol: titol.trim(),
        fixat: isComissioActiva() ? fixat : false,
      }).select().single()

      if (error || !fil) throw error ?? new Error('Error creant el fil')

      // Afegir el primer missatge
      await supabase.from('forum_missatges').insert({
        fil_id: fil.id,
        user_id: user.id,
        text: cos.trim(),
      })

      router.replace(`/forum/${fil.id}` as any)
    } catch (e: any) {
      Alert.alert('Error', e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader backIcon="x" title="Nou fil" />

      <View style={styles.form}>
        <View style={styles.contextBadge}>
          <IconText icon={isGlobal ? 'globe' : 'megaphone'} style={styles.contextText}>
            {isGlobal ? 'Publicant al fòrum global' : `Publicant a ${collaActiva?.nom ?? 'la colla'}`}
          </IconText>
        </View>
        <CampTitol
          label="Títol *"
          value={titol}
          onChangeText={t => { setTitol(t); setErrors(e => ({ ...e, titol: '' })) }}
          placeholder="Sobre de què vols parlar?"
          error={errors.titol}
        />

        <Input
          label="Primer missatge *"
          value={cos}
          onChangeText={t => { setCos(t); setErrors(e => ({ ...e, cos: '' })) }}
          placeholder="Escriu el teu missatge inicial..."
          multiline
          style={{ height: 160 }}
          error={errors.cos}
        />

        {isComissioActiva() && (
          <View style={styles.toggle}>
            <Text style={styles.toggleLabel}>Fixar fil (visible per a tothom a dalt)</Text>
            <Switch value={fixat} onValueChange={setFixat} trackColor={{ true: colors.primary[600], false: colors.gray[300] }} thumbColor={colors.white} />
          </View>
        )}

        <Button
          label="Publicar fil"
          size="lg"
          loading={loading}
          onPress={handleCrear}
          style={{ marginTop: spacing[4] }}
        />
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: colors.white },
  header:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.screenH, paddingVertical: spacing[3], borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  headerTitle:   { ...typography.h3, color: colors.gray[900] },
  form:          { padding: spacing.screenH, gap: spacing[4] },
  contextBadge:  { backgroundColor: colors.primary[50], borderRadius: 8, paddingHorizontal: spacing[3], paddingVertical: spacing[2] },
  contextText:   { ...typography.bodySm, color: colors.primary[700], fontWeight: '600' },
  toggle:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing[2] },
  toggleLabel:   { ...typography.body, color: colors.gray[700], flex: 1, paddingRight: spacing[4] },
})
