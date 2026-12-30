import { useState, type ComponentProps } from 'react'
import { StyleSheet } from 'react-native'
import { useTranslation } from 'react-i18next'
import { colors, radius } from '@/theme'
import { Button } from './Button'
import { Emoji, PanellEmojis, separaPrimer } from './Emoji'
import { Full } from './Full'
import { Icon } from './Icon'
import { Input } from './Input'
import { Tap } from './Tap'

type Props = Omit<ComponentProps<typeof Input>, 'value' | 'onChangeText' | 'multiline'> & { value: string; onChangeText: (v: string) => void }

/** Camp per a un títol, amb un botó per a posar-li un emoji davant. L'emoji es guarda dins del mateix text. */
export function CampTitol({ value, onChangeText, maxLength, ...props }: Props) {
  const { t } = useTranslation()
  const [obert, setObert] = useState(false)
  const [emoji, text] = separaPrimer(value)
  const posa = (e: string, tx = text) => onChangeText(e ? `${e} ${tx}` : tx)
  return (
    <>
      <Input {...props} value={text} maxLength={maxLength && maxLength - (emoji ? emoji.length + 1 : 0)} onChangeText={tx => posa(emoji, tx)}
        esquerra={(
          <Tap style={[styles.boto, !!emoji && styles.triat]} onPress={() => setObert(true)} accessibilityRole="button" accessibilityLabel={t('emoji.titol')}>
            {emoji ? <Emoji e={emoji} size={30} /> : <Icon name="smiley" size={24} color={colors.gray[500]} />}
          </Tap>
        )} />
      <Full visible={obert} onClose={() => setObert(false)} title={t('emoji.titol')} peu={emoji ? <Button variant="secondary" label={t('emoji.lleva')} onPress={() => { posa(''); setObert(false) }} /> : undefined}>
        <PanellEmojis nomesTeclat style={styles.panell} triat={emoji} onTria={e => { posa(e); setObert(false) }} />
      </Full>
    </>
  )
}

const styles = StyleSheet.create({
  boto:   { width: 44, height: 44, marginLeft: -10, marginRight: -4, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  triat:  { backgroundColor: colors.gray[50] },
  panell: { height: 420, borderTopWidth: 0, borderRadius: radius.md, overflow: 'hidden' },
})
