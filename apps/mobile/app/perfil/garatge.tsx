import { useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useAlEntrar } from '@/lib/dades'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { colors, radius, spacing, surfaces, typography } from '@/theme'
import { Cotxe } from '@/components/ui/Cotxe'
import { EmptyState } from '@/components/ui/EmptyState'
import { CAMPS_GARATGE, FitxaCotxe, type CotxeDesat } from '@/components/ui/FitxaCotxe'
import { Icon } from '@/components/ui/Icon'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

export default function GaratgeScreen() {
  const { t } = useTranslation()
  const jo = useAuthStore(s => s.session?.user.id)
  const [cotxes, setCotxes] = useState<CotxeDesat[] | null>(null)
  const [obert, setObert] = useState<Partial<CotxeDesat> | null>(null)

  async function carrega() {
    if (!jo) return
    const { data } = await supabase.from('user_garatge').select(CAMPS_GARATGE).eq('user_id', jo).order('created_at', { ascending: false })
    if (data) setCotxes(data)
  }
  useAlEntrar(carrega, [jo])

  const nou = () => setObert({})

  return (
    <SafeAreaView style={styles.pantalla} edges={['top']}>
      <ScreenHeader title={t('garatge')} rightAction={{ icon: 'plus', label: t('garatge.afig'), onPress: nou }} />
      <ScrollView contentContainerStyle={styles.llista}>
        {!cotxes ? <ActivityIndicator color={colors.primary[600]} style={{ marginTop: spacing[8] }} />
          : cotxes.length === 0 ? <EmptyState icon="car-profile" title={t('garatge.buit')} subtitle={t('garatge.buit.sub')} actionLabel={t('garatge.afig')} onAction={nou} />
          : cotxes.map(c => (
            <Tap key={c.id} style={styles.cotxe} accessibilityLabel={t('garatge.editaEste', { nom: c.model || t('garatge.senseNom') })}
              onPress={() => setObert(c)}>
              <Cotxe color={c.color} tipus={c.tipus} places={c.places_totals} width={112} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.model}>{c.model || t('garatge.senseNom')}</Text>
                <Text style={styles.sub}>{t('garatge.places', { count: c.places_totals })}</Text>
              </View>
              <Icon name="pencil-simple" size={20} color={colors.primary[600]} />
            </Tap>
          ))}
      </ScrollView>

      <FitxaCotxe cotxe={obert} onClose={() => setObert(null)} onDesat={() => { setObert(null); carrega() }} />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.gray[50] },
  llista:   { padding: spacing.screenH, gap: spacing[3] },
  cotxe:    { flexDirection: 'row', alignItems: 'center', gap: spacing[4], backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing[4], ...surfaces.card },
  model:    { ...typography.bodyLg, fontWeight: '600', color: colors.gray[900] },
  sub:      { ...typography.body, color: colors.gray[500] },
})
