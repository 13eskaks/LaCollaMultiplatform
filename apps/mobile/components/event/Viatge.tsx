import { useState } from 'react'
import { Alert, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useAlEntrar } from '@/lib/dades'
import { euros, llegeixEuros } from '@/lib/deutes'
import { supabase } from '@/lib/supabase'
import { colors, radius, spacing, typography } from '@/theme'
import { Button } from '@/components/ui/Button'
import { consumHabitual } from '@/components/ui/Cotxe'
import { Full } from '@/components/ui/Full'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Segments } from '@/components/ui/Segments'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

interface CotxeEvent {
  id: string; conductor_id: string | null; model: string | null; color: string | null; tipus: string | null; places_totals: number
  punt_trobada_lat: number | null; punt_trobada_lng: number | null; event_cotxe_passatgers: { user_id: string | null }[]
}
interface Desat { km: number; consum: number; electric: boolean; preu: number; despesa_id: string | null }

const PREU = { gasolina: 1.55, electric: 0.2 }
const num = (n: number) => String(Math.round(n * 1000) / 1000).replace('.', ',')
const costa = (v: { km: number; consum: number; preu: number }) => (v.km * v.consum / 100) * v.preu

export function Motor({ electric, onChange }: { electric: boolean; onChange: (e: boolean) => void }) {
  const { t } = useTranslation()
  return <Segments<'g' | 'e'> valor={electric ? 'e' : 'g'} onChange={k => onChange(k === 'e')} style={{ marginHorizontal: -spacing[6], paddingHorizontal: spacing[6] }}
    opcions={[{ key: 'g', label: t('viatge.gasolina') }, { key: 'e', label: t('viatge.electric') }]} />
}

/** En línia recta, més un 30 % de carretera, anar i tornar */
function kmAprox(a: { lat: number | null; lng: number | null }, b?: { lat: number | null; lng: number | null }) {
  if (a.lat == null || a.lng == null || b?.lat == null || b.lng == null) return null
  const r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2
  return Math.round(12742 * Math.asin(Math.sqrt(x)) * 1.3 * 2) || null
}

/** Només per a qui conduïx: què costa el viatge i, si vol, repartir-ho. */
export function Viatge({ cotxe, desti }: { cotxe: CotxeEvent; desti?: { lat: number | null; lng: number | null } }) {
  const { t } = useTranslation()
  const [desat, setDesat] = useState<Desat | null>(null)
  const [meu, setMeu] = useState<{ consum: number | null; electric: boolean } | null>(null)
  const [carregat, setCarregat] = useState(false)
  const [f, setF] = useState<{ km: string; consum: string; preu: string; electric: boolean; auto: boolean; detall: boolean } | null>(null)
  const [guardant, setGuardant] = useState<'si' | 'reparteix' | null>(null)
  const gent = cotxe.event_cotxe_passatgers.length + 1

  async function carrega() {
    const [viatge, garatge] = await Promise.all([
      supabase.from('viatges').select('km, consum, electric, preu, despesa_id').eq('cotxe_id', cotxe.id).maybeSingle(),
      supabase.from('user_garatge').select('model, color, consum, electric').eq('user_id', cotxe.conductor_id!),
    ])
    setDesat(viatge.data)
    setMeu(garatge.data?.find(g => g.model === cotxe.model && g.color === cotxe.color) ?? null)
    setCarregat(!viatge.error)
  }
  useAlEntrar(carrega, [cotxe.id])
  if (!carregat) return null

  function obri() {
    const electric = desat?.electric ?? meu?.electric ?? false
    const aprox = kmAprox({ lat: cotxe.punt_trobada_lat, lng: cotxe.punt_trobada_lng }, desti)
    setF({
      electric, detall: false, auto: !desat && !!aprox, km: desat ? num(desat.km) : aprox ? String(aprox) : '',
      consum: num(desat?.consum ?? meu?.consum ?? Math.round(consumHabitual(cotxe.tipus, cotxe.places_totals, electric))), preu: num(desat?.preu ?? (electric ? PREU.electric : PREU.gasolina)),
    })
  }
  const canvia = (p: Partial<NonNullable<typeof f>>) => setF(x => x && { ...x, ...p })
  const preu = f ? parseFloat(f.preu.replace(',', '.')) : 0
  const km = f && llegeixEuros(f.km), consum = f && llegeixEuros(f.consum)
  const total = km && consum && preu > 0 && km < 10000 && consum <= 99 && preu <= 20 ? costa({ km, consum, preu }) : 0

  async function guarda(repartix: boolean) {
    if (!f) return
    setGuardant(repartix ? 'reparteix' : 'si')
    const { error } = await supabase.rpc('guarda_viatge', { p_cotxe: cotxe.id, p_km: km, p_consum: consum, p_electric: f.electric, p_preu: preu, p_repartix: repartix })
    setGuardant(null)
    if (error) { Alert.alert(t('common.error'), error.message); return }
    setF(null); carrega()
  }

  const ambColla = cotxe.event_cotxe_passatgers.some(p => p.user_id)
  const foraColla = cotxe.event_cotxe_passatgers.some(p => !p.user_id)
  return (
    <>
      <Tap style={styles.fila} onPress={obri}>
        <Icon name="coins" size={22} color={colors.gold[700]} />
        <View style={{ flex: 1 }}>
          <Text style={styles.titol}>{desat ? t('viatge.fet', { import: euros(costa(desat)) }) : t('viatge')}</Text>
          <Text style={styles.sub}>{desat ? t('viatge.cadau', { count: gent, import: euros(costa(desat) / gent) }) : t('viatge.sub')}</Text>
        </View>
        <Icon name="caret-right" size={16} color={colors.gold[700]} />
      </Tap>
      {f && (
        <Full visible onClose={() => setF(null)} title={t('viatge')}
          peu={<View style={{ gap: spacing[2] }}>
            {!desat?.despesa_id && ambColla && <Button size="lg" label={t('viatge.reparteix')} disabled={!total || !!guardant} loading={guardant === 'reparteix'} onPress={() => guarda(true)} />}
            <Button size="lg" variant={!desat?.despesa_id && ambColla ? 'secondary' : 'primary'} label={t('common.save')} disabled={!total || !!guardant} loading={guardant === 'si'} onPress={() => guarda(false)} />
          </View>}>
          <View style={styles.resultat}>
            <Text style={styles.gran}>{total ? `≈ ${euros(total)}` : '– €'}</Text>
            <Text style={styles.sub}>{total ? t('viatge.cadau', { count: gent, import: euros(total / gent) }) : t('viatge.sub')}</Text>
          </View>
          <View style={{ gap: spacing[2] }}>
            <Input label={t('viatge.km')} value={f.km} onChangeText={v => canvia({ km: v, auto: false })} keyboardType="decimal-pad" placeholder="120" />
            {f.auto && <Text style={styles.sub}>{t('viatge.km.auto')}</Text>}
          </View>
          {!f.detall ? (
            <Tap style={styles.detall} onPress={() => canvia({ detall: true })}>
              <Text style={[styles.sub, { flex: 1 }]}>{t(f.electric ? 'viatge.kwh' : 'viatge.litres', { n: f.consum })} · {f.preu} €/{f.electric ? 'kWh' : 'L'}</Text>
              <Text style={styles.canvia}>{t('viatge.canvia')}</Text>
            </Tap>
          ) : (
            <View style={{ gap: spacing[4] }}>
              <Motor electric={f.electric} onChange={electric => canvia({ electric, preu: num(electric ? PREU.electric : PREU.gasolina), consum: num(Math.round(meu?.consum && meu.electric === electric ? meu.consum * 10 : consumHabitual(cotxe.tipus, cotxe.places_totals, electric) * 10) / 10) })} />
              <View style={{ flexDirection: 'row', gap: spacing[3] }}>
                <View style={{ flex: 1 }}><Input label={t('viatge.consum')} value={f.consum} onChangeText={v => canvia({ consum: v })} keyboardType="decimal-pad" /></View>
                <View style={{ flex: 1 }}><Input label={t(f.electric ? 'viatge.preuK' : 'viatge.preuL')} value={f.preu} onChangeText={v => canvia({ preu: v })} keyboardType="decimal-pad" /></View>
              </View>
            </View>
          )}
          {desat?.despesa_id ? <Text style={styles.sub}>{t('viatge.alTricount')}</Text> : ambColla && foraColla && <Text style={styles.sub}>{t('viatge.fora')}</Text>}
        </Full>
      )}
    </>
  )
}

const styles = StyleSheet.create({
  fila:     { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 60, paddingHorizontal: spacing[4], paddingVertical: spacing[2], borderRadius: radius.md, borderWidth: 1, borderColor: colors.gold[300], backgroundColor: colors.gold[50] },
  titol:    { ...typography.body, fontWeight: '600', color: colors.gray[900] },
  sub:      { ...typography.body, color: colors.gray[500] },
  resultat: { alignItems: 'center', gap: 2, paddingVertical: spacing[4], borderRadius: radius.lg, backgroundColor: colors.gray[50] },
  gran:     { ...typography.display, color: colors.primary[700] },
  detall:   { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: spacing[3] },
  canvia:   { ...typography.body, fontWeight: '600', color: colors.primary[600] },
})
