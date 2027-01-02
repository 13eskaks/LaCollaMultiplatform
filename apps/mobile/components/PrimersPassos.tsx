import { useCallback, useState } from 'react'
import { Alert, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { confirma } from '@/lib/confirma'
import { useAlEntrar } from '@/lib/dades'
import { supabase } from '@/lib/supabase'
import { useDataCache } from '@/stores/dataCache'
import { useXats } from '@/stores/xats'
import { colors, radius, spacing, surfaces, typography } from '@/theme'
import { Button, IconButton } from '@/components/ui/Button'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

type Estat = Record<string, boolean>
interface Pas { clau: string; icona: IconName; ruta: string; opcional?: boolean }

const ANIVERSARI: Pas = { clau: 'aniversari', icona: 'cake', ruta: '/perfil/edit?obri=aniversari' }

const passosDe = (id: string, comissio: boolean): Pas[] => comissio ? [
  { clau: 'gent', icona: 'user-plus', ruta: `/colla/${id}/invitar` },
  { clau: 'rols', icona: 'crown', ruta: `/colla/${id}/membres` },
  { clau: 'grup', icona: 'users-three', ruta: '/grup/create' },
  { clau: 'anunci', icona: 'megaphone', ruta: `/colla/${id}/anuncis/create` },
  { clau: 'event', icona: 'calendar-dots', ruta: '/event/create' },
  { clau: 'portada', icona: 'images-square', ruta: `/colla/${id}/landing-editor` },
  { clau: 'connexio', icona: 'handshake', ruta: `/colla/${id}/connexions`, opcional: true },
  ANIVERSARI,
] : [
  { clau: 'foto', icona: 'camera', ruta: '/perfil/edit' },
  ANIVERSARI,
  { clau: 'meugrup', icona: 'chats-circle', ruta: '/(tabs)/xats' },
  { clau: 'assistix', icona: 'calendar-dots', ruta: '/(tabs)/agenda' },
  { clau: 'cotxe', icona: 'car-profile', ruta: '/perfil/garatge', opcional: true },
]

function useEstat(collaId: string) {
  const estat = useDataCache(s => s._d[`passos_${collaId}`]?.v) as Estat | undefined
  const carrega = useCallback(async () => {
    const { data } = await supabase.rpc('primers_passos', { p_colla: collaId })
    if (!data) return
    const { get, put } = useDataCache.getState()
    // El servidor no diu quan s'ha fet cada pas: l'últim és el que acaba de canviar
    const abans = get<Estat>(`passos_${collaId}`)
    const nou = abans && Object.keys(data).find(k => k !== 'exemple' && data[k] && !abans[k])
    if (nou) put(`ultim_pas_${collaId}`, nou)
    put(`passos_${collaId}`, data)
  }, [collaId])
  useAlEntrar(carrega, [carrega])
  return { estat, carrega }
}

/** Posa o lleva les dades d'exemple. Només per a la comissió. */
export function BotoExemple({ collaId }: { collaId: string }) {
  const { t } = useTranslation()
  const { estat, carrega } = useEstat(collaId)
  const [ocupat, setOcupat] = useState(false)
  if (!estat) return null

  async function commuta() {
    const lleva = estat!.exemple
    if (!(await confirma(t(lleva ? 'exemple.lleva' : 'exemple.posa'), t(lleva ? 'exemple.lleva.avis' : 'exemple.posa.avis'), t(lleva ? 'exemple.lleva.si' : 'exemple.posa.si'), t('common.cancel')))) return
    setOcupat(true)
    const { error } = await supabase.rpc(lleva ? 'lleva_exemple' : 'posa_exemple', { p_colla: collaId })
    if (error) Alert.alert(t('common.error'), error.message)
    else await Promise.all([carrega(), useXats.getState().carrega(collaId)])
    setOcupat(false)
  }

  return <Button variant="secondary" icon={estat.exemple ? 'trash' : 'magic-wand'} label={t(estat.exemple ? 'exemple.lleva' : 'exemple.posa')} loading={ocupat} onPress={commuta} />
}

export function PrimersPassos({ collaId, comissio }: { collaId: string; comissio: boolean }) {
  const router = useRouter()
  const { t } = useTranslation()
  const { estat } = useEstat(collaId)
  const clau = `guia_${collaId}`
  const amagada = useDataCache(s => s._d[clau]?.v) as boolean | undefined
  const ultim = useDataCache(s => s._d[`ultim_pas_${collaId}`]?.v) as string | undefined
  const [desplegat, setDesplegat] = useState(false)
  if (!estat) return null

  const passos = passosDe(collaId, comissio)
  const obligats = passos.filter(p => !p.opcional)
  const fets = obligats.filter(p => estat[p.clau]).length
  const acabats = passos.filter(p => estat[p.clau])
  const darrer = acabats.find(p => p.clau === ultim) ?? acabats[acabats.length - 1]
  const seguent = passos.find(p => !estat[p.clau] && !p.opcional)

  if (amagada || !seguent) {
    // La guia ja no fa falta, però els exemples s'han de poder llevar
    return comissio && estat.exemple
      ? <View style={styles.exemple}><Text style={styles.sub}>{t('exemple.actiu')}</Text><BotoExemple collaId={collaId} /></View>
      : null
  }

  return (
    <View style={styles.targeta}>
      <View style={styles.cap}>
        <View style={{ flex: 1 }}>
          <Text style={styles.titol} accessibilityRole="header">{t('passos.titol')}</Text>
          <Text style={styles.sub}>{t('passos.fets', { fets, total: obligats.length })}</Text>
        </View>
        <IconButton icon="x" size={20} label={t('passos.amaga')} color={colors.gray[500]} onPress={() => useDataCache.getState().put(clau, true)} style={{ marginRight: -10, marginTop: -6 }} />
      </View>
      <View style={styles.fites}>
        {obligats.map((p, i) => <View key={p.clau} style={[styles.fita, i < fets && styles.fitaFeta]} />)}
      </View>
      {darrer && (
        <Tap style={styles.fetes} disabled={acabats.length < 2} onPress={() => setDesplegat(d => !d)} accessibilityRole="button" accessibilityState={{ expanded: desplegat }}
          accessibilityLabel={t(desplegat ? 'passos.plega' : 'passos.desplega', { count: acabats.length })}>
          <View style={{ flex: 1 }}>
            {(desplegat ? acabats : [darrer]).map(p => (
              <View key={p.clau} style={styles.feta}>
                <Icon name="check-circle" size={22} color={colors.success[500]} />
                <Text style={styles.fetaText} numberOfLines={1}>{t(`passos.${p.clau}`)}</Text>
              </View>
            ))}
          </View>
          {acabats.length > 1 && (
            <View style={styles.desplega}>
              {!desplegat && <Text style={styles.sub}>+{acabats.length - 1}</Text>}
              <Icon name={desplegat ? 'caret-up' : 'caret-down'} size={16} color={colors.gray[500]} />
            </View>
          )}
        </Tap>
      )}
      <Text style={styles.ara}>{t('passos.ara')}</Text>
      {passos.filter(p => !estat[p.clau]).sort((a, b) => Number(!!a.opcional) - Number(!!b.opcional)).map(p => {
        const ara = p === seguent
        return (
          <Tap key={p.clau} style={[styles.pas, ara && styles.pasAra]} onPress={() => router.push(p.ruta as any)} accessibilityState={{ checked: false }}>
            <Icon name={p.icona} size={24} color={ara ? colors.primary[600] : colors.gray[500]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.pasTitol}>{t(`passos.${p.clau}`)}{p.opcional ? <Text style={styles.sub}>  {t('passos.opcional')}</Text> : null}</Text>
              {ara && <Text style={styles.sub}>{t(`passos.${p.clau}.sub`)}</Text>}
            </View>
            <Icon name="caret-right" size={16} color={ara ? colors.primary[600] : colors.gray[400]} />
          </Tap>
        )
      })}
      {comissio && (
        <View style={styles.peu}>
          <Text style={styles.sub}>{t(estat.exemple ? 'exemple.actiu' : 'exemple.pregunta')}</Text>
          <BotoExemple collaId={collaId} />
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  targeta:  { backgroundColor: colors.white, borderRadius: radius.md, overflow: 'hidden', ...surfaces.card },
  exemple:  { backgroundColor: colors.gold[50], borderRadius: radius.md, borderWidth: 1, borderColor: colors.gold[100], padding: spacing[4], gap: spacing[3] },
  cap:      { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: spacing[4], paddingTop: spacing[4] },
  titol:    { ...typography.h2, color: colors.gray[900] },
  sub:      { ...typography.bodySm, color: colors.gray[500] },
  fites:    { flexDirection: 'row', gap: 4, paddingHorizontal: spacing[4], paddingTop: spacing[3], paddingBottom: spacing[2] },
  fita:     { flex: 1, height: 8, borderRadius: 2, backgroundColor: colors.gray[200] },
  fitaFeta: { backgroundColor: colors.gold[500] },
  fetes:    { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[3], paddingHorizontal: spacing[4] },
  feta:     { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 40 },
  fetaText: { ...typography.body, color: colors.gray[500], flex: 1 },
  desplega: { flexDirection: 'row', alignItems: 'center', gap: spacing[1], height: 40 },
  ara:      { ...typography.label, color: colors.primary[600], paddingHorizontal: spacing[4], paddingTop: spacing[3], paddingBottom: spacing[2] },
  pas:      { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingHorizontal: spacing[4], minHeight: 48, paddingVertical: spacing[2] },
  pasAra:   { backgroundColor: colors.primary[50], paddingVertical: spacing[3] },
  pasTitol: { ...typography.body, fontWeight: '500', color: colors.gray[900] },
  peu:      { padding: spacing[4], gap: spacing[3], borderTopWidth: 1, borderTopColor: colors.gray[200], marginTop: spacing[2] },
})
