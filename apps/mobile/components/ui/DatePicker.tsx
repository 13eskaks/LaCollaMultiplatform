import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { diaLocal, idiomaData } from '@/lib/temps'
import { colors, fonts, radius, spacing, typography } from '@/theme'
import { Button, IconButton } from './Button'
import { Full } from './Full'
import { Icon } from './Icon'
import { Tap } from './Tap'
import { Text } from './Text'

interface Props {
  label?: string
  value: Date | null
  onChange: (date: Date) => void
  /** Camp opcional: mostra una creu per a buidar-lo */
  onClear?: () => void
  mode?: 'date' | 'time'
  minimumDate?: Date
  maximumDate?: Date
  error?: string
  placeholder?: string
}

const HORES = Array.from({ length: 24 }, (_, i) => i)
const MINUTS = Array.from({ length: 12 }, (_, i) => i * 5)
const dos = (n: number) => String(n).padStart(2, '0')
// A migdia: així el dia és el mateix en local i en UTC
const dia = (a: number, m: number, d: number) => new Date(a, m, d, 12)
const majuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function DatePicker({ label, value, onChange, onClear, mode = 'date', minimumDate, maximumDate, error, placeholder }: Props) {
  const { t } = useTranslation()
  const [obert, setObert] = useState(false)
  const esHora = mode === 'time'
  const text = !value ? null : esHora
    ? `${dos(value.getHours())}:${dos(value.getMinutes())}`
    : value.toLocaleDateString(idiomaData(), { weekday: 'short', day: 'numeric', month: 'short', year: value.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
  const buit = placeholder ?? t(esHora ? 'data.triaHora' : 'data.triaDia')

  return (
    <View style={styles.camp}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View>
      <Tap style={[styles.caixa, obert && styles.caixaOberta, !!error && styles.caixaError]} onPress={() => setObert(true)}
        accessibilityLabel={`${label ?? ''} ${text ?? buit}`.trim()}>
        <Text style={[styles.valor, !text && styles.buit]} numberOfLines={1}>{text ?? buit}</Text>
        {!(text && onClear) && <Icon name={esHora ? 'clock' : 'calendar-dots'} size={20} color={text ? colors.primary[600] : colors.gray[500]} />}
      </Tap>
      {/* Germana de la caixa, no filla: un botó no en pot contindre un altre */}
      {!!text && onClear && <Tap style={styles.creu} onPress={onClear} accessibilityLabel={`${t('common.esborra')} ${label ?? ''}`.trim()}><Icon name="x" size={18} color={colors.gray[500]} /></Tap>}
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
      <Full visible={obert} onClose={() => setObert(false)} title={label?.replace(/\s*[*(].*$/, '') || buit}>
        {/* Es munta en obrir: comença sempre des del valor actual */}
        {obert && (esHora
          ? <Rellotge valor={value} onTria={d => { onChange(d); setObert(false) }} />
          : <Calendari valor={value} min={minimumDate} max={maximumDate} onTria={d => { onChange(d); setObert(false) }} />)}
      </Full>
    </View>
  )
}

function Calendari({ valor, min, max, onTria }: { valor: Date | null; min?: Date; max?: Date; onTria: (d: Date) => void }) {
  const { t } = useTranslation()
  const avui = new Date()
  const inici = valor ?? (min && min > avui ? min : max && max < avui ? max : avui)
  const [vista, setVista] = useState({ a: inici.getFullYear(), m: inici.getMonth() })
  const [mesos, setMesos] = useState(false)
  const { a, m } = vista
  const mou = (n: number) => { const d = new Date(a, m + n, 1); setVista({ a: d.getFullYear(), m: d.getMonth() }) }

  const minim = min && diaLocal(min), maxim = max && diaLocal(max)
  const triat = valor && diaLocal(valor), hui = diaLocal(avui)
  const forats = (new Date(a, m, 1).getDay() + 6) % 7 // la setmana comença en dilluns
  const total = new Date(a, m + 1, 0).getDate()
  const caselles = [...Array(forats).fill(0), ...Array.from({ length: total }, (_, i) => i + 1)]
  while (caselles.length < 42) caselles.push(0)
  const fora = (iso: string) => (!!minim && iso < minim) || (!!maxim && iso > maxim)

  return (
    <View>
      <View style={styles.cap}>
        <IconButton icon="caret-left" label={t('data.abans')} color={colors.primary[600]} onPress={() => mou(mesos ? -12 : -1)} />
        <Tap style={styles.mes} onPress={() => setMesos(!mesos)} accessibilityLabel={t('data.triaMes')}>
          <Text style={styles.mesText}>{mesos ? a : majuscula(new Date(a, m, 1).toLocaleDateString(idiomaData(), { month: 'long', year: 'numeric' }))}</Text>
          <Icon name={mesos ? 'caret-up' : 'caret-down'} size={16} color={colors.gold[700]} />
        </Tap>
        <IconButton icon="caret-right" label={t('data.despres')} color={colors.primary[600]} onPress={() => mou(mesos ? 12 : 1)} />
      </View>

      {mesos ? (
        <View style={styles.graella}>
          {Array.from({ length: 12 }, (_, i) => (
            <Tap key={i} style={[styles.casellaMes, i === m && styles.triat]} onPress={() => { setVista({ a, m: i }); setMesos(false) }}>
              <Text style={[styles.mesNom, i === m && styles.triatText]}>{majuscula(new Date(a, i, 1).toLocaleDateString(idiomaData(), { month: 'long' }).replace(/^(de |d['’])/, ''))}</Text>
            </Tap>
          ))}
        </View>
      ) : (
        <>
          <View style={styles.graella}>
            {Array.from({ length: 7 }, (_, i) => (
              <View key={i} style={styles.columna}>
                <Text style={[styles.setmana, i > 4 && { color: colors.gold[700] }]}>{new Date(2024, 0, i + 1).toLocaleDateString(idiomaData(), { weekday: 'short' }).slice(0, 2)}</Text>
              </View>
            ))}
          </View>
          <View style={styles.graella}>
            {caselles.map((d, i) => {
              if (!d) return <View key={i} style={styles.casella} />
              const data = dia(a, m, d), iso = diaLocal(data)
              const es = iso === triat, no = fora(iso)
              return (
                <Tap key={i} style={styles.casella} disabled={no} onPress={() => onTria(data)} accessibilityState={{ selected: es, disabled: no }}
                  accessibilityLabel={data.toLocaleDateString(idiomaData(), { day: 'numeric', month: 'long', year: 'numeric' })}>
                  <View style={[styles.dia, iso === hui && styles.hui, es && styles.triat]}>
                    <Text style={[styles.diaText, no && { color: colors.gray[300] }, es && styles.triatText]}>{d}</Text>
                  </View>
                </Tap>
              )
            })}
          </View>
          {!fora(hui) && <Button variant="secondary" label={t('temps.avui')} onPress={() => onTria(dia(avui.getFullYear(), avui.getMonth(), avui.getDate()))} />}
        </>
      )}
    </View>
  )
}

function Rellotge({ valor, onTria }: { valor: Date | null; onTria: (d: Date) => void }) {
  const { t } = useTranslation()
  const [h, setH] = useState(valor?.getHours() ?? 20)
  const [m, setM] = useState(valor?.getMinutes() ?? 0)
  const fila = (nums: number[], actual: number, tria: (n: number) => void, que: string) => (
    <View style={styles.graella}>
      {nums.map(n => (
        <Tap key={n} style={styles.casellaHora} onPress={() => tria(n)} accessibilityLabel={`${que} ${dos(n)}`} accessibilityState={{ selected: n === actual }}>
          <View style={[styles.hora, n === actual && styles.triat]}><Text style={[styles.diaText, n === actual && styles.triatText]}>{dos(n)}</Text></View>
        </Tap>
      ))}
    </View>
  )
  return (
    <View style={{ gap: spacing[2] }}>
      <Text style={styles.gran}>{dos(h)}:{dos(m)}</Text>
      <Text style={styles.label}>{t('data.hora')}</Text>
      {fila(HORES, h, setH, t('data.hora'))}
      <Text style={styles.label}>{t('data.minuts')}</Text>
      {fila(MINUTS, m, setM, t('data.minuts'))}
      <Button size="lg" label={t('common.done')} style={{ marginTop: spacing[2] }}
        onPress={() => { const d = new Date(valor ?? Date.now()); d.setHours(h, m, 0, 0); onTria(d) }} />
    </View>
  )
}

const styles = StyleSheet.create({
  camp:        { gap: 6 },
  label:       { ...typography.label, color: colors.gray[700] },
  caixa:       { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[2], borderWidth: 1.5, borderColor: colors.gray[200], borderRadius: radius.sm, backgroundColor: colors.white, paddingHorizontal: 14 },
  creu:        { position: 'absolute', right: 0, top: 0, bottom: 0, width: 44, alignItems: 'center', justifyContent: 'center' },
  caixaOberta: { borderColor: colors.primary[600] },
  caixaError:  { borderColor: colors.danger[500] },
  valor:       { fontSize: 15, color: colors.gray[900], flex: 1 },
  buit:        { color: colors.gray[400] },
  error:       { fontSize: 12, color: colors.danger[500] },
  cap:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing[2] },
  mes:         { flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 44, paddingHorizontal: spacing[3] },
  mesText:     { ...typography.h3, color: colors.primary[700] },
  graella:     { flexDirection: 'row', flexWrap: 'wrap' },
  columna:     { width: `${100 / 7}%`, alignItems: 'center', paddingBottom: spacing[1] },
  setmana:     { ...typography.caption, fontWeight: '600', color: colors.gray[500] },
  casella:     { width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' },
  dia:         { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  hui:         { borderWidth: 1.5, borderColor: colors.gold[500] },
  diaText:     { fontSize: 16, color: colors.gray[900] },
  triat:       { backgroundColor: colors.primary[600] },
  triatText:   { color: colors.white, fontWeight: '700' },
  casellaMes:  { width: `${100 / 3}%`, height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  mesNom:      { ...typography.body, color: colors.gray[800] },
  casellaHora: { width: `${100 / 6}%`, height: 46, alignItems: 'center', justifyContent: 'center' },
  hora:        { width: 48, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  gran:        { fontFamily: fonts.titol, fontSize: 48, lineHeight: 58, color: colors.primary[600], textAlign: 'center' },
})
