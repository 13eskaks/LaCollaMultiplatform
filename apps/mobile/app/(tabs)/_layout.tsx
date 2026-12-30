import { useEffect } from 'react'
import { AppState, StyleSheet, View } from 'react-native'
import { Tabs, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { avisaCanvi, useVersio } from '@/lib/dades'
import { uuid } from '@/lib/uuid'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { useCollaStore } from '@/stores/colla'
import { totalNoLlegits, useXats } from '@/stores/xats'
import { colors, fonts } from '@/theme'
import { Comptador } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { Icon, type IconName } from '@/components/ui/Icon'

const PESTANYES: { name: string; icon: IconName; titol: string }[] = [
  { name: 'index',  icon: 'house',         titol: 'tabs.home' },
  { name: 'agenda', icon: 'calendar-dots', titol: 'tabs.agenda' },
  { name: 'xats',   icon: 'chats-circle',  titol: 'tabs.xats' },
  { name: 'colla',  icon: 'users-three',   titol: 'tabs.colla' },
  { name: 'perfil', icon: 'user',          titol: 'tabs.perfil' },
]

const TAULES = ['events', 'event_rsvp', 'anuncis', 'votacions', 'colla_membres', 'grups', 'grup_membres', 'xats', 'forum_fils', 'quotes', 'despeses_compartides', 'liquidacions_tricount', 'regals', 'event_passos']

/** Una única subscripció per a tota l'app: manté la llista de xats i els avisos al dia. */
function useXatsAlDia(collaId: string | undefined, userId: string | undefined) {
  useEffect(() => {
    if (!userId) return
    const carrega = () => useXats.getState().carrega(collaId ?? null)
    carrega()
    const canvis = useVersio.subscribe(() => { carrega(); useCollaStore.getState().loadColles() })
    let espera: ReturnType<typeof setTimeout> | undefined
    // Nom únic: amb el mateix nom, Supabase torna el canal que ja hi havia i peta en afegir-li res
    const nom = uuid()
    const canal = supabase.channel(`xats-totals-${nom}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'xat_missatges' }, () => {
        clearTimeout(espera)
        espera = setTimeout(carrega, 600) // una ràfega de missatges = una sola petició
      })
      .subscribe()
    // El que canvien els altres. La base de dades només envia el que cadascú pot veure.
    const altres = TAULES.reduce((c, table) => c.on('postgres_changes', { event: '*', schema: 'public', table }, avisaCanvi), supabase.channel(`canvis-${nom}`)).subscribe()
    const app = AppState.addEventListener('change', estat => { if (estat === 'active') carrega() })
    return () => { clearTimeout(espera); canvis(); supabase.removeChannel(altres); supabase.removeChannel(canal); app.remove() }
  }, [collaId, userId])
}

export default function TabsLayout() {
  const router = useRouter()
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const { colles, loading, error, collaActiva, loadColles } = useCollaStore()
  const avisos = useXats(totalNoLlegits)
  const userId = useAuthStore(s => s.session?.user.id)

  useXatsAlDia(collaActiva?.id, userId)

  const senseColla = !loading && !error && colles.length === 0
  useEffect(() => { if (senseColla) router.replace('/(auth)/onboarding') }, [senseColla])

  if (error) {
    return (
      <View style={styles.error}>
        <EmptyState icon="warning" title={t('error.connexio')} subtitle={t('error.connexio.sub')} actionLabel={t('error.reintenta')} onAction={loadColles} />
      </View>
    )
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: colors.white, borderTopColor: colors.gray[200], height: 66 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 6 },
        tabBarActiveTintColor: colors.primary[600],
        tabBarInactiveTintColor: colors.gray[400],
        tabBarLabelStyle: { fontSize: 12, lineHeight: 16, fontFamily: fonts.semibold },
        tabBarHideOnKeyboard: true,
      }}
    >
      {PESTANYES.map(p => (
        <Tabs.Screen key={p.name} name={p.name} options={{
          title: t(p.titol),
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.icona}>
              {focused && <View style={styles.marca} />}
              <Icon name={p.icon} size={26} color={color} />
              {p.name === 'xats' && avisos > 0 && <View style={styles.avisos}><Comptador n={avisos} /></View>}
            </View>
          ),
        }} />
      ))}
    </Tabs>
  )
}

const styles = StyleSheet.create({
  error:  { flex: 1, justifyContent: 'center', backgroundColor: colors.white },
  icona:  { width: 44, alignItems: 'center' },
  marca:  { position: 'absolute', top: -7, width: 28, height: 3, backgroundColor: colors.gold[500] },
  avisos: { position: 'absolute', top: -5, left: 24 },
})
