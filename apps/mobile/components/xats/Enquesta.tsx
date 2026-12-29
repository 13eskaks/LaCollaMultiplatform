import { useState } from 'react'
import { StyleSheet, Switch, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { colors, radius, spacing, typography } from '@/theme'
import type { Missatge } from '@/stores/xats'
import { Button, IconButton } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

export interface DadesEnquesta { opcions: string[]; multi: boolean; vots: Record<string, { n: string; o: number[] }> }

export function Enquesta({ m, meu, jo, onVota, onQui }: { m: Missatge; meu: boolean; jo?: string; onVota: (m: Missatge, opcions: number[]) => void; onQui: (m: Missatge) => void }) {
  const { t } = useTranslation()
  const { opcions, multi, vots } = m.enquesta!
  const votants = Object.values(vots)
  const meus = (jo && vots[jo]?.o) || []
  const tinta = meu ? colors.white : colors.gray[900], suau = meu ? colors.primary[100] : colors.gray[500]
  const maxim = Math.max(...opcions.map((_, i) => votants.filter(v => v.o.includes(i)).length))
  return (
    <View style={styles.enquesta}>
      <Text style={[styles.pregunta, { color: tinta }]}>{m.text}</Text>
      <Text style={[styles.menut, { color: suau }]}>{t(multi ? 'enquesta.multi' : 'enquesta.una')}</Text>
      {opcions.map((o, i) => {
        const n = votants.filter(v => v.o.includes(i)).length, triada = meus.includes(i)
        return (
          <Tap key={i} style={styles.opcio} disabled={!!m.estat} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: triada }} accessibilityLabel={`${o}, ${t('enquesta.vots', { count: n })}`}
            onPress={() => onVota(m, triada ? meus.filter(x => x !== i) : multi ? [...meus, i] : [i])}>
            <View style={styles.fila}>
              <View style={[styles.marca, { borderRadius: multi ? 5 : 11, borderColor: triada ? colors.gold[500] : suau }, triada && { backgroundColor: colors.gold[500] }]}>
                {triada && <Icon name="check" size={13} color={colors.gray[900]} />}
              </View>
              <Text style={[styles.text, { color: tinta }]}>{o}</Text>
              <Text style={[styles.text, { color: tinta, flex: 0, fontWeight: '600' }]}>{n}</Text>
            </View>
            <View style={[styles.barra, { backgroundColor: meu ? colors.primary[700] : colors.gray[200] }]}>
              <View style={{ width: `${votants.length ? (n / votants.length) * 100 : 0}%`, height: 6, borderRadius: 3, backgroundColor: n && n === maxim ? colors.gold[500] : meu ? colors.primary[300] : colors.primary[400] }} />
            </View>
          </Tap>
        )
      })}
      <Tap disabled={!votants.length} onPress={() => onQui(m)} style={styles.qui}>
        <Text style={[styles.menut, { color: suau, fontWeight: '600' }]}>{votants.length ? `${t('enquesta.vots', { count: votants.length })} · ${t('enquesta.qui')}` : t('enquesta.cap')}</Text>
      </Tap>
    </View>
  )
}

export function QuiHaVotat({ enquesta }: { enquesta: DadesEnquesta }) {
  const vots = Object.values(enquesta.vots)
  return (
    <>
      {enquesta.opcions.map((o, i) => {
        const qui = vots.filter(v => v.o.includes(i)).map(v => v.n)
        return (
          <View key={i} style={{ gap: 2 }}>
            <Text style={styles.quiOpcio}>{o} · {qui.length}</Text>
            <Text style={styles.quiNoms}>{qui.join(', ') || '–'}</Text>
          </View>
        )
      })}
    </>
  )
}

export function FormEnquesta({ onCrea }: { onCrea: (pregunta: string, enquesta: DadesEnquesta) => void }) {
  const { t } = useTranslation()
  const [pregunta, setPregunta] = useState('')
  const [opcions, setOpcions] = useState(['', ''])
  const [multi, setMulti] = useState(false)
  const bones = [...new Set(opcions.map(o => o.trim()).filter(Boolean))]
  // Sempre queda un buit al final per a l'opció següent
  const canvia = (i: number, v: string) => setOpcions(os => {
    const n = os.map((o, k) => (k === i ? v : o))
    return n[n.length - 1].trim() && n.length < 12 ? [...n, ''] : n
  })
  return (
    <>
      <Input label={t('enquesta.pregunta')} value={pregunta} onChangeText={setPregunta} maxLength={200} autoFocus placeholder={t('enquesta.pregunta.ph')} />
      <View style={{ gap: spacing[2] }}>
        <Text style={styles.etiqueta}>{t('enquesta.opcions')}</Text>
        {opcions.map((o, i) => (
          <View key={i} style={styles.fila}>
            <View style={{ flex: 1 }}><Input value={o} onChangeText={v => canvia(i, v)} maxLength={100} placeholder={t('enquesta.opcio', { n: i + 1 })} accessibilityLabel={t('enquesta.opcio', { n: i + 1 })} /></View>
            {opcions.length > 2 && !!o && <IconButton icon="x" size={18} label={t('enquesta.lleva', { n: i + 1 })} onPress={() => setOpcions(os => os.filter((_, k) => k !== i))} />}
          </View>
        ))}
      </View>
      <View style={styles.fila}>
        <Text style={[styles.text, { color: colors.gray[800] }]}>{t('enquesta.permetMulti')}</Text>
        <Switch value={multi} onValueChange={setMulti} trackColor={{ true: colors.primary[600], false: colors.gray[300] }} thumbColor={colors.white} accessibilityLabel={t('enquesta.permetMulti')} />
      </View>
      <Button size="lg" label={t('enquesta.envia')} disabled={!pregunta.trim() || bones.length < 2} onPress={() => onCrea(pregunta.trim(), { opcions: bones, multi, vots: {} })} />
    </>
  )
}

const styles = StyleSheet.create({
  enquesta:  { width: 264, padding: 12, paddingBottom: 0, gap: spacing[2] },
  pregunta:  { fontSize: 17, lineHeight: 23, fontWeight: '600' },
  menut:     { fontSize: 13, lineHeight: 18 },
  opcio:     { minHeight: 44, justifyContent: 'center', gap: 6 },
  fila:      { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  marca:     { width: 22, height: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  text:      { fontSize: 16, lineHeight: 21, flex: 1 },
  barra:     { height: 6, borderRadius: 3, marginLeft: 30 },
  qui:       { minHeight: 32, justifyContent: 'center' },
  quiOpcio:  { ...typography.body, fontWeight: '600', color: colors.gray[900] },
  quiNoms:   { ...typography.body, color: colors.gray[600] },
  etiqueta:  { ...typography.label, color: colors.gray[700], borderRadius: radius.xs },
})
