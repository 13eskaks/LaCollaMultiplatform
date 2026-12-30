import { Alert, Platform, Pressable, StyleSheet, View, type AlertButton } from 'react-native'
import { create } from 'zustand'
import { colors, radius, spacing, typography } from '@/theme'
import { Button } from './Button'
import { Modal } from './Modal'
import { TextTitol } from '@/components/ui/Emoji'
import { Text } from './Text'

interface Avis { titol: string; missatge?: string; botons: AlertButton[]; enTancar?: () => void }
const useAvisos = create<{ cua: Avis[] }>(() => ({ cua: [] }))

// Al navegador `Alert.alert` no fa res: ni els errors ni les preguntes es veien.
if (Platform.OS === 'web') {
  Alert.alert = (titol, missatge, botons, opcions) => useAvisos.setState(s => ({
    cua: [...s.cua, { titol, missatge, botons: botons?.length ? botons : [{ text: "D'acord" }], enTancar: opcions?.onDismiss }],
  }))
}

export function Avisos() {
  const avis = useAvisos(s => s.cua[0])
  if (Platform.OS !== 'web') return null
  const tanca = (b?: AlertButton) => {
    useAvisos.setState(s => ({ cua: s.cua.slice(1) }))
    if (b) b.onPress?.()
    else {
      const cancela = avis?.botons.find(x => x.style === 'cancel')
      if (cancela) cancela.onPress?.()
      else avis?.enTancar?.()
    }
  }
  if (!avis) return null // es munta en obrir: per damunt de qualsevol full
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => tanca()}>
      <View style={styles.fons}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => tanca()} accessibilityLabel="Tancar" />
        {avis && (
          <View style={styles.caixa} accessibilityRole="alert" accessibilityViewIsModal>
            <TextTitol style={styles.titol}>{avis.titol}</TextTitol>
            {avis.missatge ? <Text style={styles.text}>{avis.missatge}</Text> : null}
            <View style={[styles.botons, avis.botons.length > 2 && { flexDirection: 'column' }]}>
              {avis.botons.map((b, i) => (
                <Button key={i} label={b.text ?? "D'acord"} onPress={() => tanca(b)} style={avis.botons.length > 2 ? undefined : { flex: 1 }}
                  variant={b.style === 'cancel' ? 'secondary' : b.style === 'destructive' ? 'danger' : 'primary'} />
              ))}
            </View>
          </View>
        )}
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  fons:   { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing[6], backgroundColor: colors.overlay },
  caixa:  { width: '100%', maxWidth: 380, backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing[5], gap: spacing[2] },
  titol:  { ...typography.h2, color: colors.gray[900] },
  text:   { ...typography.body, color: colors.gray[700] },
  botons: { flexDirection: 'row', gap: spacing[3], marginTop: spacing[4] },
})
