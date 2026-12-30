import { useState } from 'react'
import { Alert, Linking, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { confirma } from '@/lib/confirma'
import { useAlEntrar } from '@/lib/dades'
import { supabase } from '@/lib/supabase'
import { diaLocal } from '@/lib/temps'
import { colors, radius, spacing, surfaces, typography } from '@/theme'
import { QuiVe } from '@/components/QuiVe'
import { Button } from '@/components/ui/Button'
import { DatePicker } from '@/components/ui/DatePicker'
import { Emoji } from '@/components/ui/Emoji'
import { Full } from '@/components/ui/Full'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { LocationInput } from '@/components/ui/LocationInput'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

interface Pas { id?: string; hora: string | null; emoji: string; titol: string; lloc: string | null; lloc_lat: number | null; lloc_lng: number | null; nota: string | null; amagat_a: string[] }

const RAPIDS: [string, string][] = [['🥘', 'menjar'], ['🍻', 'copes'], ['🎂', 'pastis'], ['🎁', 'regal'], ['🎤', 'musica'], ['🎮', 'jocs'], ['🚗', 'eixida'], ['📍', 'altre']]
const EMOJIS = ['🥘', '🍕', '🍽️', '🍻', '🍸', '☕', '🎂', '🎁', '🎤', '💃', '🎮', '⚽', '🎬', '🎆', '🏠', '🚗', '🏖️', '📍']
// La matinada va després de la nit
const ordre = (h: string | null) => (!h ? '9' : h < '06:00' ? `3${h}` : `1${h}`)
const perHora = (a: Pas, b: Pas) => ordre(a.hora).localeCompare(ordre(b.hora))
const dos = (n: number) => String(n).padStart(2, '0')

/** El pla de l'event, pas a pas. Cada pas es pot amagar a qui siga. */
export function Pla({ event, edita, jo }: { event: { id: string; colla_id: string; data_inici: string; aniversari_de?: string | null; exclosos?: string[] }; edita: boolean; jo: string | null }) {
  const { t } = useTranslation()
  const [passos, setPassos] = useState<Pas[] | null>(null)
  const [obert, setObert] = useState<Pas | null>(null)
  const [guardant, setGuardant] = useState(false)
  const carrega = async () => {
    const { data } = await supabase.from('event_passos').select('id, hora, emoji, titol, lloc, lloc_lat, lloc_lng, nota, amagat_a').eq('event_id', event.id)
    if (data) setPassos((data as Pas[]).sort(perHora))
  }
  useAlEntrar(carrega, [event.id])

  if (!passos || (!passos.length && !edita)) return null
  const ara = `${dos(new Date().getHours())}:${dos(new Date().getMinutes())}`
  const esAvui = diaLocal(new Date(event.data_inici)) === diaLocal(new Date())
  const actual = esAvui ? passos.filter(p => p.hora && ordre(p.hora) <= ordre(ara)).pop() : undefined
  const canvia = (p: Partial<Pas>) => setObert(o => o && { ...o, ...p })
  const nou = (emoji: string, clau: string) => setObert({ hora: null, emoji, titol: clau === 'altre' ? '' : t(`pla.${clau}`), lloc: null, lloc_lat: null, lloc_lng: null, nota: null, amagat_a: [] })
  const mapa = (p: Pas) => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.lloc_lat != null ? `${p.lloc_lat},${p.lloc_lng}` : p.lloc!)}`).catch(() => {})

  async function guarda() {
    const { id, ...fila } = obert!
    setGuardant(true)
    const dades = { ...fila, titol: fila.titol.trim(), lloc: fila.lloc?.trim() || null, nota: fila.nota?.trim() || null }
    const { error } = id ? await supabase.from('event_passos').update(dades).eq('id', id) : await supabase.from('event_passos').insert({ ...dades, event_id: event.id })
    setGuardant(false)
    if (error) { Alert.alert(t('common.error'), error.message); return }
    setObert(null); carrega()
  }
  async function esborra() {
    if (!(await confirma(t('pla.esborra'), obert!.titol, t('common.delete'), t('common.cancel')))) return
    const { error } = await supabase.from('event_passos').delete().eq('id', obert!.id!)
    if (error) { Alert.alert(t('common.error'), error.message); return }
    setObert(null); carrega()
  }

  const h = obert?.hora?.split(':').map(Number)
  return (
    <View style={{ gap: spacing[3] }}>
      <Text style={styles.titol} accessibilityRole="header">{t('pla')}</Text>
      <View style={styles.targeta}>
        {passos.map((p, i) => (
          <Tap key={p.id} style={styles.pas} disabled={!edita} onPress={() => setObert(p)} accessibilityLabel={[p.hora, p.titol].filter(Boolean).join(' ')}>
            <Text style={[styles.hora, p === actual && { color: colors.primary[600] }]}>{p.hora ?? '–'}</Text>
            <View style={styles.eix}>
              {i > 0 && <View style={[styles.linia, { top: 0, height: 18 }]} />}
              {i < passos.length - 1 && <View style={[styles.linia, { top: 40, bottom: 0 }]} />}
              <View style={[styles.punt, p === actual && styles.puntActual]}><Emoji e={p.emoji} size={28} /></View>
            </View>
            <View style={styles.pasCos}>
              <Text style={styles.pasTitol}>{p.titol}</Text>
              {p.nota && <Text style={styles.sub}>{p.nota}</Text>}
              {p.lloc && <Tap style={styles.lloc} hitSlop={8} onPress={() => mapa(p)}><Icon name="map-pin" size={16} color={colors.primary[600]} /><Text style={styles.llocText}>{p.lloc}</Text></Tap>}
              {p.amagat_a.length > 0 && <View style={styles.lloc}><Icon name="eye-slash" size={16} color={colors.gold[700]} /><Text style={[styles.sub, { color: colors.gold[700] }]}>{t('pla.secret')}</Text></View>}
            </View>
          </Tap>
        ))}
        {edita && (
          <View style={[styles.afig, passos.length > 0 && styles.afigJunta]}>
            {!passos.length && <Text style={styles.sub}>{t('pla.buit')}</Text>}
            <View style={styles.rapids}>
              {RAPIDS.map(([e, clau]) => (
                <Tap key={clau} style={styles.rapid} onPress={() => nou(e, clau)} accessibilityLabel={t('pla.afig', { que: t(`pla.${clau}`) })}>
                  <Emoji e={e} size={30} /><Text style={styles.rapidText} numberOfLines={1}>{t(`pla.${clau}`)}</Text>
                </Tap>
              ))}
            </View>
          </View>
        )}
      </View>

      <Full visible={!!obert} onClose={() => setObert(null)} title={t(obert?.id ? 'pla.edita' : 'pla.nou')} peu={<Button size="lg" label={t('common.save')} loading={guardant} disabled={!obert?.titol.trim()} onPress={guarda} />}>
        {obert && (
          <>
            <View style={styles.emojis}>
              {EMOJIS.map(e => <Tap key={e} style={[styles.emoji, e === obert.emoji && styles.emojiTriat]} onPress={() => canvia({ emoji: e })} accessibilityLabel={e} accessibilityState={{ selected: e === obert.emoji }}><Emoji e={e} size={30} /></Tap>)}
            </View>
            <Input label={t('pla.que')} value={obert.titol} onChangeText={titol => canvia({ titol })} maxLength={60} placeholder={t('pla.que.ph')} />
            <DatePicker label={t('pla.hora')} mode="time" value={h ? new Date(2024, 0, 1, h[0], h[1]) : null} onChange={d => canvia({ hora: `${dos(d.getHours())}:${dos(d.getMinutes())}` })} onClear={() => canvia({ hora: null })} />
            <LocationInput label={t('pla.lloc')} value={obert.lloc ?? ''} collaId={event.colla_id} placeholder={t('pla.lloc.ph')}
              onChangeText={v => canvia({ lloc: v.slice(0, 200), lloc_lat: null, lloc_lng: null })} onSelect={l => canvia({ lloc: l.nom, lloc_lat: l.lat, lloc_lng: l.lng })} />
            <Input label={t('pla.nota')} value={obert.nota ?? ''} onChangeText={nota => canvia({ nota })} maxLength={200} placeholder={t('pla.nota.ph')} />
            {event.aniversari_de && event.aniversari_de !== jo && !event.exclosos?.includes(event.aniversari_de) && obert.amagat_a.length === 0 && (
              <Button variant="secondary" icon="eye-slash" label={t('pla.sorpresa')} onPress={() => canvia({ amagat_a: [event.aniversari_de!] })} />
            )}
            <QuiVe collaId={event.colla_id} que="pas" exclosos={obert.amagat_a} onChange={amagat_a => canvia({ amagat_a })} />
            {obert.id && <Button variant="ghost" icon="trash" label={t('pla.esborra')} onPress={esborra} />}
          </>
        )}
      </Full>
    </View>
  )
}

const styles = StyleSheet.create({
  titol:      { ...typography.h2, color: colors.gray[900] },
  targeta:    { backgroundColor: colors.white, borderRadius: radius.lg, ...surfaces.card, overflow: 'hidden' },
  pas:        { flexDirection: 'row', paddingHorizontal: spacing[4] },
  hora:       { ...typography.body, fontWeight: '600', color: colors.gray[700], width: 50, paddingTop: 27 },
  eix:        { width: 48, alignItems: 'center', paddingTop: 16, marginRight: spacing[3] },
  linia:      { position: 'absolute', width: 2, backgroundColor: colors.gray[200] },
  punt:       { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.gray[50], alignItems: 'center', justifyContent: 'center' },
  puntActual: { backgroundColor: colors.gold[100], borderWidth: 2, borderColor: colors.gold[500] },
  pasCos:     { flex: 1, gap: 4, paddingTop: 26, paddingBottom: 18, minHeight: 76 },
  pasTitol:   { ...typography.bodyLg, fontWeight: '600', color: colors.gray[900] },
  sub:        { ...typography.body, color: colors.gray[500] },
  lloc:       { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
  llocText:   { ...typography.body, color: colors.primary[600], flexShrink: 1 },
  afig:       { padding: spacing[4], gap: spacing[4] },
  afigJunta:  { borderTopWidth: 1, borderTopColor: colors.gray[100] },
  rapids:     { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing[3] },
  rapid:      { width: '25%', alignItems: 'center', gap: 4, minHeight: 60, justifyContent: 'center' },
  rapidText:  { ...typography.label, color: colors.gray[700] },
  emojis:     { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[1] },
  emoji:      { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  emojiTriat: { borderColor: colors.primary[600], backgroundColor: colors.primary[50] },
})
