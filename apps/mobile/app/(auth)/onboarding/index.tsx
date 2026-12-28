import { View, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuthStore } from '@/stores/auth'
import { colors, typography, spacing, radius } from '@/theme'
import { Text } from '@/components/ui/Text'
import { Tap } from '@/components/ui/Tap'
import { Icon } from '@/components/ui/Icon'

export default function OnboardingIndexScreen() {
  const router = useRouter()
  const { profile, signOut } = useAuthStore()

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <Tap style={styles.logout} onPress={signOut}>
          <Text style={styles.logoutText}>Tancar sessió</Text>
        </Tap>

        <View style={styles.header}>
          <Icon name="hand-waving" size={40} color={colors.primary[600]} />
          <Text style={styles.title}>
            Benvingut/da,{'\n'}
            <Text style={styles.name}>{profile?.nom ?? ''}!</Text>
          </Text>
          <Text style={styles.subtitle}>Forma part d'una colla o crea la teua pròpia</Text>
        </View>

        <View style={styles.options}>
          <Tap
            style={styles.card}
            onPress={() => router.push('/(auth)/onboarding/join')}
            activeOpacity={0.85}
          >
            <Icon name="magnifying-glass" size={36} color={colors.primary[600]} />
            <Text style={styles.cardTitle}>Unir-me a una colla</Text>
            <Text style={styles.cardDesc}>Busca la teua colla i sol·licita l'entrada</Text>
            <Icon name="arrow-right" size={20} color={colors.primary[600]} style={{ marginTop: spacing[2] }} />
          </Tap>

          <Tap
            style={[styles.card, styles.cardAccent]}
            onPress={() => router.push('/(auth)/onboarding/create')}
            activeOpacity={0.85}
          >
            <Icon name="sparkle" size={36} color={colors.gold[300]} />
            <Text style={[styles.cardTitle, styles.cardTitleAccent]}>Crear una colla nova</Text>
            <Text style={[styles.cardDesc, styles.cardDescAccent]}>Funda la teua pròpia colla</Text>
            <Icon name="arrow-right" size={20} color={colors.white} style={{ marginTop: spacing[2] }} />
          </Tap>
        </View>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:             { flex: 1, backgroundColor: colors.white },
  logout:           { position: 'absolute', top: spacing[4], right: spacing.screenH, zIndex: 10 },
  logoutText:       { color: colors.gray[400], fontSize: 13 },
  content:          { flex: 1, paddingHorizontal: spacing.screenH, justifyContent: 'center', gap: spacing[10] },
  header:           { gap: spacing[3] },
  wave:             { fontSize: 40 },
  title:            { ...typography.display, color: colors.gray[900] },
  name:             { color: colors.primary[600] },
  subtitle:         { ...typography.bodyLg, color: colors.gray[500] },
  options:          { gap: spacing[4] },
  card:             { padding: spacing[6], borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.gray[300], backgroundColor: colors.white, gap: spacing[2] },
  cardAccent:       { backgroundColor: colors.primary[600], borderColor: colors.primary[600] },
  cardIcon:         { fontSize: 36 },
  cardTitle:        { ...typography.h2, color: colors.gray[900] },
  cardTitleAccent:  { color: colors.white },
  cardDesc:         { ...typography.body, color: colors.gray[500] },
  cardDescAccent:   { color: 'rgba(255,255,255,0.8)' },
})
