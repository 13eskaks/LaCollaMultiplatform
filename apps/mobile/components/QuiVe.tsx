import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { colors, radius, spacing, typography } from '@/theme'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Full } from '@/components/ui/Full'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Tap } from '@/components/ui/Tap'
import { Text } from '@/components/ui/Text'

interface Persona { id: string; nom: string; avatar_url: string | null }

/** A qui se li amaga l'event: no el veurà ni sabrà que existix. */
export function QuiVe({ collaId, creador, exclosos, onChange, que = 'event' }: { collaId: string; que?: 'event' | 'pas'; creador?: string | null; exclosos: string[]; onChange: (ids: string[]) => void }) {
  const { t } = useTranslation()
  const jo = useAuthStore(s => s.session?.user.id)
  const [gent, setGent] = useState<Persona[] | null>(null)
  const [obert, setObert] = useState(false)
  const [cerca, setCerca] = useState('')

  useEffect(() => {
    supabase.from('colla_membres').select('user_id, profiles(nom, cognoms, sobrenom, avatar_url)').eq('colla_id', collaId).eq('estat', 'actiu').then(({ data }) => {
      if (data) setGent((data as any[]).filter(m => m.user_id !== jo && m.user_id !== creador)
        .map(m => ({ id: m.user_id, nom: m.profiles?.sobrenom || [m.profiles?.nom, m.profiles?.cognoms].filter(Boolean).join(' '), avatar_url: m.profiles?.avatar_url ?? null }))
        .sort((a, b) => a.nom.localeCompare(b.nom)))
    })
  }, [collaId, jo, creador])

  const fora = (gent ?? []).filter(g => exclosos.includes(g.id))
  const veus = (gent ?? []).filter(g => g.nom.toLowerCase().includes(cerca.trim().toLowerCase()))
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.etiqueta}>{t('quive')}</Text>
      <Tap style={[styles.caixa, fora.length > 0 && styles.caixaFora]} onPress={() => setObert(true)}>
        {fora.length > 0
          ? <View style={{ flexDirection: 'row' }}>{fora.slice(0, 3).map((g, i) => <Avatar key={g.id} name={g.nom} uri={g.avatar_url} size="sm" style={i > 0 ? { marginLeft: -10 } : undefined} />)}</View>
          : <Icon name="users-three" size={24} color={colors.primary[600]} />}
        <View style={{ flex: 1 }}>
          <Text style={styles.valor}>{fora.length ? t('quive.menys', { noms: fora.map(g => g.nom).join(', ') }) : t('quive.tots')}</Text>
          <Text style={styles.sub}>{t(!fora.length ? 'quive.tots.sub' : que === 'pas' ? 'quive.menys.pas' : 'quive.menys.sub')}</Text>
        </View>
        <Icon name="caret-right" size={16} color={colors.gray[400]} />
      </Tap>
      <Full visible={obert} onClose={() => setObert(false)} title={t('quive.titol')} peu={<Button size="lg" label={exclosos.length ? t('quive.fet', { count: exclosos.length }) : t('quive.fetTots')} onPress={() => setObert(false)} />}>
        <Text style={styles.explica}>{t(que === 'pas' ? 'quive.explica.pas' : 'quive.explica')}</Text>
        {(gent?.length ?? 0) > 8 && <Input icon="magnifying-glass" value={cerca} onChangeText={setCerca} placeholder={t('common.search')} accessibilityLabel={t('common.search')} />}
        {!gent ? <ActivityIndicator color={colors.primary[600]} /> : gent.length === 0 ? <Text style={styles.explica}>{t('quive.ningu')}</Text> : (
          <View>
            {veus.map(g => {
              const no = exclosos.includes(g.id)
              return (
                <Tap key={g.id} style={styles.fila} accessibilityRole="checkbox" accessibilityState={{ checked: !no }} accessibilityLabel={g.nom} onPress={() => onChange(no ? exclosos.filter(x => x !== g.id) : [...exclosos, g.id])}>
                  <Avatar name={g.nom} uri={g.avatar_url} style={no ? { opacity: 0.4 } : undefined} />
                  <Text style={[styles.nom, no && styles.nomFora]}>{g.nom}</Text>
                  <Text style={[styles.sub, no && { color: colors.danger[500], fontWeight: '600' }]}>{t(no ? 'quive.no' : 'quive.si')}</Text>
                  <Icon name={no ? 'eye-slash' : 'check-circle'} size={24} color={no ? colors.danger[500] : colors.success[500]} />
                </Tap>
              )
            })}
          </View>
        )}
      </Full>
    </View>
  )
}

const styles = StyleSheet.create({
  etiqueta:  { ...typography.label, color: colors.gray[700] },
  caixa:     { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 64, paddingHorizontal: spacing[4], paddingVertical: spacing[3], borderWidth: 1.5, borderColor: colors.gray[200], borderRadius: radius.md },
  caixaFora: { borderColor: colors.gold[300], backgroundColor: colors.gold[50] },
  valor:     { ...typography.body, fontWeight: '600', color: colors.gray[900] },
  sub:       { ...typography.bodySm, color: colors.gray[500] },
  explica:   { ...typography.body, color: colors.gray[600] },
  fila:      { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 62 },
  nom:       { ...typography.body, fontWeight: '500', color: colors.gray[900], flex: 1 },
  nomFora:   { color: colors.gray[400], textDecorationLine: 'line-through' },
})
