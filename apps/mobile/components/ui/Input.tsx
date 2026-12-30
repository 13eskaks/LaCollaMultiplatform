import { useState } from 'react'
import { View, StyleSheet, type TextInputProps } from 'react-native'
import { colors, radius, typography } from '@/theme'
import { Text, TextInput } from './Text'
import { Tap } from './Tap'
import { Icon, type IconName } from './Icon'

interface InputProps extends TextInputProps {
  label?: string
  error?: string
  icon?: IconName
  /** Un botó o dibuix abans del text */
  esquerra?: React.ReactNode
  rightIcon?: IconName
  rightIconLabel?: string
  onRightIconPress?: () => void
}

export function Input({ label, error, icon, esquerra, rightIcon, rightIconLabel, onRightIconPress, style, multiline, onFocus, onBlur, ...props }: InputProps) {
  const [focused, setFocused] = useState(false)

  return (
    <View style={styles.wrapper}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={[styles.container, focused && styles.focused, !!error && styles.errorBorder]}>
        {esquerra}
        {icon && <Icon name={icon} size={19} color={colors.gray[400]} />}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.gray[400]}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          {...props}
          style={[styles.input, multiline && styles.multiline, style]}
          onFocus={e => { setFocused(true); onFocus?.(e) }}
          onBlur={e => { setFocused(false); onBlur?.(e) }}
        />
        {rightIcon && (
          <Tap onPress={onRightIconPress} hitSlop={10} accessibilityLabel={rightIconLabel ?? label}>
            <Icon name={rightIcon} size={20} color={colors.gray[500]} />
          </Tap>
        )}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper:     { gap: 8 },
  label:       { ...typography.label, color: colors.gray[700] },
  container:   { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: colors.gray[200], borderRadius: radius.md, backgroundColor: colors.white, paddingHorizontal: 16 },
  focused:     { borderColor: colors.primary[600] },
  errorBorder: { borderColor: colors.danger[500] },
  input:       { flex: 1, fontSize: 16, color: colors.gray[900], minHeight: 50, padding: 0 },
  multiline:   { paddingVertical: 12, minHeight: 96 },
  error:       { ...typography.bodySm, color: colors.danger[500] },
})
