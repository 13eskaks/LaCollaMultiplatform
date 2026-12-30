import { View, ScrollView, StyleSheet, ActivityIndicator, Alert } from 'react-native'
import { useAlEntrar } from '@/lib/dades'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState, useEffect } from 'react'
import { useDataCache } from '@/stores/dataCache'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { getUsuari, supabase } from '@/lib/supabase'
import { useCollaStore } from '@/stores/colla'
import { colors, typography, spacing, radius, surfaces } from '@/theme'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import type { SavedBlock } from '@/components/ui/RichBody'
import { TextTitol } from '@/components/ui/Emoji'
import { Text } from '@/components/ui/Text'
import { Tap } from '@/components/ui/Tap'
import { Icon } from '@/components/ui/Icon'
import { tempsRelatiu } from '@/lib/temps'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { Fab } from '@/components/ui/Fab'

export default function AnuncisScreen() {
  const { id: collaId } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { t } = useTranslation()
  const { isComissioActiva } = useCollaStore()
  const dc = useDataCache()
  const [anuncis, setAnuncis] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)

  // Hydrate from persistent cache immediately on mount
  useEffect(() => {
    const cached = dc.get<{ anuncis: any[]; userId: string | null }>(`anuncis_${collaId}`)
    if (cached?.anuncis?.length) { setAnuncis(cached.anuncis); setUserId(cached.userId ?? null); setLoading(false) }
  }, [collaId])

  useAlEntrar(() => { loadAnuncis() }, [collaId])

  async function loadAnuncis() {
    const CK = `anuncis_${collaId}`
    if (!dc.get(CK)) setLoading(true)
    const [{ data }, { data: { user } }] = await Promise.all([
      supabase.from('anuncis')
        .select('*, profiles(nom)')
        .eq('colla_id', collaId)
        .order('fixat', { ascending: false })
        .order('created_at', { ascending: false }),
      getUsuari(),
    ])
    const list = data ?? []
    setAnuncis(list)
    setUserId(user?.id ?? null)
    dc.put(CK, { anuncis: list, userId: user?.id ?? null })
    setLoading(false)
  }

  async function handleDelete(a: any) {
    Alert.alert(t('anuncis.delete.title'), t('anuncis.delete.confirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: async () => {
        await supabase.from('anuncis').delete().eq('id', a.id)
        setAnuncis(prev => prev.filter(x => x.id !== a.id))
        dc.bust(`anuncis_${collaId}`)
      }},
    ])
  }

  function canManage(a: any) {
    return isComissioActiva() || a.autor_id === userId
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title={t('anuncis.title')} />

      {loading ? (
        <ActivityIndicator color={colors.primary[600]} style={styles.loader} />
      ) : anuncis.length === 0 ? (
        <EmptyState icon="megaphone" title={t('anuncis.empty.title')} subtitle={t('anuncis.empty.sub')} />
      ) : (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {anuncis.map(a => (
            <Tap
              key={a.id}
              style={styles.card}
              onPress={() => router.push(`/colla/${collaId}/anuncis/${a.id}` as any)}
              activeOpacity={0.8}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.autor}>{a.profiles?.nom ?? t('anuncis.anon')}</Text>
                {a.fixat && <Badge label={t('anuncis.pinned')} variant="primary" size="sm" />}
                <Text style={styles.time}>{tempsRelatiu(a.created_at)}</Text>
                {canManage(a) && (
                  <Tap style={styles.iconBtn} onPress={e => { e.stopPropagation?.(); router.push(`/colla/${collaId}/anuncis/create?anunciId=${a.id}` as any) }}>
                    <Icon name="pencil-simple" size={15} color={colors.gray[400]} />
                  </Tap>
                )}
                {canManage(a) && (
                  <Tap style={styles.iconBtn} onPress={e => { e.stopPropagation?.(); handleDelete(a) }}>
                    <Icon name="trash" size={15} color={colors.gray[400]} />
                  </Tap>
                )}
              </View>
              {a.titol ? <TextTitol style={styles.titol}>{a.titol}</TextTitol> : null}
              {a.cos_blocks
                ? <Text style={styles.cos} numberOfLines={3}>
                    {(a.cos_blocks as SavedBlock[]).filter(b => b.type === 'text').map(b => (b as any).content).join(' ')}
                  </Text>
                : <Text style={styles.cos} numberOfLines={3}>{a.cos}</Text>
              }
              <Text style={styles.llegirMes}>{t('anuncis.readMore')}</Text>
            </Tap>
          ))}
          <View style={{ height: spacing[8] }} />
        </ScrollView>
      )}

      {isComissioActiva() && (
        <Fab label={t('common.create')} onPress={() => router.push(`/colla/${collaId}/anuncis/create` as any)} />
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:       { flex: 1, backgroundColor: colors.gray[50] },
  header:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.screenH, paddingVertical: spacing[4], backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  backText:   { fontSize: 22, color: colors.primary[600], width: 36, lineHeight: 26 },
  title:      { ...typography.h3, color: colors.gray[900] },
  loader:     { flex: 1 },
  list:       { padding: spacing.screenH, gap: spacing[3] },
  card:       { backgroundColor: colors.white, borderRadius: radius.md, padding: spacing[4], gap: spacing[2], ...surfaces.card },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  autor:      { ...typography.label, color: colors.gray[700], fontWeight: '700' },
  time:       { ...typography.caption, color: colors.gray[400], marginLeft: 'auto' },
  titol:      { ...typography.h3, color: colors.gray[900] },
  cos:        { ...typography.body, color: colors.gray[600], lineHeight: 21 },
  llegirMes:  { ...typography.bodySm, color: colors.primary[600], fontWeight: '600', marginTop: spacing[1] },
  iconBtn:    { padding: 5 },
})
