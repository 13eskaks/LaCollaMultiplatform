import { obriEnllacCorreu, pendentDelCorreu } from '@/lib/enllacCorreu'
import { useEffect, useState } from 'react'
import { Alert } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { Stack, useRouter, useSegments } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { useFonts } from 'expo-font'
import { Gloock_400Regular } from '@expo-google-fonts/gloock/400Regular'
import { HankenGrotesk_400Regular } from '@expo-google-fonts/hanken-grotesk/400Regular'
import { HankenGrotesk_500Medium } from '@expo-google-fonts/hanken-grotesk/500Medium'
import { HankenGrotesk_600SemiBold } from '@expo-google-fonts/hanken-grotesk/600SemiBold'
import { HankenGrotesk_700Bold } from '@expo-google-fonts/hanken-grotesk/700Bold'
import { I18nextProvider } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { registerForPushNotifications, useNotificationNavigation } from '@/lib/notifications'
import { useAuthStore } from '@/stores/auth'
import { useCollaStore } from '@/stores/colla'
import { useDataCache } from '@/stores/dataCache'
import '@/lib/enrere'
import { InstalaAvis } from '@/components/InstalaAvis'
import { Avisos } from '@/components/ui/Avisos'
import { Retall } from '@/components/ui/Retall'
import i18n, { loadStoredLanguage } from '@/lib/i18n'
import { colors } from '@/theme'

SplashScreen.preventAutoHideAsync().catch(() => {})

const MODALS = [
  'colla/[id]/landing', 'colla/[id]/landing-editor', 'colla/[id]/invitar',
  'colla/[id]/anuncis/create', 'colla/[id]/tricount/nova', 'colla/[id]/votacions/create',
  'event/create', 'forum/create', 'grup/create',
  'perfil/edit', 'perfil/premium-individual', 'perfil/password',
]

export default function RootLayout() {
  const router = useRouter()
  const segments = useSegments() as string[]
  const { session, setSession, loadProfile, loading } = useAuthStore()
  const loadColles = useCollaStore(s => s.loadColles)
  const [preparat, setPreparat] = useState(false)
  const [lletres, errorLletres] = useFonts({
    Gloock_400Regular, HankenGrotesk_400Regular, HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold, HankenGrotesk_700Bold,
  })
  const userId = session?.user.id

  useNotificationNavigation(router)

  useEffect(() => {
    Promise.allSettled([loadStoredLanguage(), useDataCache.getState().hydrate(), obriEnllacCorreu()]).then(() => setPreparat(true))
    // Ací dins no es pot cridar a supabase: onAuthStateChange té el pany de la sessió
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nova) => setSession(nova))
    return () => subscription.unsubscribe()
  }, [])

  const llest = preparat && !loading && (lletres || !!errorLletres)

  // Només quan canvia l'usuari, no cada vegada que es renova el token
  useEffect(() => {
    if (!preparat || !userId) return
    loadProfile()
    loadColles()
    registerForPushNotifications()
  }, [preparat, userId])

  useEffect(() => { if (llest) SplashScreen.hideAsync().catch(() => {}) }, [llest])

  useEffect(() => {
    if (!llest) return
    const enAuth = segments[0] === '(auth)'
    const enAlta = enAuth && segments[1] === 'onboarding'
    const enIdioma = enAuth && segments[1] === 'language'
    const publica = (segments[0] === 'colla' && (!segments[2] || segments[2] === 'landing')) || (segments[0] === 'event' && segments[1] !== 'create')

    if (!session && (!enAuth || enAlta) && !publica) router.replace('/(auth)/welcome')
    else if (session && enAuth && !enAlta && !enIdioma) router.replace('/(tabs)' as any)
  }, [session, llest, segments])

  // Ha entrat per un enllaç del correu
  useEffect(() => {
    if (!llest) return
    const que = pendentDelCorreu()
    if (que === 'contrasenya') router.push('/perfil/password?nova=1' as any)
    if (que === 'caducat') {
      if (!session) router.push('/(auth)/login')
      Alert.alert(i18n.t('correu.caducat'), i18n.t('correu.caducat.sub'))
    }
  }, [llest])

  if (!llest) return null

  return (
    <I18nextProvider i18n={i18n}>
      <StatusBar style="dark" />
      <InstalaAvis />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.gray[50] } }}>
        {MODALS.map(name => <Stack.Screen key={name} name={name} options={{ presentation: 'modal' }} />)}
      </Stack>
      <Retall />
      <Avisos />
    </I18nextProvider>
  )
}
