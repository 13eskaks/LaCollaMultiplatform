import { useCallback, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { MODULS } from '@/lib/moduls'
import { useAlEntrar } from '@/lib/dades'
import { useEnfocada } from '@/lib/useEnfocada'
import { supabase } from '@/lib/supabase'
import { useCollaStore } from '@/stores/colla'
import { useDataCache } from '@/stores/dataCache'
import { colors, radius, spacing, surfaces, typography } from '@/theme'
import { Avatar } from '@/components/ui/Avatar'
import { Comptador } from '@/components/ui/Badge'
import { IconButton } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Icon } from '@/components/ui/Icon'
import { IconText } from '@/components/ui/IconText'
import { Image } from '@/components/ui/Image'
import { Emoji } from '@/components/ui/Emoji'
import { Enrajolat, Rajola } from '@/components/ui/Rajola'
import { RichBodyView, type SavedBlock } from '@/components/ui/RichBody'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

interface Dades { cares?: { id: string; nom: string; avatar_url: string | null }[]; membres: number; events: number; pendents: number; actius: string[] | null; comissio: string[] }

export default function CollaScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const enfocada = useEnfocada()
  const { collaActiva, isComissioActiva, loadColles } = useCollaStore()
  const [refrescant, setRefrescant] = useState(false)
  const id = collaActiva?.id
  const comissio = isComissioActiva()
  const dades = useDataCache(s => s._d[`colla_${id}`]?.v) as Dades | undefined

  const carrega = useCallback(async () => {
    if (!id) return
    const [membres, events, config, pendents] = await Promise.all([
      supabase.from('colla_membres').select('user_id, profiles(nom, avatar_url)', { count: 'exact' }).eq('colla_id', id).eq('estat', 'actiu').order('data_ingres').limit(6),
      supabase.from('events').select('id', { count: 'exact', head: true }).eq('colla_id', id),
      supabase.from('colla_config').select('moduls_actius, moduls_comissio').eq('colla_id', id).maybeSingle(),
      comissio ? supabase.from('colla_membres').select('id', { count: 'exact', head: true }).eq('colla_id', id).eq('estat', 'pendent') : null,
    ])
    if (membres.error) return
    useDataCache.getState().put(`colla_${id}`, {
      cares: (membres.data as any[]).map(m => ({ id: m.user_id, nom: m.profiles?.nom ?? '', avatar_url: m.profiles?.avatar_url ?? null })),
      membres: membres.count ?? 0, events: events.count ?? 0, pendents: pendents?.count ?? 0,
      actius: config.data?.moduls_actius ?? null, comissio: config.data?.moduls_comissio ?? [],
    })
  }, [id, comissio])

  useAlEntrar(carrega, [carrega])

  if (!collaActiva) return <View style={[styles.pantalla, { paddingTop: insets.top }]}><EmptyState icon="users-three" title={t('colla.tab.noGroup')} subtitle={t('colla.tab.noGroup.sub')} /></View>

  const moduls = MODULS.filter(m => (!dades?.actius || dades.actius.includes(m.key)) && (comissio || !dades?.comissio.includes(m.key)))
  const portada = (Array.isArray(collaActiva.landing_blocks) ? collaActiva.landing_blocks as SavedBlock[] : []).filter(b => !['divider', 'stats', 'kpi', 'stat_item', 'xifres', 'estil', 'boto'].includes(b.type))
  const color = (collaActiva.landing_blocks as SavedBlock[] | null)?.find?.(b => b.type === 'estil')?.color

  return (
    <View style={styles.pantalla}>
      {enfocada && <StatusBar style="light" />}
      <ScrollView showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refrescant} progressViewOffset={insets.top} onRefresh={async () => { setRefrescant(true); await Promise.all([loadColles(), carrega()]); setRefrescant(false) }} />}>
        <View style={[styles.portada, { height: 190 + insets.top }]}>
          {collaActiva.portada_url ? <Image source={{ uri: collaActiva.portada_url }} style={StyleSheet.absoluteFill} /> : <Enrajolat llavor={collaActiva.nom} mida={76} />}
          <View style={[styles.vel, { height: insets.top + 8 }]} />
          <View style={[styles.eines, { top: insets.top + spacing[3] }]}>
            <IconButton icon="user-plus" label={t('perfil.invite')} fons={colors.white} color={colors.primary[600]} onPress={() => router.push(`/colla/${id}/invitar` as any)} />
            {comissio && (
              <View>
                <IconButton icon="gear-six" label={t('colla.config')} fons={colors.white} color={colors.primary[600]} onPress={() => router.push(`/colla/${id}/settings` as any)} />
                <View style={styles.avis}><Comptador n={dades?.pendents ?? 0} /></View>
              </View>
            )}
          </View>
        </View>

        <View style={styles.identitat}>
          <Avatar name={collaActiva.nom} uri={collaActiva.avatar_url} size="2xl" border style={styles.avatar} />
          <Text style={styles.nom} accessibilityRole="header">{collaActiva.nom}</Text>
          {collaActiva.localitat ? <IconText icon="map-pin" style={styles.lloc}>{collaActiva.localitat}</IconText> : null}
          <View style={styles.fets}>
            <Tap style={styles.gent} onPress={() => router.push(`/colla/${id}/membres` as any)} accessibilityLabel={t('colla.gent', { count: dades?.membres ?? 0 })}>
              {(dades?.cares ?? []).slice(0, 5).map((c, i) => <Avatar key={c.id} name={c.nom} uri={c.avatar_url} style={[styles.cara, i > 0 && { marginLeft: -14 }]} />)}
              <Text style={styles.fet}>{t('colla.gent', { count: dades?.membres ?? 0 })}</Text>
              <Icon name="caret-right" size={14} color={colors.gray[400]} />
            </Tap>
            <Text style={styles.historia}>
              {[dades?.events ? t('colla.events', { count: dades.events }) : null, collaActiva.any_fundacio ? t('colla.desDe', { any: collaActiva.any_fundacio }) : null].filter(Boolean).join('  ·  ')}
            </Text>
          </View>
        </View>

        <View style={styles.cos}>
          {portada.length > 0 || collaActiva.descripcio ? (
            <View style={styles.landing}>
              {portada.length > 0 ? <RichBodyView blocks={portada.slice(0, 2)} color={color} /> : <Text style={styles.lema}>{collaActiva.descripcio}</Text>}
              <Tap style={styles.veure} onPress={() => router.push(`/colla/${id}/landing` as any)}>
                <Text style={styles.veureText}>{t('colla.publica.veure')}</Text>
                <Icon name="caret-right" size={15} color={colors.primary[600]} />
              </Tap>
            </View>
          ) : comissio ? (
            <Tap style={[styles.landing, styles.landingBuida]} onPress={() => router.push(`/colla/${id}/landing-editor` as any)}>
              <Rajola llavor={collaActiva.nom} size={64} dins={<Emoji e="🏰" size={32} />} />
              <View style={{ flex: 1 }}>
                <Text style={styles.lemaTitol}>{t('colla.portada.buida')}</Text>
                <Text style={styles.xifraText}>{t('colla.portada.buida.sub')}</Text>
              </View>
              <Icon name="caret-right" size={16} color={colors.gray[400]} />
            </Tap>
          ) : null}
          <SectionHeader title={t('colla.tab.modules')} />
          <View style={styles.graella}>
            {moduls.map(m => (
              <Tap key={m.key} style={styles.modul} onPress={() => router.push(`/colla/${id}/${m.key}` as any)}>
                <Icon name={m.icon} size={30} color={colors.primary[600]} />
                <Text style={styles.modulText} numberOfLines={1}>{t(`modul.${m.key}`)}</Text>
                {dades?.comissio.includes(m.key) && <View style={styles.pany}><Icon name="lock-simple" size={14} color={colors.gold[700]} /></View>}
              </Tap>
            ))}
          </View>
          <Tap style={styles.publica} onPress={() => router.push(`/colla/${id}/landing` as any)}>
            <Icon name="globe" size={22} color={colors.primary[600]} />
            <Text style={styles.publicaText}>{t('colla.publica')}</Text>
            <Icon name="caret-right" size={16} color={colors.gray[400]} />
          </Tap>
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  pantalla:    { flex: 1, backgroundColor: colors.gray[50] },
  portada:     { backgroundColor: colors.primary[600] },
  vel:         { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.primary[600] },
  eines:       { position: 'absolute', right: spacing.screenH, flexDirection: 'row', gap: spacing[2] },
  avis:        { position: 'absolute', top: -7, right: -7 },
  identitat:   { backgroundColor: colors.white, paddingHorizontal: spacing.screenH, paddingBottom: spacing[5], borderBottomWidth: 1, borderBottomColor: colors.gray[200] },
  avatar:      { marginTop: -44, borderWidth: 4 },
  nom:         { ...typography.display, color: colors.gray[900], marginTop: spacing[3] },
  lloc:        { ...typography.body, color: colors.gray[500] },
  fets:        { marginTop: spacing[4], gap: spacing[2] },
  gent:        { flexDirection: 'row', alignItems: 'center', gap: spacing[2], alignSelf: 'flex-start', minHeight: 48 },
  cara:        { borderWidth: 2.5, borderColor: colors.white, width: 44, height: 44, borderRadius: 22 },
  fet:         { ...typography.h3, color: colors.gray[900], marginLeft: spacing[1] },
  historia:    { ...typography.body, color: colors.gray[500] },
  xifraText:   { ...typography.bodySm, color: colors.gray[500] },
  cos:         { padding: spacing.screenH, paddingTop: spacing[6], paddingBottom: spacing[10] },
  landing:     { backgroundColor: colors.white, borderRadius: radius.md, padding: spacing[4], gap: spacing[3], marginBottom: spacing[6], ...surfaces.card },
  landingBuida: { flexDirection: 'row', alignItems: 'center', gap: spacing[4] },
  lema:        { ...typography.bodyLg, color: colors.gray[700] },
  lemaTitol:   { ...typography.h3, color: colors.gray[900] },
  veure:       { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  veureText:   { ...typography.label, color: colors.primary[600] },
  graella:     { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderLeftWidth: 1, borderColor: colors.gray[200], borderRadius: radius.xs, overflow: 'hidden' },
  // Rajoles juntes amb junta fina: 3 per filera
  modul:       { width: '33.333%', aspectRatio: 1, backgroundColor: colors.white, justifyContent: 'center', alignItems: 'center', gap: spacing[2], borderRightWidth: 1, borderBottomWidth: 1, borderColor: colors.gray[200], padding: 4 },
  modulText:   { ...typography.label, color: colors.gray[800] },
  pany:        { position: 'absolute', top: 8, right: 8 },
  publica:     { flexDirection: 'row', alignItems: 'center', gap: spacing[3], marginTop: spacing[5], backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: spacing[4], minHeight: 54, ...surfaces.card },
  publicaText: { ...typography.body, fontWeight: '500', color: colors.gray[900], flex: 1 },
})
