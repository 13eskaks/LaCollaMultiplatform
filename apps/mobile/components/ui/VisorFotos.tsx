import { useRef, useState } from 'react'
import { FlatList, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { colors, spacing, typography } from '@/theme'
import { IconButton } from './Button'
import { Image } from './Image'
import { Modal } from './Modal'
import { Text } from './Text'

export interface FotoVisor { uri: string; peu?: string }

/** Fotos a pantalla completa; es passa d'una a l'altra amb el dit. */
export function VisorFotos({ fotos, inici, onClose }: { fotos: FotoVisor[]; inici: number | null; onClose: () => void }) {
  return (
    <Modal visible={inici !== null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {inici !== null && <Passador fotos={fotos} inici={inici} onClose={onClose} />}
    </Modal>
  )
}

function Passador({ fotos, inici, onClose }: { fotos: FotoVisor[]; inici: number; onClose: () => void }) {
  const { t } = useTranslation()
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const [i, setI] = useState(inici)
  const llista = useRef<FlatList>(null)
  const ves = (n: number) => { setI(n); llista.current?.scrollToIndex({ index: n }) }
  const peu = fotos[i]?.peu
  return (
    <View style={styles.fons}>
      <FlatList ref={llista} data={fotos} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={(f, k) => `${k}${f.uri}`}
        initialScrollIndex={inici} getItemLayout={(_, k) => ({ length: width, offset: width * k, index: k })} windowSize={3} initialNumToRender={1}
        onScroll={e => { const n = Math.round(e.nativeEvent.contentOffset.x / width); if (n >= 0 && n < fotos.length) setI(n) }} scrollEventThrottle={64}
        renderItem={({ item }) => (
          <Pressable onPress={onClose} accessibilityLabel={t('common.close')} style={{ width, height, justifyContent: 'center' }}>
            <Image source={{ uri: item.uri }} resizeMode="contain" style={{ width, height: height - 140 }} accessibilityLabel={item.peu} />
          </Pressable>
        )} />
      <View style={[styles.cap, { top: insets.top + spacing[2] }]}>
        <IconButton icon="x" label={t('common.close')} color={colors.white} fons="rgba(255,255,255,0.16)" onPress={onClose} />
        {fotos.length > 1 && <Text style={styles.compte}>{i + 1} / {fotos.length}</Text>}
        <View style={{ width: 40 }} />
      </View>
      {Platform.OS === 'web' && i > 0 && <IconButton icon="caret-left" label={t('common.anterior')} color={colors.white} fons="rgba(255,255,255,0.16)" style={[styles.costat, { left: spacing[3] }]} onPress={() => ves(i - 1)} />}
      {Platform.OS === 'web' && i < fotos.length - 1 && <IconButton icon="caret-right" label={t('common.seguent')} color={colors.white} fons="rgba(255,255,255,0.16)" style={[styles.costat, { right: spacing[3] }]} onPress={() => ves(i + 1)} />}
      {peu ? <Text style={[styles.peu, { bottom: insets.bottom + spacing[6] }]}>{peu}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  fons:   { flex: 1, backgroundColor: 'rgba(6, 10, 22, 0.96)' },
  cap:    { position: 'absolute', left: spacing[4], right: spacing[4], flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  compte: { ...typography.label, color: colors.white },
  costat: { position: 'absolute', top: '50%', marginTop: -20 },
  peu:    { ...typography.body, position: 'absolute', left: spacing[6], right: spacing[6], color: colors.white, textAlign: 'center' },
})
