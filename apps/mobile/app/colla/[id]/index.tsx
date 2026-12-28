import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { colors } from '@/theme'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { SkeletonLlista } from '@/components/ui/Skeleton'

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i

/** Enllaços d'invitació (lacolla.app/colla/els-tramussos): del nom curt a la pàgina de la colla. */
export default function CollaEnllac() {
  const { id: param } = useLocalSearchParams<{ id: string }>()
  const { t } = useTranslation()
  const [id, setId] = useState<string | null>(ES_UUID.test(param) ? param : null)
  const [noHiEs, setNoHiEs] = useState(false)

  useEffect(() => {
    if (id) return
    supabase.from('colles').select('id').eq('slug', param).maybeSingle()
      .then(({ data }) => (data ? setId(data.id) : setNoHiEs(true)))
  }, [param])

  if (id) return <Redirect href={`/colla/${id}/landing` as any} />
  return (
    <SafeAreaView style={styles.pantalla} edges={['top']}>
      <ScreenHeader title="LaColla" />
      <View>{noHiEs ? <EmptyState icon="magnifying-glass" title={t('colla.noTrobada')} subtitle={t('colla.noTrobada.sub')} /> : <SkeletonLlista />}</View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({ pantalla: { flex: 1, backgroundColor: colors.white } })
