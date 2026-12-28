import { useState, useEffect, useCallback } from 'react'
import { View, FlatList, StyleSheet, ActivityIndicator } from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getUsuari, supabase } from '@/lib/supabase'
import { colors, typography, spacing, radius, surfaces } from '@/theme'
import { Input } from '@/components/ui/Input'
import { Avatar } from '@/components/ui/Avatar'
import { EmptyState } from '@/components/ui/EmptyState'
import { Text } from '@/components/ui/Text'
import { Tap } from '@/components/ui/Tap'
import { IconText } from '@/components/ui/IconText'

export default function JoinCollaScreen() {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [colles, setColles] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [myCollaIds, setMyCollaIds] = useState<Set<string>>(new Set())

  const search = useCallback(async (q: string) => {
    setLoading(true)
    const { data } = await supabase
      .from('colles')
      .select('id, nom, localitat, avatar_url')
      .eq('estat', 'activa')
      .ilike('nom', `%${q}%`)
      .limit(20)
    setColles(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    const t = setTimeout(() => search(query), 300)
    return () => clearTimeout(t)
  }, [query])

  useEffect(() => {
    search('')
    getUsuari().then(({ data: { user } }) => {
      if (!user) return
      supabase.from('colla_membres').select('colla_id').eq('user_id', user.id).then(({ data }) => {
        setMyCollaIds(new Set(data?.map((m: any) => m.colla_id) ?? []))
      })
    })
  }, [])

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Tap onPress={() => router.back()} style={styles.back}>
          <IconText icon="arrow-left" style={styles.backText}>Tornar</IconText>
        </Tap>
        <Text style={styles.title}>Busca la teua colla</Text>
        <Text style={styles.subtitle}>Cerca per nom o localitat</Text>
        <Input
          value={query}
          onChangeText={setQuery}
          placeholder="Nom de la colla..."
          style={styles.searchInput}
        />
      </View>

      {loading ? (
        <View style={styles.loader}><ActivityIndicator color={colors.primary[600]} /></View>
      ) : colles.length === 0 ? (
        <EmptyState icon="magnifying-glass" title="No s'han trobat colles" subtitle="Prova amb un altre terme de cerca" />
      ) : (
        <FlatList
          data={colles.filter(c => !myCollaIds.has(c.id))}
          keyExtractor={c => c.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Tap
              style={styles.card}
              activeOpacity={0.75}
              onPress={() => router.push(`/colla/${item.id}/landing` as any)}
            >
              <Avatar name={item.nom} uri={item.avatar_url} size="lg" />
              <View style={styles.info}>
                <Text style={styles.collaName}>{item.nom}</Text>
                {item.localitat && <IconText icon="map-pin" style={styles.collaMeta}>{item.localitat}</IconText>}
              </View>
              <Text style={styles.chevron}>›</Text>
            </Tap>
          )}
        />
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: colors.gray[50] },
  header:      { backgroundColor: colors.white, paddingHorizontal: spacing.screenH, paddingBottom: spacing[4], gap: spacing[2], borderBottomWidth: 1, borderBottomColor: colors.gray[200] },
  back:        { marginTop: spacing[4] },
  backText:    { color: colors.primary[600], fontSize: 15 },
  title:       { ...typography.display, color: colors.gray[900], marginTop: spacing[3] },
  subtitle:    { ...typography.body, color: colors.gray[500] },
  searchInput: { marginTop: spacing[2] },
  loader:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list:        { padding: spacing.screenH, gap: spacing[3] },
  card:        { backgroundColor: colors.white, borderRadius: radius.md, padding: spacing[4], flexDirection: 'row', alignItems: 'center', gap: spacing[3], ...surfaces.card },
  info:        { flex: 1 },
  collaName:   { ...typography.h3, color: colors.gray[900] },
  collaMeta:   { ...typography.bodySm, color: colors.gray[500], marginTop: 2 },
  chevron:     { fontSize: 22, color: colors.gray[400], fontWeight: '300' },
})
