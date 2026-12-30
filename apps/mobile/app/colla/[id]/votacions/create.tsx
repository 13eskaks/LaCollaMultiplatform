import { useState, useEffect } from 'react'
import { View, StyleSheet, Switch, ScrollView, Alert } from 'react-native'
import { diaLocal } from '@/lib/temps'
import { uuid } from '@/lib/uuid'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useTorna } from '@/lib/enrere'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getUsuari, supabase } from '@/lib/supabase'
import { colors, typography, spacing, radius, surfaces } from '@/theme'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DatePicker } from '@/components/ui/DatePicker'
import { uploadBlocks, blocksFromSaved, makeTextBlock } from '@/components/ui/RichBody'
import { EditorBlocs } from '@/components/ui/EditorBlocs'
import type { RichBlock, SavedBlock } from '@/components/ui/RichBody'
import { CampTitol } from '@/components/ui/CampTitol'
import { Text } from '@/components/ui/Text'
import { Tap } from '@/components/ui/Tap'
import { Icon } from '@/components/ui/Icon'
import { ScreenHeader } from '@/components/ui/ScreenHeader'

type Tipus = 'si_no' | 'opcions' | 'puntuacio'

export default function CreateVotacioScreen() {
  const { id: collaId, votacioId } = useLocalSearchParams<{ id: string; votacioId?: string }>()
  const router = useRouter()
  const torna = useTorna()
  const isEdit = !!votacioId

  const [pregunta, setPregunta] = useState('')
  const [descBlocks, setDescBlocks] = useState<RichBlock[]>([makeTextBlock()])
  const [tipus, setTipus] = useState<Tipus>('si_no')
  const [opcions, setOpcions] = useState(['', ''])
  const [multiResposta, setMultiResposta] = useState(false)
  const [votsAnonims, setVotsAnonims] = useState(false)
  const [permetComentaris, setPermetComentaris] = useState(true)
  const [mostrarTempsReal, setMostrarTempsReal] = useState(true)
  const [dataLimit, setDataLimit] = useState<Date | null>(null)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!votacioId) return
    supabase.from('votacions').select('*').eq('id', votacioId).single().then(({ data }) => {
      if (!data) return
      setPregunta(data.pregunta ?? '')
      setTipus(data.tipus ?? 'si_no')
      setMultiResposta(data.multi_resposta ?? false)
      setVotsAnonims(data.vots_anonims ?? false)
      setPermetComentaris(data.permet_comentaris ?? true)
      setMostrarTempsReal(data.mostrar_resultats_temps_real ?? true)
      if (data.data_limit) setDataLimit(new Date(data.data_limit))
      if (data.descripcio_blocks) setDescBlocks(blocksFromSaved(data.descripcio_blocks as SavedBlock[]))
      else if (data.descripcio) setDescBlocks([makeTextBlock(data.descripcio)])
    })
    if (isEdit) {
      supabase.from('votacio_opcions').select('text').eq('votacio_id', votacioId).order('ordre').then(({ data }) => {
        if (data && data.length > 0) setOpcions(data.map(o => o.text))
      })
    }
  }, [votacioId])

  function validate() {
    const e: Record<string, string> = {}
    if (!pregunta.trim()) e.pregunta = 'La pregunta és obligatòria'
    if (!isEdit && tipus === 'opcions' && opcions.filter(o => o.trim()).length < 2)
      e.opcions = 'Calen almenys 2 opcions'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleCrear() {
    if (!validate()) return
    setLoading(true)
    try {
      const { data: { user } } = await getUsuari()
      if (!user) return

      if (isEdit) {
        const saved = await uploadBlocks(descBlocks, 'votacio', votacioId!)
        const { error } = await supabase.from('votacions').update({
          pregunta: pregunta.trim(),
          descripcio: null,
          descripcio_blocks: saved.length > 0 ? saved : null,
          vots_anonims: votsAnonims,
          permet_comentaris: permetComentaris,
          mostrar_resultats_temps_real: mostrarTempsReal,
          data_limit: dataLimit ? diaLocal(dataLimit) : null,
        }).eq('id', votacioId!)
        if (error) throw error
        torna()
        return
      }

      const id = uuid()
      const saved = await uploadBlocks(descBlocks, 'votacio', id)
      const { data: v, error } = await supabase.from('votacions').insert({
        id,
        descripcio_blocks: saved.length ? saved : null,
        colla_id: collaId,
        creador_id: user.id,
        pregunta: pregunta.trim(),
        descripcio: null,
        tipus,
        multi_resposta: tipus === 'opcions' ? multiResposta : false,
        vots_anonims: votsAnonims,
        permet_comentaris: permetComentaris,
        mostrar_resultats_temps_real: mostrarTempsReal,
        data_limit: dataLimit ? diaLocal(dataLimit) : null,
      }).select().single()
      if (error || !v) throw error ?? new Error('Error')


      if (tipus === 'opcions') {
        await supabase.from('votacio_opcions').insert(
          opcions.filter(o => o.trim()).map((text, i) => ({ votacio_id: v.id, text: text.trim(), ordre: i }))
        )
      } else if (tipus === 'si_no') {
        await supabase.from('votacio_opcions').insert([
          { votacio_id: v.id, text: 'Sí', ordre: 0 },
          { votacio_id: v.id, text: 'No', ordre: 1 },
        ])
      } else if (tipus === 'puntuacio') {
        await supabase.from('votacio_opcions').insert(
          [1, 2, 3, 4, 5].map(n => ({ votacio_id: v.id, text: String(n), ordre: n - 1 }))
        )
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
      <ScreenHeader backIcon="x" title={isEdit ? 'Editar votació' : 'Nova votació'} />

      <ScrollView contentContainerStyle={styles.form} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <CampTitol label="Pregunta *" value={pregunta} onChangeText={setPregunta} placeholder="Ex: Canviem el dia de la quedada?" error={errors.pregunta} />

        <View style={{ gap: spacing[1] }}>
          <Text style={styles.sectionLabel}>Descripció (opcional)</Text>
          <EditorBlocs blocks={descBlocks} onChange={setDescBlocks} placeholder="Context addicional..." minHeight={80} />
        </View>

        {!isEdit && (
          <>
            <Text style={styles.sectionLabel}>Tipus de votació</Text>
            <View style={styles.tipusRow}>
              {([
                { key: 'si_no', label: 'Sí/No' },
                { key: 'opcions', label: 'Opcions' },
                { key: 'puntuacio', label: 'Puntuació' },
              ] as const).map(t => (
                <Tap
                  key={t.key}
                  style={[styles.tipusBtn, tipus === t.key && styles.tipusBtnActive]}
                  onPress={() => setTipus(t.key)}
                >
                  <Text style={[styles.tipusText, tipus === t.key && styles.tipusTextActive]}>{t.label}</Text>
                </Tap>
              ))}
            </View>

            {tipus === 'opcions' && (
              <View style={styles.toggle}>
                <Text style={styles.toggleLabel}>Permet multiresposta</Text>
                <Switch value={multiResposta} onValueChange={setMultiResposta} trackColor={{ true: colors.primary[600], false: colors.gray[300] }} thumbColor={colors.white} />
              </View>
            )}

            {tipus === 'opcions' && (
              <View style={{ gap: spacing[2] }}>
                <Text style={styles.sectionLabel}>Opcions</Text>
                {opcions.map((o, i) => (
                  <View key={i} style={{ flexDirection: 'row', gap: spacing[2], alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Input
                        value={o}
                        onChangeText={text => setOpcions(opts => opts.map((x, j) => j === i ? text : x))}
                        placeholder={`Opció ${i + 1}`}
                        error={i === 0 && errors.opcions ? errors.opcions : undefined}
                      />
                    </View>
                    {opcions.length > 2 && (
                      <Tap onPress={() => setOpcions(opts => opts.filter((_, j) => j !== i))}>
                        <Icon name="x" size={20} color={colors.gray[400]} />
                      </Tap>
                    )}
                  </View>
                ))}
                <Button label="+ Afegir opció" variant="ghost" size="sm" onPress={() => setOpcions(o => [...o, ''])} />
              </View>
            )}
          </>
        )}

        {isEdit && (
          <View style={styles.editHint}>
            <Text style={styles.editHintText}>Tipus: {tipus} · Les opcions no es poden editar per no invalidar vots existents</Text>
          </View>
        )}

        <Text style={styles.sectionLabel}>Configuració</Text>
        {[
          { label: 'Vots anònims', value: votsAnonims, onChange: setVotsAnonims },
          { label: 'Permet comentaris', value: permetComentaris, onChange: setPermetComentaris },
          { label: 'Mostrar resultats en temps real', value: mostrarTempsReal, onChange: setMostrarTempsReal },
        ].map(({ label, value, onChange }) => (
          <View key={label} style={styles.toggle}>
            <Text style={styles.toggleLabel}>{label}</Text>
            <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary[600], false: colors.gray[300] }} thumbColor={colors.white} />
          </View>
        ))}

        <DatePicker label="Data límit (opcional)" value={dataLimit} onChange={setDataLimit} onClear={() => setDataLimit(null)} minimumDate={new Date()} />

        <Button
          label={isEdit ? 'Guardar canvis' : 'Crear votació'}
          size="lg" loading={loading} onPress={handleCrear}
          style={{ marginTop: spacing[4] }}
        />
        <View style={{ height: spacing[8] }} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:           { flex: 1, backgroundColor: colors.white },
  header:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.screenH, paddingVertical: spacing[3], borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  headerTitle:    { ...typography.h3, color: colors.gray[900] },
  form:           { padding: spacing.screenH, gap: spacing[4] },
  sectionLabel:   { ...typography.label, color: colors.gray[500] },
  tipusRow:       { flexDirection: 'row', backgroundColor: colors.gray[100], borderRadius: radius.sm, padding: 3, gap: 3 },
  tipusBtn:       { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: radius.xs },
  tipusBtnActive: { backgroundColor: colors.white, ...surfaces.card },
  tipusText:      { fontSize: 13, color: colors.gray[500], fontWeight: '500' },
  tipusTextActive:{ color: colors.gray[900], fontWeight: '700' },
  toggle:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing[2] },
  toggleLabel:    { ...typography.body, color: colors.gray[700], flex: 1 },
  editHint:       { backgroundColor: colors.gray[50], borderRadius: radius.sm, padding: spacing[3] },
  editHintText:   { ...typography.caption, color: colors.gray[500] },
})
