import { memo } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { colors, spacing, typography } from '@/theme'
import { horaODia } from '@/lib/temps'
import { resum, type Grup, type Xat } from '@/stores/xats'
import { Comptador } from '@/components/ui/Badge'
import { EventDateBox } from '@/components/ui/EventDateBox'
import { Emoji, TextTitol } from '@/components/ui/Emoji'
import { Icon } from '@/components/ui/Icon'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'
import { ImatgeGrup } from '@/components/ui/ImatgeGrup'

function Fila({ esquerra, titol, marca, linia, at, avisos, apagat, onPress }: {
  esquerra: React.ReactNode; titol: string; marca?: React.ReactNode; linia: string
  at: string | null; avisos: number; apagat?: boolean; onPress: () => void
}) {
  const nou = avisos > 0
  return (
    <Tap style={styles.fila} onPress={onPress} accessibilityLabel={`${titol}. ${linia}`}>
      <View style={styles.esquerra}>{esquerra}</View>
      <View style={styles.cos}>
        <View style={styles.dalt}>
          <TextTitol style={[styles.titol, nou && styles.fort, apagat && styles.apagat]} numberOfLines={1}>{titol}</TextTitol>
          {marca}
          <View style={{ flex: 1 }} />
          {at ? <Text style={[styles.hora, nou && styles.horaNova]}>{horaODia(at)}</Text> : null}
        </View>
        <View style={styles.baix}>
          <Text style={[styles.linia, nou && styles.liniaNova]} numberOfLines={1}>{linia}</Text>
          <Comptador n={avisos} />
        </View>
      </View>
    </Tap>
  )
}

export const FilaGrup = memo(function FilaGrup({ grup, onPress }: { grup: Grup; onPress: (g: Grup) => void }) {
  const { t } = useTranslation()
  const text = resum(grup, t('xats.foto'), grup.descripcio || t('xats.senseMissatges'))
  return (
    <Fila
      esquerra={<ImatgeGrup nom={grup.nom} icona={grup.icona} size={54} />}
      titol={grup.nom}
      marca={grup.visibilitat === 'public' ? <Icon name="globe" size={15} color={colors.gray[400]} /> : null}
      linia={grup.ultim_xat ? `${grup.ultim_xat} · ${text}` : text}
      at={grup.ultim_at}
      avisos={grup.no_llegits}
      onPress={() => onPress(grup)}
    />
  )
})

export const FilaXat = memo(function FilaXat({ xat, onPress }: { xat: Xat; onPress: (x: Xat) => void }) {
  const { t } = useTranslation()
  return (
    <Fila
      esquerra={xat.aniversari_de ? <Emoji e="🎂" size={50} /> : xat.event_inici
        ? <EventDateBox inici={xat.event_inici} />
        : <View style={[styles.rodona, xat.es_general && styles.rodonaGeneral]}>
            <Icon name={xat.es_general ? 'chats-circle' : 'chat-circle-text'} size={26} color={xat.es_general ? colors.white : colors.primary[600]} />
          </View>}
      titol={xat.es_general ? t('xats.general') : xat.titol}
      marca={xat.silenciat ? <Icon name="bell-slash" size={15} color={colors.gray[400]} /> : null}
      linia={!xat.segueix && !xat.ultim_at ? t('xats.noElSeguixes') : resum(xat, t('xats.foto'), t('xats.senseMissatges'))}
      at={xat.ultim_at}
      avisos={xat.segueix && !xat.silenciat ? xat.no_llegits : 0}
      apagat={!xat.segueix}
      onPress={() => onPress(xat)}
    />
  )
})

const styles = StyleSheet.create({
  fila:     { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingHorizontal: spacing.screenH, backgroundColor: colors.white },
  esquerra: { width: 56, alignItems: 'center' },
  cos:      { flex: 1, minHeight: 78, justifyContent: 'center', gap: 2, borderBottomWidth: 1, borderBottomColor: colors.gray[100], paddingVertical: spacing[2] },
  dalt:     { flexDirection: 'row', alignItems: 'center', gap: 6 },
  baix:     { flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 22 },
  titol:    { ...typography.h3, color: colors.gray[900], flexShrink: 1 },
  fort:     { fontWeight: '700' },
  apagat:   { color: colors.gray[600], fontWeight: '500' },
  linia:    { ...typography.body, color: colors.gray[500], flex: 1 },
  liniaNova:{ color: colors.gray[800] },
  hora:     { ...typography.caption, color: colors.gray[400] },
  horaNova: { color: colors.danger[500], fontWeight: '600' },
  rodona:   { width: 50, height: 50, borderRadius: 6, backgroundColor: colors.primary[50], justifyContent: 'center', alignItems: 'center' },
  rodonaGeneral: { backgroundColor: colors.primary[600] },
})
