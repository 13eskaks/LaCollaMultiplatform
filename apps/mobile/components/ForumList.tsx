import { useCallback, useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { tempsRelatiu } from '@/lib/temps'
import { useCollaStore } from '@/stores/colla'
import { useDataCache } from '@/stores/dataCache'
import { colors, radius, spacing, typography } from '@/theme'
import { Avatar } from '@/components/ui/Avatar'
import { EmptyState } from '@/components/ui/EmptyState'
import { Icon } from '@/components/ui/Icon'
import { IconText } from '@/components/ui/IconText'
import { SkeletonLlista } from '@/components/ui/Skeleton'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

/** Fils del fòrum: temes llargs, de la colla o de tota la comunitat. */
export function ForumList() {
  const router = useRouter()
  const { t } = useTranslation()
  const collaId = useCollaStore(s => s.collaActiva?.id)
  const [global, setGlobal] = useState(false)
  const [refrescant, setRefrescant] = useState(false)
  const clau = global ? 'forum_global' : `forum_${collaId}`
  const fils = useDataCache(s => s._d[clau]?.v) as any[] | undefined

  const carrega = useCallback(async () => {
    if (!global && !collaId) return
    const q = supabase.from('forum_fils').select('id, titol, fixat, updated_at, profiles(nom, avatar_url), forum_missatges(count)')
      .order('fixat', { ascending: false }).order('updated_at', { ascending: false }).limit(40)
    const { data } = await (global ? q.is('colla_id', null) : q.eq('colla_id', collaId!))
    if (data) useDataCache.getState().put(clau, data)
  }, [clau])

  useFocusEffect(useCallback(() => {
    carrega()
    if (global || !collaId) return
    const canal = supabase.channel(`forum-${collaId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'forum_fils', filter: `colla_id=eq.${collaId}` }, carrega)
      .subscribe()
    return () => { supabase.removeChannel(canal) }
  }, [carrega]))

  return (
    <FlatList
      data={fils ?? []}
      keyExtractor={f => f.id}
      contentContainerStyle={{ paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={refrescant} onRefresh={async () => { setRefrescant(true); await carrega(); setRefrescant(false) }} tintColor={colors.primary[600]} />}
      ListHeaderComponent={
        <View style={styles.filtres}>
          {[false, true].map(g => (
            <Tap key={String(g)} style={[styles.filtre, g === global && styles.filtreActiu]} onPress={() => setGlobal(g)} accessibilityState={{ selected: g === global }}>
              <Text style={[styles.filtreText, g === global && { color: colors.white }]}>{t(g ? 'xats.forum.global' : 'xats.forum.colla')}</Text>
            </Tap>
          ))}
        </View>
      }
      ListEmptyComponent={fils
        ? <EmptyState icon="chat-circle-text" title={t('forum.noThreads')} subtitle={t('xats.forum.buit')} actionLabel={t('xats.forum.nou')} onAction={() => router.push('/forum/create')} />
        : <SkeletonLlista />}
      renderItem={({ item: f }) => (
        <Tap style={styles.fil} onPress={() => router.push(`/forum/${f.id}` as any)}>
          <Avatar name={f.profiles?.nom} uri={f.profiles?.avatar_url} />
          <View style={styles.cos}>
            <Text style={styles.titol} numberOfLines={2}>{f.titol}</Text>
            <View style={styles.meta}>
              {f.fixat && <Icon name="push-pin" size={14} color={colors.gold[700]} />}
              <Text style={styles.metaText} numberOfLines={1}>{[f.profiles?.nom, tempsRelatiu(f.updated_at)].filter(Boolean).join(' · ')}</Text>
              <View style={{ flex: 1 }} />
              <IconText icon="chat-circle-text" style={styles.metaText}>{f.forum_missatges?.[0]?.count ?? 0}</IconText>
            </View>
          </View>
        </Tap>
      )}
    />
  )
}

const styles = StyleSheet.create({
  filtres:     { flexDirection: 'row', gap: spacing[2], paddingHorizontal: spacing.screenH, paddingVertical: spacing[3] },
  filtre:      { borderWidth: 1, borderColor: colors.gray[200], borderRadius: radius.xs, paddingHorizontal: 14, minHeight: 36, justifyContent: 'center' },
  filtreActiu: { backgroundColor: colors.primary[600], borderColor: colors.primary[600] },
  filtreText:  { ...typography.label, color: colors.gray[600] },
  fil:         { flexDirection: 'row', gap: spacing[3], paddingHorizontal: spacing.screenH, paddingTop: spacing[3] },
  cos:         { flex: 1, gap: 4, paddingBottom: spacing[3], borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  titol:       { ...typography.h3, color: colors.gray[900] },
  meta:        { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText:    { ...typography.bodySm, color: colors.gray[500] },
})
