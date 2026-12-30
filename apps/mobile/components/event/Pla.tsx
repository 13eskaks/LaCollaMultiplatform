import { useState } from 'react'
import { Alert, Linking, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { confirma } from '@/lib/confirma'
import { useAlEntrar } from '@/lib/dades'
import { supabase } from '@/lib/supabase'
import { idiomaData } from '@/lib/temps'
import { colors, radius, spacing, surfaces, typography } from '@/theme'
import { QuiVe } from '@/components/QuiVe'
import { Button } from '@/components/ui/Button'
import { DatePicker } from '@/components/ui/DatePicker'
import { Emoji } from '@/components/ui/Emoji'
import { Full } from '@/components/ui/Full'
import { Icon } from '@/components/ui/Icon'
import { Reordenable } from '@/components/ui/Reordenable'
import { Input } from '@/components/ui/Input'
import { LocationInput } from '@/components/ui/LocationInput'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'
import { TriaEmoji } from '@/components/ui/TriaEmoji'

interface Pas { id?: string; dia: number; ordre: number; hora: string | null; emoji: string; titol: string; lloc: string | null; lloc_lat: number | null; lloc_lng: number | null; nota: string | null; amagat_a: string[] }

const RAPIDS: [string, string][] = [['🥘', 'menjar'], ['🍻', 'copes'], ['🎂', 'pastis'], ['🎁', 'regal'], ['🎤', 'musica'], ['🎮', 'jocs'], ['🚗', 'eixida'], ['📍', 'altre']]
const EMOJIS = ['🥘', '🍕', '🍽️', '🍻', '☕', '🎂', '🎁', '🎤', '🎮', '🏠', '🚗', '📍']
// La matinada va després de la nit
const nit = (h: string) => (h < '06:00' ? `3${h}` : `1${h}`)
const perOrdre = (a: Pas, b: Pas) => a.dia - b.dia || a.ordre - b.ordre
/** Al final del seu dia; amb hora, just davant del primer que és més tard. Els que no en tenen no es mouen. */
function lloc(passos: Pas[], p: Pas) {
  const d = passos.filter(x => x.dia === p.dia && x.id !== p.id)
  const i = p.hora ? d.findIndex(x => x.hora && nit(x.hora) > nit(p.hora!)) : -1
  return i < 0 ? (d.at(-1)?.ordre ?? 0) + 1 : ((d[i - 1]?.ordre ?? d[i].ordre - 2) + d[i].ordre) / 2
}
const dos = (n: number) => String(n).padStart(2, '0')

/** El pla de l'event, pas a pas. Cada pas es pot amagar a qui siga. */
export function Pla({ event, edita, jo }: { event: { id: string; colla_id: string; data_inici: string; data_fi?: string | null; aniversari_de?: string | null; exclosos?: string[] }; edita: boolean; jo: string | null }) {
  const { t } = useTranslation()
  const [passos, setPassos] = useState<Pas[] | null>(null)
  const [obert, setObert] = useState<Pas | null>(null)
  const [guardant, setGuardant] = useState(false)
  const [editant, setEditant] = useState(false)
  const carrega = async () => {
    const { data } = await supabase.from('event_passos').select('id, dia, ordre, hora, emoji, titol, lloc, lloc_lat, lloc_lng, nota, amagat_a').eq('event_id', event.id)
    if (data) setPassos((data as Pas[]).sort(perOrdre))
  }
  useAlEntrar(carrega, [event.id])

  if (!passos || (!passos.length && !edita)) return null
  const inici = new Date(event.data_inici)
  const elDia = (n: number) => new Date(inici.getFullYear(), inici.getMonth(), inici.getDate() + n)
  const nomDia = (n: number, curt?: boolean) => elDia(n).toLocaleDateString(idiomaData(), { weekday: curt ? 'short' : 'long', day: 'numeric', ...(curt ? {} : { month: 'long' }) })
  const fi = event.data_fi ? new Date(event.data_fi) : inici
  const ultim = Math.max(0, Math.round((+new Date(fi.getFullYear(), fi.getMonth(), fi.getDate()) - +elDia(0)) / 86400000), ...passos.map(p => p.dia), obert?.dia ?? 0)
  const dies = [...new Set(passos.map(p => p.dia))]
  const quan = (p: Pas) => { const [h, m] = p.hora!.split(':').map(Number); return +elDia(p.dia + (h < 6 ? 1 : 0)) + (h * 60 + m) * 60000 }
  const actual = passos.filter(p => p.hora && quan(p) <= Date.now() && Date.now() - quan(p) < 10 * 3600000).pop()
  const editable = edita && (editant || !passos.length)
  const canvia = (p: Partial<Pas>) => setObert(o => o && { ...o, ...p })
  const nou = (emoji: string, clau: string) => setObert({ dia: passos.at(-1)?.dia ?? 0, ordre: 0, hora: null, emoji, titol: clau === 'altre' ? '' : t(`pla.${clau}`), lloc: null, lloc_lat: null, lloc_lng: null, nota: null, amagat_a: [] })
  const mapa = (p: Pas) => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.lloc_lat != null ? `${p.lloc_lat},${p.lloc_lng}` : p.lloc!)}`).catch(() => {})

  async function guarda() {
    const { id, ...fila } = obert!
    const abans = passos!.find(p => p.id === id)
    setGuardant(true)
    const dades = { ...fila, titol: fila.titol.trim(), lloc: fila.lloc?.trim() || null, ordre: abans && abans.dia === fila.dia && (abans.hora === fila.hora || !fila.hora) ? abans.ordre : lloc(passos!, obert!), nota: fila.nota?.trim() || null }
    const { error } = id ? await supabase.from('event_passos').update(dades).eq('id', id) : await supabase.from('event_passos').insert({ ...dades, event_id: event.id })
    setGuardant(false)
    if (error) { Alert.alert(t('common.error'), error.message); return }
    if (!passos!.length) setEditant(true)
    setObert(null); carrega()
  }
  async function mou(dia: number, nous: Pas[]) {
    const vells = passos!.filter(p => p.dia === dia)
    const mogut = nous.find(p => { const a = vells.filter(x => x !== p), b = nous.filter(x => x !== p); return vells.indexOf(p) !== nous.indexOf(p) && a.every((x, i) => x === b[i]) })
    if (!mogut) return
    const i = nous.indexOf(mogut), abans = nous[i - 1]?.ordre, despres = nous[i + 1]?.ordre
    const ordre = abans == null ? despres - 1 : despres == null ? abans + 1 : (abans + despres) / 2
    setPassos(passos!.map(p => (p === mogut ? { ...p, ordre } : p)).sort(perOrdre))
    const { error } = await supabase.from('event_passos').update({ ordre }).eq('id', mogut.id!)
    if (error) { Alert.alert(t('common.error'), error.message); carrega() }
  }
  async function esborra(p: Pas) {
    if (!(await confirma(t('pla.esborra'), p.titol, t('common.delete'), t('common.cancel')))) return
    const { error } = await supabase.from('event_passos').delete().eq('id', p.id!)
    if (error) { Alert.alert(t('common.error'), error.message); return }
    setObert(null); carrega()
  }

  const h = obert?.hora?.split(':').map(Number)
  return (
    <View style={{ gap: spacing[3] }}>
      <View style={styles.cap}>
        <Text style={styles.titol} accessibilityRole="header">{t('pla')}</Text>
        {edita && passos.length > 0 && <Button size="sm" variant={editant ? 'primary' : 'secondary'} icon={editant ? 'check' : 'pencil-simple'} label={t(editant ? 'pla.fet' : 'common.edit')} onPress={() => setEditant(!editant)} />}
      </View>
      <View style={styles.targeta}>
        {dies.map(d => {
          const del = passos.filter(p => p.dia === d)
          return (
            <View key={d}>
              {ultim > 0 && <Text style={[styles.dia, d !== dies[0] && styles.afigJunta]}>{nomDia(d)}</Text>}
              <Reordenable items={del} clau={p => p.id!} onReordena={n => mou(d, n)} renderItem={(p, i, nansa, movent) => (
                <View style={[styles.pas, movent && styles.movent]}>
                  <Tap style={styles.pasToc} disabled={!editable} onPress={() => setObert(p)} accessibilityLabel={[p.hora, p.titol].filter(Boolean).join(' ')}>
                    <Text style={[styles.hora, p === actual && { color: colors.primary[600] }]}>{p.hora ?? ''}</Text>
                    <View style={styles.eix}>
                      {i > 0 && !movent && <View style={[styles.linia, { top: 0, height: 18 }]} />}
                      {i < del.length - 1 && !movent && <View style={[styles.linia, { top: 40, bottom: 0 }]} />}
                      <View style={[styles.punt, p === actual && styles.puntActual]}><Emoji e={p.emoji} size={28} /></View>
                    </View>
                    <View style={styles.pasCos}>
                      <Text style={styles.pasTitol}>{p.titol}</Text>
                      {p.nota && <Text style={styles.sub}>{p.nota}</Text>}
                      {p.lloc && <Tap style={styles.lloc} hitSlop={8} onPress={() => mapa(p)}><Icon name="map-pin" size={16} color={colors.primary[600]} /><Text style={styles.llocText}>{p.lloc}</Text></Tap>}
                      {p.amagat_a.length > 0 && <View style={styles.lloc}><Icon name="eye-slash" size={16} color={colors.gold[700]} /><Text style={[styles.sub, { color: colors.gold[700] }]}>{t('pla.secret')}</Text></View>}
                    </View>
                  </Tap>
                  {editable && <Tap style={styles.boto} onPress={() => esborra(p)} accessibilityLabel={`${t('pla.esborra')} ${p.titol}`}><Icon name="trash" size={19} color={colors.danger[500]} /></Tap>}
                  {editable && del.length > 1 && <View {...nansa} style={[styles.boto, nansa.style]} accessibilityLabel={t('pla.mou', { que: p.titol })}><Icon name="dots-six-vertical" size={24} color={colors.gray[500]} /></View>}
                </View>
              )} />
            </View>
          )
        })}
        {editable && (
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
            <TriaEmoji key={obert.id ?? 'nou'} valor={obert.emoji} rapids={EMOJIS} onChange={emoji => canvia({ emoji })} />
            <Input label={t('pla.que')} value={obert.titol} onChangeText={titol => canvia({ titol })} maxLength={60} placeholder={t('pla.que.ph')} />
            <View style={{ gap: spacing[2] }}>
              <Text style={styles.etiqueta}>{t('pla.dia')}</Text>
              <View style={styles.dies}>
                {Array.from({ length: Math.min(ultim + 2, 61) }, (_, n) => (
                  <Tap key={n} style={[styles.xip, n === obert.dia && styles.xipTriat]} onPress={() => canvia({ dia: n })} accessibilityRole="radio" accessibilityState={{ checked: n === obert.dia }}>
                    <Text style={[styles.xipText, n === obert.dia && { color: colors.white }]}>{nomDia(n, true)}</Text>
                  </Tap>
                ))}
              </View>
            </View>
            <DatePicker label={t('pla.hora')} mode="time" value={h ? new Date(2024, 0, 1, h[0], h[1]) : null} onChange={d => canvia({ hora: `${dos(d.getHours())}:${dos(d.getMinutes())}` })} onClear={() => canvia({ hora: null })} />
            <LocationInput label={t('pla.lloc')} value={obert.lloc ?? ''} collaId={event.colla_id} placeholder={t('pla.lloc.ph')}
              onChangeText={v => canvia({ lloc: v.slice(0, 200), lloc_lat: null, lloc_lng: null })} onSelect={l => canvia({ lloc: l.nom, lloc_lat: l.lat, lloc_lng: l.lng })} />
            <Input label={t('pla.nota')} value={obert.nota ?? ''} onChangeText={nota => canvia({ nota })} maxLength={200} placeholder={t('pla.nota.ph')} />
            {event.aniversari_de && event.aniversari_de !== jo && !event.exclosos?.includes(event.aniversari_de) && obert.amagat_a.length === 0 && (
              <Button variant="secondary" icon="eye-slash" label={t('pla.sorpresa')} onPress={() => canvia({ amagat_a: [event.aniversari_de!] })} />
            )}
            <QuiVe collaId={event.colla_id} que="pas" exclosos={obert.amagat_a} onChange={amagat_a => canvia({ amagat_a })} />
            {obert.id && <Button variant="ghost" icon="trash" label={t('pla.esborra')} onPress={() => esborra(obert)} />}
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
  cap:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 },
  dia:        { ...typography.label, color: colors.primary[700], paddingHorizontal: spacing[4], paddingTop: spacing[4] },
  pasToc:     { flex: 1, flexDirection: 'row' },
  movent:     { backgroundColor: colors.primary[50] },
  boto:       { width: 40, alignItems: 'center', justifyContent: 'center' },
  etiqueta:   { ...typography.label, color: colors.gray[700] },
  dies:       { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  xip:        { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing[4], borderRadius: 22, borderWidth: 1.5, borderColor: colors.gray[200] },
  xipTriat:   { borderColor: colors.primary[600], backgroundColor: colors.primary[600] },
  xipText:    { ...typography.body, fontWeight: '600', color: colors.gray[700] },
})
