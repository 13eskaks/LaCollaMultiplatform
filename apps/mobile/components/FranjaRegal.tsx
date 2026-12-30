import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useAlEntrar } from '@/lib/dades'
import { euros, pagaments, type Despesa, type Liquidacio } from '@/lib/deutes'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { colors, spacing, typography } from '@/theme'
import { Emoji } from '@/components/ui/Emoji'
import { Icon } from '@/components/ui/Icon'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

/** Dalt del xat secret: com va el regal, i l'entrada per a veure'l. */
export function FranjaRegal({ xatId }: { xatId: string }) {
  const { t } = useTranslation()
  const router = useRouter()
  const jo = useAuthStore(s => s.session?.user.id)
  const [estat, setEstat] = useState<{ text: string; dec?: boolean } | null>(null)
  useAlEntrar(async () => {
    const [{ data: regals }, { data: despesa }] = await Promise.all([
      supabase.from('regals').select('titol, triat').eq('xat_id', xatId),
      supabase.from('despeses_compartides').select('id, import, pagador_id, data, xat_id, parts:despesa_parts(user_id, pes)').eq('xat_id', xatId).maybeSingle(),
    ])
    if (!regals) return
    if (despesa) {
      const { data } = await supabase.from('liquidacions_tricount').select('pagador_id, receptor_id, import, despesa_id').eq('despesa_id', despesa.id)
      const falten = pagaments([despesa as Despesa], (data ?? []) as Liquidacio[]), meu = falten.find(p => p.from === jo)
      return setEstat(meu ? { text: t('regal.franja.dec', { import: euros(meu.amount) }), dec: true } : { text: falten.length ? t('regal.franja.falten', { count: falten.length }) : t('regal.franja.fet') })
    }
    const triat = regals.filter(r => r.triat)
    setEstat({ text: triat.length ? triat.map(r => r.titol).join(', ') : regals.length ? t('regal.franja.idees', { count: regals.length }) : t('regal.franja.cap') })
  }, [xatId])
  return (
    <Tap style={styles.franja} onPress={() => router.push(`/xat/regal/${xatId}` as any)} accessibilityLabel={`${t('regal')}: ${estat?.text ?? ''}`}>
      <Emoji e="🎁" size={34} />
      <View style={{ flex: 1 }}>
        <Text style={styles.titol}>{t('regal')}</Text>
        <Text style={[styles.sub, estat?.dec && { color: colors.danger[600], fontWeight: '600' }]} numberOfLines={1}>{estat?.text ?? ' '}</Text>
      </View>
      <Icon name="caret-right" size={18} color={colors.gold[700]} />
    </Tap>
  )
}
const styles = StyleSheet.create({
  franja: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 60, paddingHorizontal: spacing.screenH, backgroundColor: colors.gold[50], borderBottomWidth: 1, borderBottomColor: colors.gold[100] },
  titol:  { ...typography.body, fontWeight: '600', color: colors.gray[900] },
  sub:    { ...typography.bodySm, color: colors.gray[600] },
})
