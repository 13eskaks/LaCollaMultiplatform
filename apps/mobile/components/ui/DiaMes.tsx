import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { textAniversari } from '@/lib/aniversaris'
import { idiomaData } from '@/lib/temps'
import { colors, radius, spacing, typography } from '@/theme'
import { Button } from './Button'
import { Full } from './Full'
import { Emoji } from './Emoji'
import { Icon } from './Icon'
import { Tap } from './Tap'
import { Text } from './Text'

const dos = (n: number) => String(n).padStart(2, '0')
const MESOS = Array.from({ length: 12 }, (_, i) => i)

/** Aniversari: dia i mes, mai l'any. */
export function DiaMes({ label, valor, onChange, obertDEntrada = false }: { label: string; valor: string | null; onChange: (v: string | null) => void; obertDEntrada?: boolean }) {
  const { t } = useTranslation()
  const [obert, setObert] = useState(obertDEntrada)
  const [mes, setMes] = useState<number | null>(valor ? Number(valor.slice(0, 2)) - 1 : null)
  const [dia, setDia] = useState<number | null>(valor ? Number(valor.slice(3)) : null)
  const dies = mes === null ? 31 : new Date(2024, mes + 1, 0).getDate() // de traspàs: el 29 de febrer existix
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <Tap style={styles.caixa} onPress={() => setObert(true)} accessibilityLabel={`${label} ${valor ? textAniversari(valor) : t('aniversari.tria')}`}>
          <Emoji e="🎂" size={28} />
          <Text style={[styles.valor, !valor && { color: colors.gray[500] }]}>{valor ? textAniversari(valor) : t('aniversari.tria')}</Text>
        </Tap>
        {!!valor && <Tap style={styles.creu} accessibilityLabel={`${t('common.esborra')} ${label}`} onPress={() => { onChange(null); setMes(null); setDia(null) }}><Icon name="x" size={18} color={colors.gray[500]} /></Tap>}
      </View>
      <Text style={styles.sub}>{t('aniversari.sub')}</Text>
      <Full visible={obert} onClose={() => setObert(false)} title={t('aniversari.quan')}
        peu={<Button size="lg" label={mes !== null && dia !== null && dia <= dies ? t('aniversari.guarda', { dia: textAniversari(`${dos(mes + 1)}-${dos(dia)}`) }) : t('aniversari.falta')} disabled={mes === null || dia === null || dia > dies} onPress={() => { onChange(`${dos(mes! + 1)}-${dos(dia!)}`); setObert(false) }} />}>
        <View style={styles.graella}>
          {MESOS.map(m => (
            <Tap key={m} style={[styles.mes, m === mes && styles.triat]} onPress={() => setMes(m)} accessibilityRole="radio" accessibilityState={{ checked: m === mes }}>
              <Text style={[styles.mesText, m === mes && { color: colors.white }]}>{new Date(2024, m, 1).toLocaleDateString(idiomaData(), { month: 'long' })}</Text>
            </Tap>
          ))}
        </View>
        <View style={styles.graella}>
          {Array.from({ length: dies }, (_, i) => i + 1).map(d => (
            <Tap key={d} style={[styles.dia, d === dia && styles.triat]} onPress={() => setDia(d)} accessibilityRole="radio" accessibilityState={{ checked: d === dia }}>
              <Text style={[styles.diaText, d === dia && { color: colors.white, fontWeight: '700' }]}>{d}</Text>
            </Tap>
          ))}
        </View>
      </Full>
    </View>
  )
}

const styles = StyleSheet.create({
  label:   { ...typography.label, color: colors.gray[700] },
  caixa:   { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: spacing[3], borderWidth: 1.5, borderColor: colors.gray[200], borderRadius: radius.md, paddingHorizontal: 14 },
  valor:   { fontSize: 16, lineHeight: 22, color: colors.gray[900], flex: 1 },
  creu:    { position: 'absolute', right: 0, top: 0, bottom: 0, width: 48, alignItems: 'center', justifyContent: 'center' },
  sub:     { ...typography.bodySm, color: colors.gray[500] },
  graella: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  mes:     { flexBasis: '31%', flexGrow: 1, minHeight: 44, borderRadius: radius.md, backgroundColor: colors.gray[50], alignItems: 'center', justifyContent: 'center' },
  mesText: { ...typography.body, color: colors.gray[800] },
  dia:     { width: '12.6%', aspectRatio: 1, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  diaText: { fontSize: 16, lineHeight: 22, color: colors.gray[800] },
  triat:   { backgroundColor: colors.primary[600] },
})
