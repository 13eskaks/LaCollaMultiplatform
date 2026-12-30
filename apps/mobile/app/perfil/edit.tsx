import { useState } from 'react'
import { View, StyleSheet, ScrollView, Switch, Alert, FlatList, Dimensions } from 'react-native'
import { Modal } from '@/components/ui/Modal'
import { useTorna } from '@/lib/enrere'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { triaFoto } from '@/lib/fotos'
import { DiaMes } from '@/components/ui/DiaMes'
import { useTranslation } from 'react-i18next'
import { getUsuari, supabase } from '@/lib/supabase'
import { pujaImatge } from '@/lib/upload'
import { useAuthStore } from '@/stores/auth'
import { colors, typography, spacing, radius, surfaces } from '@/theme'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Avatar } from '@/components/ui/Avatar'
import { Text } from '@/components/ui/Text'
import { Tap } from '@/components/ui/Tap'
import { Image } from '@/components/ui/Image'
import { Icon } from '@/components/ui/Icon'
import { ScreenHeader } from '@/components/ui/ScreenHeader'

const SCREEN_W = Dimensions.get('window').width
const AVATAR_COLS = 4
const AVATAR_GAP = 8
const AVATAR_SIZE = (SCREEN_W - spacing.screenH * 2 - AVATAR_GAP * (AVATAR_COLS - 1)) / AVATAR_COLS

const SEEDS = [
  'Felix','Daisy','Lily','Luna','Zoe','Max','Leo','Mia',
  'Nova','Rex','Aria','Bolt','Echo','Finn','Gus','Ivy',
  'Jade','Kai','Lux','Mox','Nox','Ori','Pip','Quinn',
  'Raf','Sky','Taz','Uma','Vex','Wren','Xen','Yuki',
]
const STYLES = ['avataaars', 'bottts', 'fun-emoji', 'pixel-art']
const STYLE_LABEL_KEYS: Record<string, string> = {
  avataaars: 'perfil.edit.style.avataaars',
  bottts:    'perfil.edit.style.bottts',
  'fun-emoji': 'perfil.edit.style.funEmoji',
  'pixel-art': 'perfil.edit.style.pixelArt',
}

const PRESET_AVATARS = STYLES.flatMap(style =>
  SEEDS.map(seed => ({
    url: `https://api.dicebear.com/9.x/${style}/png?seed=${seed}&size=128`,
    style,
  }))
)

export default function EditPerfilScreen() {
  const router = useRouter()
  const torna = useTorna()
  const { t } = useTranslation()
  const { profile, loadProfile } = useAuthStore()
  const [nom, setNom] = useState(profile?.nom ?? '')
  const [cognoms, setCognoms] = useState(profile?.cognoms ?? '')
  const [sobrenom, setSobrenom] = useState(profile?.sobrenom ?? '')
  const [telefon, setTelefon] = useState(profile?.telefon ?? '')
  const [localitat, setLocalitat] = useState(profile?.localitat ?? '')
  const { obri } = useLocalSearchParams<{ obri?: string }>()
  const [aniversari, setAniversari] = useState<string | null>(profile?.aniversari ?? null)
  const [bio, setBio] = useState(profile?.bio ?? '')
  const [mostrarTelefon, setMostrarTelefon] = useState(profile?.show_telefon ?? false)
  const [visibleDirectori, setVisibleDirectori] = useState(profile?.visible_directori ?? true)
  const [acceptaMissatgesAltres, setAcceptaMissatgesAltres] = useState(profile?.rep_missatges_altres_colles ?? false)

  const [localAvatarUri, setLocalAvatarUri] = useState<string | null>(null)
  const [presetAvatarUrl, setPresetAvatarUrl] = useState<string | null>(null)
  const [showAvatarPicker, setShowAvatarPicker] = useState(false)
  const [activeStyle, setActiveStyle] = useState(STYLES[0])

  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const currentAvatarUri = localAvatarUri ?? presetAvatarUrl ?? profile?.avatar_url

  async function pickFromGallery() {
    const foto = await triaFoto({ aspecte: [1, 1], rodona: true })
    if (foto) {
      setLocalAvatarUri(foto.uri)
      setPresetAvatarUrl(null)
      setShowAvatarPicker(false)
    }
  }

  function selectPreset(url: string) {
    setPresetAvatarUrl(url)
    setLocalAvatarUri(null)
    setShowAvatarPicker(false)
  }

  function validate() {
    const e: Record<string, string> = {}
    if (!nom.trim()) e.nom = t('perfil.edit.error.nom')
    if (bio.length > 160) e.bio = t('perfil.edit.error.bio')
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleGuardar() {
    if (!validate()) return
    setLoading(true)
    try {
      const { data: { user } } = await getUsuari()
      if (!user) return

      let avatar_url = profile?.avatar_url

      if (localAvatarUri) {
        avatar_url = await pujaImatge('avatars', `${user.id}/avatar`, localAvatarUri)
      } else if (presetAvatarUrl) {
        avatar_url = presetAvatarUrl
      }

      const { error } = await supabase.from('profiles').update({
        nom: nom.trim(),
        cognoms: cognoms.trim() || null,
        sobrenom: sobrenom.trim() || null,
        telefon: telefon.trim() || null,
        localitat: localitat.trim() || null,
        bio: bio.trim() || null,
        aniversari,
        show_telefon: mostrarTelefon,
        visible_directori: visibleDirectori,
        rep_missatges_altres_colles: acceptaMissatgesAltres,
        avatar_url,
      }).eq('id', user.id)

      if (error) throw error
      await loadProfile()
      torna()
    } catch (e: any) {
      Alert.alert('Error', e.message)
    } finally {
      setLoading(false)
    }
  }

  const visibleAvatars = PRESET_AVATARS.filter(a => a.style === activeStyle)

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader backIcon="x" title={t('perfil.edit.title')} right={<Button label={t('common.save')} size="sm" loading={loading} onPress={handleGuardar} />} />

      <ScrollView contentContainerStyle={styles.form} showsVerticalScrollIndicator={false}>
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <Avatar name={`${nom} ${cognoms}`} uri={currentAvatarUri} size="2xl" />
          <Button
            label={t('perfil.edit.avatar.change')}
            variant="secondary"
            size="sm"
            onPress={() => setShowAvatarPicker(true)}
            style={{ marginTop: spacing[2] }}
          />
        </View>

        <Input label={t('perfil.edit.field.nom')} value={nom} onChangeText={setNom} placeholder={t('perfil.edit.ph.nom')} error={errors.nom} />
        <Input label={t('perfil.edit.field.cognoms')} value={cognoms} onChangeText={setCognoms} placeholder={t('perfil.edit.ph.cognoms')} />
        <Input label={t('perfil.edit.field.sobrenom')} value={sobrenom} onChangeText={setSobrenom} placeholder={t('perfil.edit.ph.sobrenom')} />
        <DiaMes label={t('aniversari')} valor={aniversari} onChange={setAniversari} obertDEntrada={obri === 'aniversari' && !aniversari} />
        <Input label={t('perfil.edit.field.telefon')} value={telefon} onChangeText={setTelefon} placeholder={t('perfil.edit.ph.telefon')} keyboardType="phone-pad" />
        <Input label={t('perfil.edit.field.localitat')} value={localitat} onChangeText={setLocalitat} placeholder={t('perfil.edit.ph.localitat')} />
        <View>
          <Input
            label={t('perfil.edit.field.bio', { count: bio.length })}
            value={bio}
            onChangeText={setBio}
            placeholder={t('perfil.edit.ph.bio')}
            multiline
            style={{ height: 90 }}
            error={errors.bio}
          />
        </View>

        <Text style={styles.sectionLabel}>{t('perfil.edit.section.privacy')}</Text>
        {[
          { label: t('perfil.edit.toggle.phone'),     value: mostrarTelefon,           onChange: setMostrarTelefon },
          { label: t('perfil.edit.toggle.directory'), value: visibleDirectori,          onChange: setVisibleDirectori },
          { label: t('perfil.edit.toggle.messages'),  value: acceptaMissatgesAltres,    onChange: setAcceptaMissatgesAltres },
        ].map(({ label, value, onChange }) => (
          <View key={label} style={styles.toggle}>
            <Text style={styles.toggleLabel}>{label}</Text>
            <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary[600], false: colors.gray[300] }} thumbColor={colors.white} />
          </View>
        ))}

        <View style={{ height: spacing[8] }} />
      </ScrollView>

      {/* Avatar picker modal */}
      <Modal visible={showAvatarPicker} animationType="slide" onRequestClose={() => setShowAvatarPicker(false)}>
        <SafeAreaView style={styles.pickerSafe} edges={['top']}>
          <View style={styles.pickerHeader}>
            <Tap onPress={() => setShowAvatarPicker(false)}>
              <Icon name="x" size={18} color={colors.gray[500]} />
            </Tap>
            <Text style={styles.pickerTitle}>{t('perfil.edit.avatar.pick')}</Text>
            <Tap onPress={pickFromGallery}>
              <Text style={styles.pickerGallery}>{t('perfil.edit.avatar.gallery')}</Text>
            </Tap>
          </View>

          {/* Style tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.styleTabs} contentContainerStyle={styles.styleTabsContent}>
            {STYLES.map(s => (
              <Tap
                key={s}
                style={[styles.styleTab, activeStyle === s && styles.styleTabActive]}
                onPress={() => setActiveStyle(s)}
              >
                <Text style={[styles.styleTabText, activeStyle === s && styles.styleTabTextActive]}>
                  {t(STYLE_LABEL_KEYS[s])}
                </Text>
              </Tap>
            ))}
          </ScrollView>

          <FlatList
            data={visibleAvatars}
            keyExtractor={item => item.url}
            numColumns={AVATAR_COLS}
            contentContainerStyle={styles.avatarGrid}
            renderItem={({ item }) => {
              const selected = item.url === presetAvatarUrl
              return (
                <Tap
                  onPress={() => selectPreset(item.url)}
                  style={[styles.avatarCell, selected && styles.avatarCellSelected]}
                  activeOpacity={0.75}
                >
                  <Image source={{ uri: item.url }} style={styles.avatarThumb} />
                </Tap>
              )
            }}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:             { flex: 1, backgroundColor: colors.white },
  header:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.screenH, paddingVertical: spacing[3], borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  headerTitle:      { ...typography.h3, color: colors.gray[900] },
  form:             { padding: spacing.screenH, gap: spacing[6] },
  avatarSection:    { alignItems: 'center', paddingVertical: spacing[4] },
  sectionLabel:     { ...typography.label, color: colors.gray[500], marginTop: spacing[2] },
  toggle:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing[2] },
  toggleLabel:      { ...typography.body, color: colors.gray[700], flex: 1, paddingRight: spacing[4] },

  // Picker modal
  pickerSafe:         { flex: 1, backgroundColor: colors.white },
  pickerHeader:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.screenH, paddingVertical: spacing[3], borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  pickerClose:        { fontSize: 18, color: colors.gray[500], width: 44 },
  pickerTitle:        { ...typography.h3, color: colors.gray[900] },
  pickerGallery:      { ...typography.bodySm, color: colors.primary[600], fontWeight: '700' },

  styleTabs:          { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  styleTabsContent:   { paddingHorizontal: spacing.screenH, gap: spacing[2], paddingVertical: spacing[2] },
  styleTab:           { paddingHorizontal: spacing[3], paddingVertical: spacing[2], borderRadius: radius.xs, backgroundColor: colors.gray[100] },
  styleTabActive:     { backgroundColor: colors.primary[600] },
  styleTabText:       { ...typography.bodySm, color: colors.gray[600], fontWeight: '600' },
  styleTabTextActive: { color: colors.white },

  avatarGrid:   { padding: spacing.screenH, gap: AVATAR_GAP },
  avatarCell:   { width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: radius.md, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  avatarCellSelected: { borderColor: colors.primary[600], ...surfaces.card },
  avatarThumb:  { width: '100%', height: '100%', backgroundColor: colors.gray[100] },
})
