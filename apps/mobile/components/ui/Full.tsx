import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Modal } from '@/components/ui/Modal'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, radius, spacing, typography } from '@/theme'
import { Text } from './Text'
import { IconButton } from './Button'

/** Full inferior: formularis curts i menús. Es tanca tocant fora. */
export function Full({ visible, onClose, title, children, peu }: {
  visible: boolean; onClose: () => void; title: string; children: React.ReactNode
  /** Sempre a la vista, també amb el teclat obert */
  peu?: React.ReactNode
}) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.fons} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Tancar" />
        <View style={styles.full} accessibilityViewIsModal>
          <View style={styles.tirador} />
          <View style={styles.cap}>
            <Text style={styles.titol} accessibilityRole="header">{title}</Text>
            <IconButton icon="x" label="Tancar" onPress={onClose} style={{ marginRight: -8 }} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing[6], paddingBottom: peu ? spacing[4] : insets.bottom + spacing[8], gap: spacing[6] }} style={{ flexGrow: 0 }}>
            {children}
          </ScrollView>
          {peu && <View style={[styles.peu, { paddingBottom: insets.bottom + spacing[4] }]}>{peu}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  fons:  { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  full:  { backgroundColor: colors.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '92%' },
  tirador: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.gray[200], marginTop: spacing[2] },
  cap:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing[6], paddingTop: spacing[3], paddingBottom: spacing[5] },
  titol: { ...typography.h1, color: colors.gray[900], flex: 1 },
  peu:   { paddingHorizontal: spacing[6], paddingTop: spacing[3], borderTopWidth: 1, borderTopColor: colors.gray[100] },
})
