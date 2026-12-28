import { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Modal, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import WebView from 'react-native-webview'
import { colors, spacing, typography } from '@/theme'
import { ScreenHeader } from './ScreenHeader'
import { Button } from './Button'
import { Text } from './Text'

const VALENCIA = { lat: 39.4699, lon: -0.3763 }

interface Props {
  visible: boolean
  initialLat?: number | null
  initialLon?: number | null
  onClose: () => void
  onConfirm: (lat: number, lon: number, localitat: string | null, comarca: string | null) => void
}

function mapa(lat: number, lon: number, zoom: number) {
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>body{margin:0}#map{height:100vh}</style></head><body><div id="map"></div><script>
const map=L.map('map').setView([${lat},${lon}],${zoom});
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(map);
const m=L.marker([${lat},${lon}],{draggable:true}).addTo(map);
const envia=()=>{const p=m.getLatLng();window.ReactNativeWebView.postMessage(JSON.stringify({lat:p.lat,lon:p.lng}))};
map.on('click',e=>{m.setLatLng(e.latlng);envia()});m.on('dragend',envia);
</script></body></html>`
}

/** Tria un punt al mapa: es toca o s'arrossega el marcador. */
export function LocationPickerModal({ visible, initialLat, initialLon, onClose, onConfirm }: Props) {
  const punt = useRef({ lat: VALENCIA.lat, lon: VALENCIA.lon })
  const [guardant, setGuardant] = useState(false)

  useEffect(() => {
    if (visible) punt.current = { lat: initialLat ?? VALENCIA.lat, lon: initialLon ?? VALENCIA.lon }
  }, [visible, initialLat, initialLon])

  // Només en obrir: si canviara mentre s'arrossega, el mapa es recarregaria
  const html = useMemo(
    () => mapa(initialLat ?? VALENCIA.lat, initialLon ?? VALENCIA.lon, initialLat ? 15 : 9),
    [visible], // eslint-disable-line react-hooks/exhaustive-deps
  )

  async function confirma() {
    const { lat, lon } = punt.current
    setGuardant(true)
    let localitat: string | null = null
    let comarca: string | null = null
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&zoom=12&accept-language=ca&lat=${lat}&lon=${lon}`,
        { headers: { 'User-Agent': 'LaCollaApp/1.0' } },
      )
      const a = (await res.json())?.address ?? {}
      localitat = a.city ?? a.town ?? a.village ?? a.municipality ?? null
      comarca = a.county ?? null
    } catch { /* sense nom del lloc, les coordenades valen igual */ }
    setGuardant(false)
    onConfirm(lat, lon, localitat, comarca)
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Tria el punt al mapa" backIcon="x" onBack={onClose} />
        <WebView
          style={{ flex: 1 }}
          source={{ html }}
          originWhitelist={['*']}
          startInLoadingState
          renderLoading={() => <ActivityIndicator style={StyleSheet.absoluteFill} color={colors.primary[600]} />}
          onMessage={e => { try { punt.current = JSON.parse(e.nativeEvent.data) } catch { /* missatge d'un altre origen */ } }}
        />
        <View style={styles.peu}>
          <Text style={styles.ajuda}>Toca el mapa o arrossega el marcador.</Text>
          <Button label="Guardar este punt" size="lg" loading={guardant} onPress={confirma} />
        </View>
      </SafeAreaView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  safe:  { flex: 1, backgroundColor: colors.white },
  peu:   { padding: spacing.screenH, gap: spacing[3] },
  ajuda: { ...typography.bodySm, color: colors.gray[500] },
})
