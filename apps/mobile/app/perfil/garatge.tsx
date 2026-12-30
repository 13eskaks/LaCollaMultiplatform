import { useState } from 'react'
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { confirma } from '@/lib/confirma'
import { useAlEntrar } from '@/lib/dades'
import { llegeixEuros } from '@/lib/deutes'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { colors, radius, spacing, surfaces, typography } from '@/theme'
import { Motor } from '@/components/event/Viatge'
import { Button } from '@/components/ui/Button'
import { COLORS_COTXE, Cotxe, TriaCotxe, consumHabitual } from '@/components/ui/Cotxe'
import { EmptyState } from '@/components/ui/EmptyState'
import { Full } from '@/components/ui/Full'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

interface CotxeDesat { id: string; model: string | null; color: string; tipus: string | null; consum: number | null; electric: boolean; places_totals: number }
interface Formulari { id?: string; model: string; color: string; tipus: string | null; places: number; consum: string; electric: boolean }

export default function GaratgeScreen() {
  const { t } = useTranslation()
  const jo = useAuthStore(s => s.session?.user.id)
  const [cotxes, setCotxes] = useState<CotxeDesat[] | null>(null)
  const [obert, setObert] = useState<Formulari | null>(null)
  const [guardant, setGuardant] = useState(false)

  async function carrega() {
    if (!jo) return
    const { data } = await supabase.from('user_garatge').select('id, model, color, tipus, consum, electric, places_totals').eq('user_id', jo).order('created_at', { ascending: false })
    if (data) setCotxes(data)
  }
  useAlEntrar(carrega, [jo])

  const nou = () => setObert({ model: '', color: COLORS_COTXE[0], tipus: null, places: 3, consum: '', electric: false })
  const canvia = (p: Partial<Formulari>) => setObert(o => o && { ...o, ...p })

  async function guarda() {
    if (!obert || !jo) return
    setGuardant(true)
    const fila = { model: obert.model.trim() || null, color: obert.color, tipus: obert.tipus, places_totals: obert.places, consum: llegeixEuros(obert.consum), electric: obert.electric }
    const { error } = obert.id
      ? await supabase.from('user_garatge').update(fila).eq('id', obert.id)
      : await supabase.from('user_garatge').insert({ ...fila, user_id: jo })
    setGuardant(false)
    if (error) { Alert.alert(t('common.error'), error.message); return }
    setObert(null); carrega()
  }
  async function esborra() {
    if (!(await confirma(t('garatge.esborra'), obert!.model || t('garatge.senseNom'), t('common.delete'), t('common.cancel')))) return
    const { error } = await supabase.from('user_garatge').delete().eq('id', obert!.id!)
    if (error) { Alert.alert(t('common.error'), error.message); return }
    setObert(null); carrega()
  }

  const mal = !!obert?.consum.trim() && !((llegeixEuros(obert.consum) ?? 100) <= 99)

  return (
    <SafeAreaView style={styles.pantalla} edges={['top']}>
      <ScreenHeader title={t('garatge')} rightAction={{ icon: 'plus', label: t('garatge.afig'), onPress: nou }} />
      <ScrollView contentContainerStyle={styles.llista}>
        {!cotxes ? <ActivityIndicator color={colors.primary[600]} style={{ marginTop: spacing[8] }} />
          : cotxes.length === 0 ? <EmptyState icon="car-profile" title={t('garatge.buit')} subtitle={t('garatge.buit.sub')} actionLabel={t('garatge.afig')} onAction={nou} />
          : cotxes.map(c => (
            <Tap key={c.id} style={styles.cotxe} accessibilityLabel={t('garatge.editaEste', { nom: c.model || t('garatge.senseNom') })}
              onPress={() => setObert({ id: c.id, model: c.model ?? '', color: c.color, tipus: c.tipus, places: c.places_totals, consum: c.consum ? String(c.consum).replace('.', ',') : '', electric: c.electric })}>
              <Cotxe color={c.color} tipus={c.tipus} places={c.places_totals} width={112} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.model}>{c.model || t('garatge.senseNom')}</Text>
                <Text style={styles.sub}>{t('garatge.places', { count: c.places_totals })}</Text>
              </View>
              <Icon name="pencil-simple" size={20} color={colors.primary[600]} />
            </Tap>
          ))}
      </ScrollView>

      <Full visible={!!obert} onClose={() => setObert(null)} title={t(obert?.id ? 'garatge.edita' : 'garatge.nou')} peu={<Button size="lg" label={t('common.save')} loading={guardant} disabled={mal} onPress={guarda} />}>
        {obert && (
          <>
            <TriaCotxe color={obert.color} tipus={obert.tipus} places={obert.places} onColor={color => canvia({ color })} onTipus={tipus => canvia({ tipus, ...(tipus === 'moto' ? { places: 1 } : {}) })} />
            <Input label={t('garatge.model')} value={obert.model} onChangeText={model => canvia({ model })} maxLength={60} placeholder="Seat Ibiza, Volkswagen Golf…" />
            <View style={{ gap: spacing[2] }}>
              <Text style={styles.etiqueta}>{t('garatge.passatgers')}</Text>
              <View style={styles.fila}>
                {[1, 2, 3, 4, 5, 6].map(n => (
                  <Tap key={n} style={[styles.num, obert.places === n && styles.numTriat]} onPress={() => canvia({ places: n })} accessibilityRole="radio" accessibilityState={{ checked: obert.places === n }} accessibilityLabel={String(n)}>
                    <Text style={[styles.numText, obert.places === n && { color: colors.white }]}>{n}</Text>
                  </Tap>
                ))}
              </View>
            </View>
            <View style={{ gap: spacing[3] }}>
              <Text style={styles.etiqueta}>{t('garatge.consum')}</Text>
              <Motor electric={obert.electric} onChange={electric => canvia({ electric, consum: '' })} />
              <Input value={obert.consum} onChangeText={consum => canvia({ consum })} keyboardType="decimal-pad" accessibilityLabel={t('garatge.consum')} error={mal ? t('garatge.consum.mal') : undefined}
                placeholder={t(obert.electric ? 'viatge.kwh' : 'viatge.litres', { n: Math.round(consumHabitual(obert.tipus, obert.places, obert.electric)) })} />
              <Text style={styles.sub}>{t('garatge.consum.sub')}</Text>
            </View>
            {obert.id && <Button variant="ghost" icon="trash" label={t('garatge.esborra.boto')} onPress={esborra} />}
          </>
        )}
      </Full>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.gray[50] },
  llista:   { padding: spacing.screenH, gap: spacing[3] },
  cotxe:    { flexDirection: 'row', alignItems: 'center', gap: spacing[4], backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing[4], ...surfaces.card },
  model:    { ...typography.bodyLg, fontWeight: '600', color: colors.gray[900] },
  sub:      { ...typography.body, color: colors.gray[500] },
  etiqueta: { ...typography.label, color: colors.gray[700] },
  fila:     { flexDirection: 'row', gap: spacing[2] },
  num:      { flex: 1, height: 48, borderRadius: radius.md, backgroundColor: colors.gray[100], alignItems: 'center', justifyContent: 'center' },
  numTriat: { backgroundColor: colors.primary[600] },
  numText:  { ...typography.h3, color: colors.gray[700] },
})
