import { ScrollView, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useNovaColla } from '@/lib/novaColla'
import { colors, spacing } from '@/theme'
import { Explora } from '@/components/Explora'
import { ScreenHeader } from '@/components/ui/ScreenHeader'

export default function JoinCollaScreen() {
  const { t } = useTranslation()
  const nova = useNovaColla()
  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title={t('explora.titol')} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: spacing[4], paddingBottom: spacing[10] }}>
        <Explora creaDalt onCrea={nova} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.gray[50] } })
