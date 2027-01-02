import { ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/stores/auth'
import { colors, spacing, typography } from '@/theme'
import { Explora } from '@/components/Explora'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

/** Qui encara no té colla: crear-ne una o buscar la seua. */
export default function OnboardingIndexScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const { profile, signOut } = useAuthStore()
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: spacing[10] }}>
        <View style={styles.cap}>
          <Tap style={styles.ix} onPress={signOut}><Text style={styles.ixText}>{t('explora.ix')}</Text></Tap>
          <Text style={styles.titol} accessibilityRole="header">{t('explora.hola', { nom: profile?.nom ?? '' }).replace(/, $/, '')}</Text>
          <Text style={styles.sub}>{t('explora.hola.sub')}</Text>
        </View>
        <Explora creaDalt onCrea={() => router.push('/(auth)/onboarding/create')} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: colors.gray[50] },
  cap:    { paddingHorizontal: spacing.screenH, paddingTop: spacing[3], paddingBottom: spacing[5], gap: spacing[1] },
  ix:     { alignSelf: 'flex-end', minHeight: 40, justifyContent: 'center' },
  ixText: { ...typography.bodySm, color: colors.gray[500] },
  titol:  { ...typography.display, color: colors.gray[900] },
  sub:    { ...typography.bodyLg, color: colors.gray[500] },
})
