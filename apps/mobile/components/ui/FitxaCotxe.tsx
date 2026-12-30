import { useEffect, useState } from 'react'
import { Alert, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { confirma } from '@/lib/confirma'
import { llegeixEuros } from '@/lib/deutes'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { colors, radius, spacing, typography } from '@/theme'
import { Motor } from '@/components/event/Viatge'
import { Button } from './Button'
import { COLORS_COTXE, TriaCotxe, consumHabitual } from './Cotxe'
import { Full } from './Full'
import { Input } from './Input'
import { Tap } from './Tap'
import { Text } from './Text'

export interface CotxeDesat { id: string; model: string | null; color: string; tipus: string | null; consum: number | null; electric: boolean; places_totals: number }
export const CAMPS_GARATGE = 'id, model, color, tipus, consum, electric, places_totals'

/** Quants passatgers hi caben. `minim`: els que ja hi van. */
export function Places({ valor, onChange, minim = 1 }: { valor: number; onChange: (n: number) => void; minim?: number }) {
  return (
    <View style={styles.fila}>
      {[1, 2, 3, 4, 5, 6].map(n => (
        <Tap key={n} style={[styles.num, valor === n && styles.numTriat, n < minim && { opacity: 0.4 }]} disabled={n < minim} onPress={() => onChange(n)}
          accessibilityRole="radio" accessibilityState={{ checked: valor === n, disabled: n < minim }} accessibilityLabel={String(n)}>
          <Text style={[styles.numText, valor === n && { color: colors.white }]}>{n}</Text>
        </Tap>
      ))}
    </View>
  )
}

/** Fitxa completa d'un cotxe del garatge: nou (amb el que ja se sàpia) o per a editar. */
export function FitxaCotxe({ cotxe, onClose, onDesat }: { cotxe: Partial<CotxeDesat> | null; onClose: () => void; onDesat: (c: CotxeDesat | null) => void }) {
  const { t } = useTranslation()
  const jo = useAuthStore(s => s.session?.user.id)
  const [f, setF] = useState({ model: '', color: COLORS_COTXE[0], tipus: null as string | null, places: 3, consum: '', electric: false })
  const [guardant, setGuardant] = useState(false)
  const canvia = (p: Partial<typeof f>) => setF(o => ({ ...o, ...p }))

  useEffect(() => {
    if (cotxe) setF({
      model: cotxe.model ?? '', color: cotxe.color ?? COLORS_COTXE[0], tipus: cotxe.tipus ?? null, places: cotxe.places_totals ?? 3,
      consum: cotxe.consum ? String(cotxe.consum).replace('.', ',') : '', electric: !!cotxe.electric,
    })
  }, [cotxe])

  async function guarda() {
    if (!jo) return
    setGuardant(true)
    const fila = { model: f.model.trim() || null, color: f.color, tipus: f.tipus, places_totals: f.places, consum: llegeixEuros(f.consum), electric: f.electric }
    const { data, error } = await (cotxe?.id
      ? supabase.from('user_garatge').update(fila).eq('id', cotxe.id)
      : supabase.from('user_garatge').insert({ ...fila, user_id: jo })).select(CAMPS_GARATGE).single()
    setGuardant(false)
    if (error) { Alert.alert(t('common.error'), error.message); return }
    onDesat(data)
  }
  async function esborra() {
    if (!(await confirma(t('garatge.esborra'), cotxe!.model || t('garatge.senseNom'), t('common.delete'), t('common.cancel')))) return
    const { error } = await supabase.from('user_garatge').delete().eq('id', cotxe!.id!)
    if (error) { Alert.alert(t('common.error'), error.message); return }
    onDesat(null)
  }

  const mal = !!f.consum.trim() && !((llegeixEuros(f.consum) ?? 100) <= 99)
  return (
    <Full visible={!!cotxe} onClose={onClose} title={t(cotxe?.id ? 'garatge.edita' : 'garatge.nou')} peu={<Button size="lg" label={t('common.save')} loading={guardant} disabled={mal} onPress={guarda} />}>
      <TriaCotxe color={f.color} tipus={f.tipus} places={f.places} onColor={color => canvia({ color })} onTipus={tipus => canvia({ tipus, ...(tipus === 'moto' ? { places: 1 } : {}) })} />
      <Input label={t('garatge.model')} value={f.model} onChangeText={model => canvia({ model })} maxLength={60} placeholder="Seat Ibiza, Volkswagen Golf…" />
      <View style={{ gap: spacing[2] }}>
        <Text style={styles.etiqueta}>{t('garatge.passatgers')}</Text>
        <Places valor={f.places} onChange={places => canvia({ places })} />
      </View>
      <View style={{ gap: spacing[3] }}>
        <Text style={styles.etiqueta}>{t('garatge.consum')}</Text>
        <Motor electric={f.electric} onChange={electric => canvia({ electric, consum: '' })} />
        <Input value={f.consum} onChangeText={consum => canvia({ consum })} keyboardType="decimal-pad" accessibilityLabel={t('garatge.consum')} error={mal ? t('garatge.consum.mal') : undefined}
          placeholder={t(f.electric ? 'viatge.kwh' : 'viatge.litres', { n: Math.round(consumHabitual(f.tipus, f.places, f.electric)) })} />
        <Text style={styles.sub}>{t('garatge.consum.sub')}</Text>
      </View>
      {cotxe?.id && <Button variant="ghost" icon="trash" label={t('garatge.esborra.boto')} onPress={esborra} />}
    </Full>
  )
}

const styles = StyleSheet.create({
  sub:      { ...typography.body, color: colors.gray[500] },
  etiqueta: { ...typography.label, color: colors.gray[700] },
  fila:     { flexDirection: 'row', gap: spacing[2] },
  num:      { flex: 1, height: 48, borderRadius: radius.md, backgroundColor: colors.gray[100], alignItems: 'center', justifyContent: 'center' },
  numTriat: { backgroundColor: colors.primary[600] },
  numText:  { ...typography.h3, color: colors.gray[700] },
})
