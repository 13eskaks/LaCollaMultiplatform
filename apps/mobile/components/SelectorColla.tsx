import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useNovaColla } from '@/lib/novaColla'
import { useCollaStore } from '@/stores/colla'
import { useXats } from '@/stores/xats'
import { Comptador } from '@/components/ui/Badge'
import { colors, radius, spacing, typography } from '@/theme'
import { Avatar } from '@/components/ui/Avatar'
import { Full } from '@/components/ui/Full'
import { Icon } from '@/components/ui/Icon'
import { ListItem } from '@/components/ui/ListItem'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

/** Canviar de colla, crear-ne una o unir-se a una altra. */
export function SelectorColla({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const router = useRouter()
  const { colles, collaActiva, setCollaActiva } = useCollaStore()
  const grups = useXats(s => s.grups)
  const nova = useNovaColla()
  return (
    <Full visible={visible} onClose={onClose} title={t('selector.titol')}>
      <View style={{ marginHorizontal: -spacing[3], gap: spacing[1] }}>
        {colles.map(c => {
          const activa = c.id === collaActiva?.id
          return (
            <Tap key={c.id} style={[styles.colla, activa && styles.activa]} accessibilityRole="radio" accessibilityState={{ checked: activa }} accessibilityLabel={c.nom}
              onPress={() => { setCollaActiva(c.id); onClose() }}>
              <Avatar name={c.nom} uri={c.avatar_url} size="md" />
              <View style={{ flex: 1 }}>
                <Text style={styles.nom} numberOfLines={1}>{c.nom}</Text>
                {c.localitat ? <Text style={styles.sub} numberOfLines={1}>{c.localitat}</Text> : null}
              </View>
              {!activa && <Comptador n={grups.reduce((n, g) => n + (g.soc_membre && g.colla_id === c.id ? g.no_llegits : 0), 0)} />}
              {activa && <Icon name="check-circle" size={24} color={colors.primary[600]} />}
            </Tap>
          )
        })}
      </View>
      <View style={styles.accions}>
        <ListItem icon="plus" title={t('selector.crea')} subtitle={t('selector.crea.sub')} onPress={() => { onClose(); nova() }} />
        <ListItem icon="magnifying-glass" title={t('selector.unix')} subtitle={t('selector.unix.sub')} onPress={() => { onClose(); router.push('/(auth)/onboarding/join' as any) }} />
      </View>
    </Full>
  )
}

const styles = StyleSheet.create({
  colla:   { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 64, paddingHorizontal: spacing[3], borderRadius: radius.md },
  activa:  { backgroundColor: colors.primary[50] },
  nom:     { ...typography.bodyLg, fontWeight: '600', color: colors.gray[900] },
  sub:     { ...typography.bodySm, color: colors.gray[500] },
  accions: { marginHorizontal: -spacing[4], borderTopWidth: 1, borderTopColor: colors.gray[100], paddingTop: spacing[2] },
})
