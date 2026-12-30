import { useCallback, useState } from 'react'
import { RefreshControl, SectionList, StyleSheet, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useCollaStore } from '@/stores/colla'
import { grupsMeus, totalNoLlegits, useXats, type Grup, type Xat } from '@/stores/xats'
import { colors, spacing, typography } from '@/theme'
import { ForumList } from '@/components/ForumList'
import { SelectorColla } from '@/components/SelectorColla'
import { FilaGrup, FilaXat } from '@/components/xats/FilaXat'
import { EmptyState } from '@/components/ui/EmptyState'
import { Fab } from '@/components/ui/Fab'
import { Icon } from '@/components/ui/Icon'
import { Segments } from '@/components/ui/Segments'
import { SkeletonLlista } from '@/components/ui/Skeleton'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'
import { ImatgeGrup } from '@/components/ui/ImatgeGrup'

type Pestanya = 'meus' | 'descobrix' | 'forum'
type Element = { tipus: 'grup'; grup: Grup } | { tipus: 'xat'; xat: Xat } | { tipus: 'fitxa'; grup: Grup }

export default function XatsScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const [pestanya, setPestanya] = useState<Pestanya>('meus')
  const [refrescant, setRefrescant] = useState(false)
  const [selector, setSelector] = useState(false)
  const colles = useCollaStore(s => s.colles)
  const collaId = useCollaStore(s => s.collaActiva?.id ?? null)
  const { grups, solts, carregat, error, carrega } = useXats()
  const avisos = useXats(totalNoLlegits)

  useFocusEffect(useCallback(() => { carrega(collaId) }, [collaId]))
  const refresca = async () => { setRefrescant(true); await carrega(collaId); setRefrescant(false) }

  const obriGrup = useCallback((g: Grup) => router.push(`/grup/${g.id}` as any), [])
  const obriXat = useCallback((x: Xat) => router.push(`/xat/${x.id}` as any), [])

  const { propis, fora } = grupsMeus(grups, collaId)
  const altres = grups.filter(g => !g.soc_membre)
  const seccions: { key: string; titol: string | null; data: Element[] }[] = (pestanya === 'meus'
    ? [
        { key: 'grups', titol: null, data: propis.map(grup => ({ tipus: 'grup' as const, grup })) },
        { key: 'solts', titol: t('xats.solts'), data: solts.map(xat => ({ tipus: 'xat' as const, xat })) },
        { key: 'fora', titol: t('xats.fora'), data: fora.map(grup => ({ tipus: 'grup' as const, grup })) },
      ]
    : [
        { key: 'colla', titol: t('xats.deLaColla'), data: altres.filter(g => g.colla_id === collaId).map(grup => ({ tipus: 'fitxa' as const, grup })) },
        { key: 'publics', titol: t('xats.publics'), data: altres.filter(g => g.colla_id !== collaId).map(grup => ({ tipus: 'fitxa' as const, grup })) },
      ]).filter(s => s.data.length > 0)

  const nouGrup = () => router.push('/grup/create' as any)

  return (
    <SafeAreaView style={styles.pantalla} edges={['top']}>
      <View style={styles.cap}>
        <Text style={styles.titol} accessibilityRole="header">{t('tabs.xats')}</Text>
        {colles.length > 1 && (
          <Tap style={styles.colla} onPress={() => setSelector(true)} accessibilityRole="button" accessibilityLabel={t('selector.obri', { nom: colles.find(c => c.id === collaId)?.nom })}>
            <Text style={styles.collaNom} numberOfLines={1}>{colles.find(c => c.id === collaId)?.nom}</Text>
            <Icon name="caret-down" size={16} color={colors.primary[600]} />
          </Tap>
        )}
      </View>
      <SelectorColla visible={selector} onClose={() => setSelector(false)} />
      <Segments<Pestanya> valor={pestanya} onChange={setPestanya} opcions={[
        { key: 'meus', label: t('xats.meus'), avisos },
        { key: 'descobrix', label: t('xats.descobrix') },
        { key: 'forum', label: t('tabs.forum') },
      ]} />

      {pestanya === 'forum' ? <ForumList /> : !carregat ? <SkeletonLlista /> : (
        <SectionList<Element, (typeof seccions)[number]>
          sections={seccions}
          keyExtractor={e => (e.tipus === 'xat' ? e.xat.id : e.grup.id)}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refrescant} onRefresh={refresca} tintColor={colors.primary[600]} />}
          renderSectionHeader={({ section }) => section.titol ? <Text style={styles.seccio}>{section.titol}</Text> : null}
          renderItem={({ item }) =>
            item.tipus === 'xat' ? <FilaXat xat={item.xat} onPress={obriXat} />
            : item.tipus === 'grup' ? <FilaGrup grup={item.grup} onPress={obriGrup} />
            : <Fitxa grup={item.grup} meua={item.grup.colla_id === collaId} onPress={() => obriGrup(item.grup)} />}
          ListEmptyComponent={
            error ? <EmptyState icon="warning" title={t('error.connexio')} subtitle={t('error.connexio.sub')} actionLabel={t('error.reintenta')} onAction={refresca} />
            : pestanya === 'meus' ? <EmptyState icon="chats-circle" title={t('xats.buit')} subtitle={t('xats.buit.sub')} actionLabel={t('xats.nouGrup')} onAction={nouGrup} />
            : <EmptyState icon="globe" title={t('xats.descobrix.buit')} subtitle={t('xats.descobrix.buit.sub')} />}
        />
      )}
      {pestanya === 'forum'
        ? <Fab label={t('xats.forum.nou')} onPress={() => router.push('/forum/create')} />
        : <Fab label={t('xats.nouGrup')} text={t('xats.nouGrup')} onPress={nouGrup} />}
    </SafeAreaView>
  )
}

function Fitxa({ grup, meua, onPress }: { grup: Grup; meua: boolean; onPress: () => void }) {
  const { t } = useTranslation()
  return (
    <Tap style={styles.fitxa} onPress={onPress}>
      <ImatgeGrup nom={grup.nom} icona={grup.icona} size={72} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.fitxaNom}>{grup.nom}</Text>
        {grup.descripcio ? <Text style={styles.fitxaDesc} numberOfLines={2}>{grup.descripcio}</Text> : null}
        <Text style={styles.fitxaMeta} numberOfLines={1}>{[!meua && grup.colla_nom, t('xats.nMembres', { count: grup.membres })].filter(Boolean).join(' · ')}</Text>
      </View>
      <Icon name="caret-right" size={18} color={colors.gray[400]} />
    </Tap>
  )
}

const styles = StyleSheet.create({
  pantalla:  { flex: 1, backgroundColor: colors.white },
  titol:     { ...typography.display, color: colors.gray[900] },
  cap:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[4], paddingHorizontal: spacing.screenH, paddingTop: spacing[4] },
  colla:     { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, flexShrink: 1 },
  collaNom:  { ...typography.body, fontWeight: '600', color: colors.primary[600], flexShrink: 1 },
  seccio:    { ...typography.h2, color: colors.gray[900], paddingHorizontal: spacing.screenH, paddingTop: spacing[6], paddingBottom: spacing[2] },
  fitxa:     { flexDirection: 'row', alignItems: 'center', gap: spacing[4], paddingHorizontal: spacing.screenH, paddingVertical: spacing[3] },
  fitxaNom:  { ...typography.h3, color: colors.gray[900] },
  fitxaDesc: { ...typography.body, color: colors.gray[600] },
  fitxaMeta: { ...typography.bodySm, color: colors.gray[500] },
})
