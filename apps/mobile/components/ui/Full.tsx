import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Modal } from '@/components/ui/Modal'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, radius, spacing, typography } from '@/theme'
import { Text } from './Text'
import { IconButton } from './Button'

/** Full inferior: formularis curts i menús. Es tanca tocant fora. */
export function Full({ visible, onClose, title, children }: {
  visible: boolean; onClose: () => void; title: string; children: React.ReactNode
}) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.fons} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Tancar" />
        <View style={styles.full} accessibilityViewIsModal>
          <View style={styles.cap}>
            <Text style={styles.titol} accessibilityRole="header">{title}</Text>
            <IconButton icon="x" label="Tancar" onPress={onClose} style={{ marginRight: -8 }} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + spacing[5], gap: spacing[4] }} style={{ flexGrow: 0 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  fons:  { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  full:  { backgroundColor: colors.white, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingHorizontal: spacing.screenH, paddingTop: spacing[3], maxHeight: '85%' },
  cap:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing[3] },
  titol: { ...typography.h2, color: colors.gray[900], flex: 1 },
})
