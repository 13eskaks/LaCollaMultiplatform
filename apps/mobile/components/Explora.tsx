import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useAlEntrar } from '@/lib/dades'
import { distancia, onEstic, potUbicar, puntDelPoble, type Punt } from '@/lib/mapes'
import { getUsuari, supabase } from '@/lib/supabase'
import { useDataCache } from '@/stores/dataCache'
import { colors, radius, spacing, surfaces, typography } from '@/theme'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Emoji } from '@/components/ui/Emoji'
import { Icon } from '@/components/ui/Icon'
import { Image } from '@/components/ui/Image'
import { Input } from '@/components/ui/Input'
import { Mapa } from '@/components/ui/Mapa'
import { Modal } from '@/components/ui/Modal'
import { Enrajolat, Rajola } from '@/components/ui/Rajola'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

export interface CollaPublica {
  id: string; nom: string; localitat: string | null; comarca: string | null
  avatar_url: string | null; portada_url: string | null; latitud: number | null; longitud: number | null
}
type Situada = CollaPublica & { punt: Punt | null; km: number | null }
interface Lloc { punt: Punt; colles: Situada[] }

export const CAMPS_COLLA = 'id, nom, localitat, comarca, avatar_url, portada_url, latitud, longitud'
const PAGINA = 20
const pla = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Un punt per lloc: dos colles del mateix poble no es tapen. */
function llocsDe(colles: Situada[]): Lloc[] {
  const m = new Map<string, Lloc>()
  for (const c of colles) {
    if (!c.punt) continue
    const clau = `${c.punt.lat.toFixed(2)},${c.punt.lon.toFixed(2)}`
    const l = m.get(clau)
    if (l) l.colles.push(c); else m.set(clau, { punt: c.punt, colles: [c] })
  }
  return [...m.values()]
}

/** `petit`: la vista prèvia, amb punts sense nom perquè no es tapen. */
function html(llocs: Lloc[], jo: Punt | null, petit = false) {
  const punts = llocs.map(l => ({ p: [l.punt.lat, l.punt.lon], t: l.colles.length > 1 ? `${l.colles[0].localitat ?? l.colles[0].nom} · ${l.colles.length}` : l.colles[0].nom }))
  // Amb ubicació, s'enquadren les cinc més pròximes: venen ja ordenades
  const quadre = (jo ? [[jo.lat, jo.lon], ...punts.slice(0, 5).map(x => x.p)] : punts.map(x => x.p))
  const js = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c')
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>body{margin:0;background:#e6ecf5}#map{height:100vh;background:#e6ecf5}
.pin{display:flex;flex-direction:column;align-items:center;width:max-content;transform:translate(-50%,-100%);font:600 13px system-ui,sans-serif}
.pin b{background:${colors.primary[600]};color:#fff;padding:5px 10px;border-radius:8px;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;box-shadow:0 2px 6px rgba(16,24,64,.3)}
.pin i{width:0;height:0;border:7px solid transparent;border-top-color:${colors.primary[600]};border-bottom:0}
.punt{width:14px;height:14px;border-radius:50%;background:${colors.primary[600]};border:3px solid #fff;box-shadow:0 1px 5px rgba(16,24,64,.45)}
.jo{width:16px;height:16px;border-radius:50%;background:${colors.gold[500]};border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.4)}</style></head><body><div id="map"></div><script>
const map=L.map('map',{zoomControl:false});
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap',maxZoom:18}).addTo(map);
${js(punts)}.forEach((x,i)=>{if(${petit})return L.marker(x.p,{icon:L.divIcon({className:'punt',iconSize:[14,14]})}).addTo(map);const d=document.createElement('div');d.className='pin';const b=document.createElement('b');b.textContent=x.t;d.append(b,document.createElement('i'));
L.marker(x.p,{icon:L.divIcon({html:d,className:'',iconSize:[0,0]}),title:x.t}).addTo(map).on('click',()=>window.ReactNativeWebView.postMessage(String(i)))});
${jo ? `L.marker(${js([jo.lat, jo.lon])},{icon:L.divIcon({className:'jo',iconSize:[16,16]}),interactive:false}).addTo(map);` : ''}
map.fitBounds(${js(quadre)},{padding:${petit ? '[28,28]' : '[60,50]'},maxZoom:12});
</script></body></html>`
}

/** Colles públiques: les més pròximes primer, al mapa i en llista, i crear-ne una. */
export function Explora({ colles: donades, cerca: cercaFora, onCrea, creaDalt }: {
  /** Sense `colles`, les carrega i lleva les que ja són meues */
  colles?: CollaPublica[]
  /** Si la pantalla ja té buscador */
  cerca?: string
  onCrea: () => void
  creaDalt?: boolean
}) {
  const { t } = useTranslation()
  const router = useRouter()
  const guardades = useDataCache(s => s._d.explora?.v) as CollaPublica[] | undefined
  const [cercaPropia, setCerca] = useState('')
  const [jo, setJo] = useState<Punt | null>(null)
  const [buscant, setBuscant] = useState(false)
  const [pobles, setPobles] = useState<Record<string, Punt | null>>({})
  const [mapa, setMapa] = useState(false)
  const [triat, setTriat] = useState<Lloc | null>(null)
  const [mostra, setMostra] = useState(PAGINA)

  const colles = donades ?? guardades
  const q = pla((cercaFora ?? cercaPropia).trim())

  useAlEntrar(useCallback(async () => {
    if (donades) return
    const { data: { user } } = await getUsuari()
    const [publiques, meues] = await Promise.all([
      // ponytail: es filtra i s'ordena al mòbil; amb més de 300 colles caldrà fer-ho al servidor
      supabase.from('colles').select(CAMPS_COLLA).eq('estat', 'activa').order('nom').limit(300),
      user ? supabase.from('colla_membres').select('colla_id').eq('user_id', user.id) : null,
    ])
    if (publiques.error) return
    const fora = new Set((meues?.data ?? []).map((m: any) => m.colla_id))
    useDataCache.getState().put('explora', publiques.data.filter(c => !fora.has(c.id)))
  }, [!donades]), [!donades])

  // Les que no han marcat el punt van al centre del seu poble. D'una en una, com demana OpenStreetMap.
  useEffect(() => {
    let viu = true
    const falten = [...new Set((colles ?? []).filter(c => c.latitud == null && c.localitat).map(c => c.localitat!))].filter(l => !(l in pobles)).slice(0, 10)
    if (!falten.length) return
    ;(async () => {
      const nous: Record<string, Punt | null> = {}
      for (const l of falten) {
        nous[l] = await puntDelPoble(l).catch(() => null)
        if (!viu) return
      }
      setPobles(p => ({ ...p, ...nous }))
    })()
    return () => { viu = false }
  }, [colles])

  const llista = useMemo(() => {
    const r: Situada[] = (colles ?? []).filter(c => !q || [c.nom, c.localitat, c.comarca].some(x => x && pla(x).includes(q))).map(c => {
      const punt = c.latitud != null && c.longitud != null ? { lat: c.latitud, lon: c.longitud } : pobles[c.localitat ?? ''] ?? null
      return { ...c, punt, km: jo && punt ? distancia(jo, punt) : null }
    })
    return jo ? r.sort((a, b) => (a.km ?? 1e9) - (b.km ?? 1e9)) : r
  }, [colles, q, pobles, jo])
  const llocs = useMemo(() => llocsDe(llista), [llista])
  const codi = useMemo(() => (llocs.length ? { previ: html(llocs, jo, true), gran: html(llocs, jo) } : null), [llocs, jo])
  const toca = useCallback((d: string) => { const l = llocs[+d]; if (l) setTriat(l) }, [llocs])

  async function prop() {
    if (jo) return setJo(null)
    setBuscant(true)
    try { setJo(await onEstic()) } catch { Alert.alert(t('explora.sensePermis'), t('explora.sensePermis.sub')) }
    setBuscant(false)
  }

  const obri = (c: CollaPublica) => { setMapa(false); setTriat(null); router.push(`/colla/${c.id}/landing` as any) }
  const onEs = (c: Situada) => [c.localitat ?? c.comarca, c.km == null ? null : c.km < 1 ? t('explora.moltProp') : t('explora.km', { km: Math.round(c.km) })].filter(Boolean).join(' · ')

  const crea = (
    <Tap style={styles.crea} onPress={onCrea} accessibilityRole="button">
      <Rajola llavor="Manises" size={56} dins={<Emoji e="🏰" size={30} />} />
      <View style={{ flex: 1 }}>
        <Text style={styles.creaTitol}>{t('explora.crea')}</Text>
        <Text style={styles.creaSub}>{t('explora.crea.sub')}</Text>
      </View>
      <Icon name="caret-right" size={18} color={colors.white} />
    </Tap>
  )

  return (
    <View style={styles.tot}>
      {creaDalt && crea}
      {cercaFora === undefined && (
        <Input icon="magnifying-glass" value={cercaPropia} onChangeText={setCerca} placeholder={t('explora.cerca')} accessibilityLabel={t('explora.cerca')}
          rightIcon={cercaPropia ? 'x-circle' : undefined} rightIconLabel={t('common.delete')} onRightIconPress={() => setCerca('')} />
      )}
      <View style={styles.cap}>
        <Text style={styles.titol} accessibilityRole="header">{t(jo ? 'explora.propTeu' : 'explora.colles')}</Text>
        {potUbicar && llista.length > 0 && <Button size="sm" variant={jo ? 'primary' : 'secondary'} icon="navigation-arrow" label={t('explora.prop')} loading={buscant} onPress={prop} />}
      </View>

      {codi && (
        <View style={styles.mapa}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none"><Mapa html={codi.previ} /></View>
          <Tap style={styles.sobre} onPress={() => setMapa(true)} accessibilityRole="button" accessibilityLabel={t('explora.mapa')}>
            <View style={styles.boto}><Icon name="map-trifold" size={18} color={colors.primary[600]} /><Text style={styles.botoText}>{t('explora.mapa')}</Text></View>
          </Tap>
        </View>
      )}

      {!colles && <Skeleton height={120} />}
      {colles && llista.length === 0 && <Text style={styles.res}>{q ? t('explora.res', { q: (cercaFora ?? cercaPropia).trim() }) : t('explora.buit')}</Text>}
      <View style={styles.graella}>
        {llista.slice(0, mostra).map(c => (
          <Tap key={c.id} style={styles.colla} onPress={() => obri(c)}>
            <View style={styles.foto}>{c.portada_url ? <Image source={{ uri: c.portada_url }} style={StyleSheet.absoluteFill} /> : <Enrajolat llavor={c.nom} mida={42} />}</View>
            <Avatar name={c.nom} uri={c.avatar_url} size="md" border style={styles.avatar} />
            <Text style={styles.nom} numberOfLines={1}>{c.nom}</Text>
            <Text style={styles.meta} numberOfLines={2}>{onEs(c)}</Text>
          </Tap>
        ))}
      </View>
      {llista.length > mostra && <Button variant="secondary" label={t('explora.mes')} onPress={() => setMostra(n => n + PAGINA)} />}
      {!creaDalt && crea}

      <Modal visible={mapa} animationType="slide" onRequestClose={() => setMapa(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.white }}>
          <ScreenHeader title={t('explora.mapa.titol')} backIcon="x" onBack={() => { setMapa(false); setTriat(null) }} />
          {codi && <Mapa html={codi.gran} onMissatge={toca} />}
          <ScrollView style={styles.peu} contentContainerStyle={{ padding: spacing[4], gap: spacing[3] }}>
            {!triat && <Text style={styles.ajuda}>{t('explora.mapa.toca')}</Text>}
            {triat?.colles.map(c => (
              <Tap key={c.id} style={styles.fila} onPress={() => obri(c)}>
                <Avatar name={c.nom} uri={c.avatar_url} size="md" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.filaNom} numberOfLines={1}>{c.nom}</Text>
                  <Text style={styles.ajuda} numberOfLines={1}>{onEs(c)}</Text>
                </View>
                <Icon name="caret-right" size={18} color={colors.gray[400]} />
              </Tap>
            ))}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  tot:       { paddingHorizontal: spacing.screenH, gap: spacing[4] },
  cap:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 },
  titol:     { ...typography.h2, color: colors.gray[900] },
  mapa:      { height: 190, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.gray[100], ...surfaces.card },
  sobre:     { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', alignItems: 'flex-end', padding: spacing[3], paddingBottom: spacing[6] },
  boto:      { flexDirection: 'row', alignItems: 'center', gap: spacing[2], backgroundColor: colors.white, borderRadius: radius.sm, paddingHorizontal: spacing[3], minHeight: 38, ...surfaces.card },
  botoText:  { ...typography.label, color: colors.primary[600] },
  graella:   { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing[3] },
  colla:     { width: '48.3%', backgroundColor: colors.white, borderRadius: radius.md, overflow: 'hidden', paddingBottom: spacing[3], ...surfaces.card },
  foto:      { height: 84, backgroundColor: colors.primary[600] },
  avatar:    { marginTop: -24, marginLeft: spacing[3] },
  nom:       { ...typography.h3, color: colors.gray[900], paddingHorizontal: spacing[3], marginTop: 4 },
  meta:      { ...typography.bodySm, color: colors.gray[500], paddingHorizontal: spacing[3] },
  res:       { ...typography.body, color: colors.gray[500], textAlign: 'center', paddingVertical: spacing[6] },
  crea:      { flexDirection: 'row', alignItems: 'center', gap: spacing[3], backgroundColor: colors.primary[600], borderRadius: radius.md, padding: spacing[3], minHeight: 80 },
  creaTitol: { ...typography.h3, color: colors.white },
  creaSub:   { ...typography.bodySm, color: 'rgba(255,255,255,0.85)' },
  peu:       { flexGrow: 0, maxHeight: 240, borderTopWidth: 1, borderTopColor: colors.gray[200] },
  fila:      { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 56 },
  filaNom:   { ...typography.h3, color: colors.gray[900] },
  ajuda:     { ...typography.bodySm, color: colors.gray[500] },
})
