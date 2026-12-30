import { Alert } from 'react-native'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/stores/auth'
import { useCollaStore } from '@/stores/colla'

/** Obri el formulari de crear colla; si ja s'és al màxim, ho diu abans d'omplir res. */
export function useNovaColla() {
  const router = useRouter()
  const { t } = useTranslation()
  return () => {
    const max = useAuthStore.getState().profile?.max_colles ?? 2
    if (useCollaStore.getState().colles.length >= max) Alert.alert(t('selector.max', { count: max }), t('selector.max.sub'))
    else router.push('/(auth)/onboarding/create' as any)
  }
}
