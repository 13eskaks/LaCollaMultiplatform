import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { colors, radius, spacing, typography } from '@/theme'
import { Emoji, PanellEmojis } from './Emoji'
import { Icon } from './Icon'
import { Tap } from './Tap'
import { Text } from './Text'

/** Uns quants emojis a mà i un botó per a veure'ls tots. */
export function TriaEmoji({ valor, rapids, onChange }: { valor: string; rapids: string[]; onChange: (e: string) => void }) {
  const { t } = useTranslation()
  const [tots, setTots] = useState(false)
  const llista = rapids.includes(valor) ? rapids : [valor, ...rapids.slice(0, -1)]
  return (
    <View style={{ gap: spacing[2] }}>
      <View style={styles.fila}>
        {llista.map(e => (
          <Tap key={e} style={[styles.casella, e === valor && styles.triada]} onPress={() => onChange(e)} accessibilityLabel={e} accessibilityState={{ selected: e === valor }}><Emoji e={e} size={30} /></Tap>
        ))}
      </View>
      <Tap style={styles.tots} onPress={() => setTots(!tots)} accessibilityRole="button" accessibilityState={{ expanded: tots }}>
        <Icon name="smiley" size={20} color={colors.primary[600]} />
        <Text style={styles.totsText}>{t(tots ? 'emoji.menys' : 'emoji.tots')}</Text>
        <Icon name={tots ? 'caret-up' : 'caret-down'} size={16} color={colors.primary[600]} />
      </Tap>
      {tots && <PanellEmojis style={styles.panell} triat={valor} onTria={e => { onChange(e); setTots(false) }} />}
    </View>
  )
}

const styles = StyleSheet.create({
  fila:     { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[1] },
  casella:  { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  triada:   { borderColor: colors.primary[600], backgroundColor: colors.primary[50] },
  tots:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing[2], minHeight: 44, borderRadius: radius.md, backgroundColor: colors.gray[50] },
  totsText: { ...typography.body, fontWeight: '600', color: colors.primary[600] },
  panell:   { height: 340, borderTopWidth: 0, borderRadius: radius.md, overflow: 'hidden' },
})
