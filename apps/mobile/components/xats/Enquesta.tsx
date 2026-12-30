import { useState } from 'react'
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { triaFoto } from '@/lib/fotos'
import { avançaImatge, pujaAvançada } from '@/lib/upload'
import { colors, radius, spacing, typography } from '@/theme'
import type { Missatge } from '@/stores/xats'
import { Button, IconButton } from '@/components/ui/Button'
import { Full } from '@/components/ui/Full'
import { Icon } from '@/components/ui/Icon'
import { Image } from '@/components/ui/Image'
import { Input } from '@/components/ui/Input'
import { Tap } from '@/components/ui/Tap'
import { CampTitol } from '@/components/ui/CampTitol'
import { TextTitol } from '@/components/ui/Emoji'
import { Text } from '@/components/ui/Text'

export interface DadesEnquesta { opcions: string[]; fotos?: (string | null)[]; multi: boolean; vots: Record<string, { n: string; o: number[] }> }

export function Enquesta({ m, meu, jo, onVota, onQui, onFoto, onLlarg }: { m: Missatge; meu: boolean; jo?: string; onVota: (m: Missatge, opcions: number[]) => void; onQui: (m: Missatge) => void; onFoto?: (uri: string) => void; onLlarg?: (m: Missatge) => void }) {
  const { t } = useTranslation()
  const { opcions, fotos, multi, vots } = m.enquesta!
  const votants = Object.values(vots)
  const meus = (jo && vots[jo]?.o) || []
  const tinta = meu ? colors.white : colors.gray[900], suau = meu ? colors.primary[100] : colors.gray[500]
  const compte = opcions.map((_, i) => votants.filter(v => v.o.includes(i)).length)
  const maxim = Math.max(...compte)
  const ambFotos = !!fotos?.some(Boolean)
  return (
    <View style={styles.enquesta}>
      <TextTitol style={[styles.pregunta, { color: tinta }]}>{m.text}</TextTitol>
      <Text style={[styles.menut, { color: suau }]}>{t(multi ? 'enquesta.multi' : 'enquesta.una')}</Text>
      <View style={ambFotos ? styles.graella : { gap: spacing[2] }}>
        {opcions.map((o, i) => {
          const n = compte[i], triada = meus.includes(i), foto = fotos?.[i]
          const marca = (
            <View style={[styles.marca, { borderRadius: multi ? 6 : 12, borderColor: triada ? colors.gold[500] : ambFotos ? colors.white : suau }, ambFotos && styles.marcaFoto, triada && { backgroundColor: colors.gold[500] }]}>
              {triada && <Icon name="check" size={14} color={colors.gray[900]} />}
            </View>
          )
          return (
            <Tap key={i} style={ambFotos ? styles.opcioFoto : styles.opcio} disabled={!!m.estat} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: triada }} accessibilityLabel={`${o}, ${t('enquesta.vots', { count: n })}`}
              onLongPress={() => onLlarg?.(m)} onPress={() => onVota(m, triada ? meus.filter(x => x !== i) : multi ? [...meus, i] : [i])}>
              {ambFotos && (
                <View style={[styles.quadre, { backgroundColor: meu ? colors.primary[700] : colors.gray[100], borderColor: triada ? colors.gold[500] : 'transparent' }]}>
                  {foto ? <Image source={{ uri: foto }} style={StyleSheet.absoluteFill} /> : <Icon name="image" size={30} color={suau} />}
                  {marca}
                  {foto && onFoto && (
                    <Pressable onPress={() => onFoto(foto)} hitSlop={6} style={styles.amplia} accessibilityRole="button" accessibilityLabel={`${t('enquesta.amplia')} ${o}`}><Icon name="corners-out" size={16} color={colors.white} /></Pressable>
                  )}
                </View>
              )}
              <View style={styles.fila}>
                {!ambFotos && marca}
                <Text style={[styles.text, { color: tinta }]} numberOfLines={ambFotos ? 2 : undefined}>{o}</Text>
                <Text style={[styles.text, { color: tinta, flex: 0, fontWeight: '600' }]}>{n}</Text>
              </View>
              <View style={[styles.barra, { backgroundColor: meu ? colors.primary[700] : colors.gray[200] }, ambFotos && { marginLeft: 0 }]}>
                <View style={{ width: `${votants.length ? (n / votants.length) * 100 : 0}%`, height: 6, borderRadius: 3, backgroundColor: n && n === maxim ? colors.gold[500] : meu ? colors.primary[300] : colors.primary[400] }} />
              </View>
            </Tap>
          )
        })}
      </View>
      <Tap disabled={!votants.length} onPress={() => onQui(m)} style={styles.qui}>
        <Text style={[styles.menut, { color: suau, fontWeight: '600' }]}>{votants.length ? `${t('enquesta.vots', { count: votants.length })} · ${t('enquesta.qui')}` : t('enquesta.cap')}</Text>
      </Tap>
    </View>
  )
}

export function QuiHaVotat({ enquesta }: { enquesta: DadesEnquesta }) {
  const vots = Object.values(enquesta.vots)
  return (
    <>
      {enquesta.opcions.map((o, i) => {
        const qui = vots.filter(v => v.o.includes(i)).map(v => v.n)
        const foto = enquesta.fotos?.[i]
        return (
          <View key={i} style={styles.fila}>
            {foto ? <Image source={{ uri: foto }} style={styles.miniatura} /> : null}
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.quiOpcio}>{o} · {qui.length}</Text>
              <Text style={styles.quiNoms}>{qui.join(', ') || '–'}</Text>
            </View>
          </View>
        )
      })}
    </>
  )
}

interface Opcio { text: string; foto?: string }

export function FormEnquesta({ xatId, onCrea, onClose }: { xatId: string; onClose: () => void; onCrea: (pregunta: string, enquesta: DadesEnquesta) => void }) {
  const { t } = useTranslation()
  const [pregunta, setPregunta] = useState('')
  const [opcions, setOpcions] = useState<Opcio[]>([{ text: '' }, { text: '' }])
  const [multi, setMulti] = useState(false)
  const [enviant, setEnviant] = useState(false)
  const plena = (o: Opcio) => !!o.text.trim() || !!o.foto
  // Amb foto no cal escriure res: es dirà 1, 2, 3…
  const bones = opcions.filter(plena).map((o, i) => ({ foto: o.foto, text: o.text.trim() || String(i + 1) }))
    .filter((o, i, totes) => o.foto || totes.findIndex(x => x.text === o.text) === i)
  // Sempre queda una buida al final per a l'opció següent
  const canvia = (i: number, part: Partial<Opcio>) => setOpcions(os => {
    const n = os.map((o, k) => (k === i ? { ...o, ...part } : o))
    return plena(n[n.length - 1]) && n.length < 12 ? [...n, { text: '' }] : n
  })

  async function posaFoto(i: number) {
    const f = await triaFoto({ aspecte: [1, 1] })
    if (!f) return
    avançaImatge('xat-imatges', `${xatId}/enquesta`, f.uri)
    canvia(i, { foto: f.uri })
  }

  async function envia() {
    setEnviant(true)
    try {
      const fotos = await Promise.all(bones.map(o => (o.foto ? pujaAvançada('xat-imatges', `${xatId}/enquesta`, o.foto) : null)))
      onCrea(pregunta.trim(), { opcions: bones.map(o => o.text), ...(fotos.some(Boolean) ? { fotos } : {}), multi, vots: {} })
    } catch (e: any) { Alert.alert(t('xat.foto.error'), e.message); setEnviant(false) }
  }

  return (
    <Full visible onClose={onClose} title={t('enquesta.nova')}
      peu={<Button size="lg" label={t('enquesta.envia')} loading={enviant} disabled={!pregunta.trim() || bones.length < 2} onPress={envia} />}>
      <CampTitol label={t('enquesta.pregunta')} value={pregunta} onChangeText={setPregunta} maxLength={200} autoFocus placeholder={t('enquesta.pregunta.ph')} />
      <View style={{ gap: spacing[3] }}>
        <View style={{ gap: 2 }}>
          <Text style={styles.etiqueta}>{t('enquesta.opcions')}</Text>
          <Text style={styles.ajuda}>{t('enquesta.fotos.sub')}</Text>
        </View>
        {opcions.map((o, i) => (
          <View key={i} style={[styles.fila, { gap: spacing[3] }]}>
            <Tap style={[styles.posaFoto, o.foto ? styles.ambFoto : null]} onPress={() => posaFoto(i)} accessibilityLabel={t(o.foto ? 'enquesta.foto.canvia' : 'enquesta.foto', { n: i + 1 })}>
              {o.foto ? <Image source={{ uri: o.foto }} style={StyleSheet.absoluteFill} /> : <Icon name="camera" size={22} color={colors.primary[600]} />}
            </Tap>
            <View style={{ flex: 1 }}><Input value={o.text} onChangeText={text => canvia(i, { text })} maxLength={100} placeholder={t('enquesta.opcio', { n: i + 1 })} accessibilityLabel={t('enquesta.opcio', { n: i + 1 })} /></View>
            {opcions.length > 2 && plena(o) && <IconButton icon="x" size={18} label={t('enquesta.lleva', { n: i + 1 })} onPress={() => setOpcions(os => os.filter((_, k) => k !== i))} />}
          </View>
        ))}
      </View>
      <View style={[styles.fila, { minHeight: 48 }]}>
        <Text style={[styles.text, { color: colors.gray[800] }]}>{t('enquesta.permetMulti')}</Text>
        <Switch value={multi} onValueChange={setMulti} trackColor={{ true: colors.primary[600], false: colors.gray[300] }} thumbColor={colors.white} accessibilityLabel={t('enquesta.permetMulti')} />
      </View>
    </Full>
  )
}

const styles = StyleSheet.create({
  enquesta:  { width: 276, padding: 14, paddingBottom: 0, gap: spacing[3] },
  pregunta:  { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  menut:     { fontSize: 13, lineHeight: 18, marginTop: -spacing[2] },
  opcio:     { minHeight: 48, justifyContent: 'center', gap: 7 },
  graella:   { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: spacing[4] },
  opcioFoto: { width: 119, gap: 6 },
  quadre:    { width: 119, height: 119, borderRadius: radius.md, borderWidth: 3, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  amplia:    { position: 'absolute', right: 5, bottom: 5, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.overlay },
  fila:      { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  marca:     { width: 24, height: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  marcaFoto: { position: 'absolute', left: 6, top: 6, backgroundColor: 'rgba(12, 20, 48, 0.35)' },
  text:      { fontSize: 16, lineHeight: 21, flex: 1 },
  barra:     { height: 6, borderRadius: 3, marginLeft: 32 },
  qui:       { minHeight: 34, justifyContent: 'center', paddingTop: spacing[2] },
  miniatura: { width: 56, height: 56, borderRadius: radius.sm, marginRight: spacing[1] },
  quiOpcio:  { ...typography.body, fontWeight: '600', color: colors.gray[900] },
  quiNoms:   { ...typography.body, color: colors.gray[600] },
  etiqueta:  { ...typography.label, color: colors.gray[700] },
  ajuda:     { ...typography.bodySm, color: colors.gray[500] },
  posaFoto:  { width: 54, height: 54, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary[50] },
  ambFoto:   { backgroundColor: colors.gray[100] },
})
