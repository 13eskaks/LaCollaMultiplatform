import { useEffect, useRef } from 'react'
import { ActivityIndicator, Platform, StyleSheet } from 'react-native'
import WebView from 'react-native-webview'
import { colors } from '@/theme'

/** Un mapa en HTML. Al navegador WebView no existix: va en un iframe. */
export function Mapa({ html, onMissatge }: { html: string; onMissatge?: (dades: string) => void }) {
  const marc = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    if (Platform.OS !== 'web' || !onMissatge) return
    const rep = (e: MessageEvent) => { if (e.source === marc.current?.contentWindow && typeof e.data === 'string') onMissatge(e.data) }
    window.addEventListener('message', rep)
    return () => window.removeEventListener('message', rep)
  }, [onMissatge])

  if (Platform.OS === 'web') {
    return <iframe ref={marc} title="Mapa" loading="lazy" sandbox="allow-scripts allow-popups" style={{ flex: 1, border: 0, width: '100%' }}
      srcDoc={html.replace('<head>', '<head><script>window.ReactNativeWebView={postMessage:d=>parent.postMessage(d,"*")}</script>')} />
  }
  return (
    <WebView style={{ flex: 1 }} source={{ html }} originWhitelist={['*']} startInLoadingState
      renderLoading={() => <ActivityIndicator style={StyleSheet.absoluteFill} color={colors.primary[600]} />}
      onMessage={e => onMissatge?.(e.nativeEvent.data)} />
  )
}
