import { useState, useEffect } from 'react'
import { View, StyleSheet, Switch, Alert, ScrollView } from 'react-native'
import { uuid } from '@/lib/uuid'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useTorna } from '@/lib/enrere'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getUsuari, supabase } from '@/lib/supabase'
import { colors, typography, spacing } from '@/theme'
import { Button } from '@/components/ui/Button'
import { uploadBlocks, blocksFromSaved, makeTextBlock } from '@/components/ui/RichBody'
import { EditorBlocs } from '@/components/ui/EditorBlocs'
import type { RichBlock, SavedBlock } from '@/components/ui/RichBody'
import { CampTitol } from '@/components/ui/CampTitol'
import { Text } from '@/components/ui/Text'
import { ScreenHeader } from '@/components/ui/ScreenHeader'

export default function CreateAnunciScreen() {
  const { id: collaId, anunciId } = useLocalSearchParams<{ id: string; anunciId?: string }>()
  const router = useRouter()
  const torna = useTorna()
  const isEdit = !!anunciId
  const [titol, setTitol] = useState('')
  const [blocks, setBlocks] = useState<RichBlock[]>([makeTextBlock()])
  const [fixat, setFixat] = useState(false)
  const [public_, setPublic] = useState(false)
  const [notificar, setNotificar] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!anunciId) return
    supabase.from('anuncis').select('*').eq('id', anunciId).single().then(({ data }) => {
      if (!data) return
      setTitol(data.titol ?? '')
      setFixat(data.fixat)
      setPublic(data.public)
      if (data.cos_blocks) {
        setBlocks(blocksFromSaved(data.cos_blocks as SavedBlock[]))
      } else if (data.cos) {
        setBlocks([makeTextBlock(data.cos)])
      }
    })
  }, [anunciId])

  async function handlePublicar() {
    const hasContent = blocks.some(b =>
      (b.type === 'text' && b.content.trim()) || (b.type === 'image' && (b.uri || b.url))
    )
    if (!hasContent) { setError('El cos és obligatori'); return }
    setLoading(true)
    try {
      if (isEdit) {
        const { data: { user } } = await getUsuari()
        const saved = await uploadBlocks(blocks, 'anunci', anunciId!)
        const { error: err } = await supabase.from('anuncis').update({
          titol: titol.trim() || null,
          cos: saved.filter(b => b.type === 'text').map(b => (b as any).content).join('\n\n') || null,
          cos_blocks: saved,
          fixat,
          public: public_,
        }).eq('id', anunciId!)
        if (err) throw err
      } else {
        const { data: { user } } = await getUsuari()
        if (!user) return
        const id = uuid()
        const saved = await uploadBlocks(blocks, 'anunci', id)
        const { error: err } = await supabase.from('anuncis').insert({
          id,
          colla_id: collaId,
          autor_id: user.id,
          titol: titol.trim() || null,
          cos: saved.filter(b => b.type === 'text').map(b => (b as any).content).join('\n\n') || null,
          cos_blocks: saved,
          fixat,
          public: public_,
        })
        if (err) throw err
      }
      torna()
    } catch (e: any) {
      Alert.alert('Error', e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader backIcon="x" title={isEdit ? 'Editar anunci' : 'Nou anunci'} />

      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <CampTitol label="Títol (opcional)" value={titol} onChangeText={setTitol} placeholder="Títol de l'anunci..." />

        <View style={{ gap: spacing[1] }}>
          <Text style={{ ...typography.label, color: colors.gray[500] }}>Cos *</Text>
          <EditorBlocs
            blocks={blocks}
            onChange={b => { setBlocks(b); setError('') }}
            placeholder="Escriu l'anunci aquí..."
          />
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>

        {[
          { label: 'Fixar anunci', value: fixat, onChange: setFixat },
          { label: 'Visible públicament', value: public_, onChange: setPublic },
          ...(!isEdit ? [{ label: 'Notificar als membres', value: notificar, onChange: setNotificar }] : []),
        ].map(({ label, value, onChange }) => (
          <View key={label} style={styles.toggle}>
            <Text style={styles.toggleLabel}>{label}</Text>
            <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary[600], false: colors.gray[300] }} thumbColor={colors.white} />
          </View>
        ))}

        <Button
          label={isEdit ? 'Guardar canvis' : 'Publicar anunci'}
          size="lg"
          loading={loading}
          onPress={handlePublicar}
          style={{ marginTop: spacing[4] }}
        />
        <View style={{ height: spacing[8] }} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: colors.white },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.screenH, paddingVertical: spacing[3], borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  headerTitle: { ...typography.h3, color: colors.gray[900] },
  form:        { padding: spacing.screenH, gap: spacing[4] },
  toggle:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing[2] },
  toggleLabel: { ...typography.body, color: colors.gray[700], flex: 1 },
  errorText:   { ...typography.caption, color: colors.danger[500] },
})
