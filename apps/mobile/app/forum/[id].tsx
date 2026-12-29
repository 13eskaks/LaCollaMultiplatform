import { View, FlatList, StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, Alert } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useState, useEffect, useRef } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import * as ImagePicker from 'expo-image-picker'
import { confirma } from '@/lib/confirma'
import { getUsuari, supabase } from '@/lib/supabase'
import { pujaImatge } from '@/lib/upload'
import { useCollaStore } from '@/stores/colla'
import { colors, typography, spacing, radius, surfaces } from '@/theme'
import { Avatar } from '@/components/ui/Avatar'
import { Text, TextInput } from '@/components/ui/Text'
import { Tap } from '@/components/ui/Tap'
import { Image } from '@/components/ui/Image'
import { Icon } from '@/components/ui/Icon'
import { tempsRelatiu } from '@/lib/temps'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { useTorna } from '@/lib/enrere'
import { IconButton, Button } from '@/components/ui/Button'

export default function ForumFilScreen() {
  const torna = useTorna()
  const { id: filId } = useLocalSearchParams<{ id: string }>()
  const { isComissioActiva } = useCollaStore()
  const [fil, setFil] = useState<any>(null)
  const [missatges, setMissatges] = useState<any[]>([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [userProfile, setUserProfile] = useState<any>(null)
  const [editingTitle, setEditingTitle] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')
  const [uploadingImage, setUploadingImage] = useState(false)
  const flatListRef = useRef<FlatList>(null)
  const channelRef = useRef<any>(null)

  useEffect(() => {
    loadData()
    return () => { if (channelRef.current) supabase.removeChannel(channelRef.current) }
  }, [filId])

  async function loadData() {
    const { data: { user } } = await getUsuari()
    setUserId(user?.id ?? null)

    const [filRes, missatgesRes, profileRes] = await Promise.all([
      supabase.from('forum_fils').select('*, profiles(nom, avatar_url)').eq('id', filId).single(),
      supabase.from('forum_missatges').select('*, profiles(nom, avatar_url)').eq('fil_id', filId).order('created_at', { ascending: true }),
      user ? supabase.from('profiles').select('nom, avatar_url').eq('id', user.id).single() : null,
    ])

    setFil(filRes.data)
    setDraftTitle(filRes.data?.titol ?? '')
    setMissatges(missatgesRes.data ?? [])
    if (profileRes?.data) setUserProfile(profileRes.data)
    setLoading(false)

    if (channelRef.current) supabase.removeChannel(channelRef.current)
    channelRef.current = supabase.channel(`fil-${filId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'forum_missatges', filter: `fil_id=eq.${filId}` },
        async (payload) => {
          const { data } = await supabase.from('forum_missatges').select('*, profiles(nom, avatar_url)').eq('id', payload.new.id).single()
          if (data) {
            setMissatges(prev => {
              if (prev.some(m => m.id === data.id)) return prev
              return [...prev, data]
            })
            setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100)
          }
        })
      .subscribe()
  }

  function canEditTitle() {
    return isComissioActiva() || fil?.creador_id === userId
  }

  async function handleSaveTitle() {
    if (!draftTitle.trim()) return
    const { error } = await supabase.from('forum_fils').update({ titol: draftTitle.trim() }).eq('id', filId)
    if (error) { Alert.alert('Error', error.message); return }
    setFil((prev: any) => ({ ...prev, titol: draftTitle.trim() }))
    setEditingTitle(false)
  }

  async function eliminaFil() {
    if (!(await confirma('Eliminar fil', 'S\'eliminaran tots els missatges del fil per a tothom.', 'Eliminar', 'Cancel·lar'))) return
    const { error } = await supabase.from('forum_fils').delete().eq('id', filId)
    if (error) Alert.alert('No s\'ha pogut eliminar', error.message)
    else torna()
  }

  function canDeleteMsg(m: any) {
    return isComissioActiva() || m.user_id === userId
  }

  function handleLongPress(m: any) {
    if (!canDeleteMsg(m)) return
    Alert.alert('Eliminar missatge', 'Vols eliminar aquest missatge?', [
      { text: 'Cancel·lar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => {
        await supabase.from('forum_missatges').delete().eq('id', m.id)
        setMissatges(prev => prev.filter(x => x.id !== m.id))
      }},
    ])
  }

  async function handlePickImage() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (status !== 'granted') {
      Alert.alert('Permís necessari', 'Cal accés a la galeria per afegir fotos')
      return
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      quality: 0.8,
      allowsEditing: false,
    })
    if (result.canceled || !result.assets[0]) return

    setUploadingImage(true)
    try {
      const asset = result.assets[0]
      await handleEnviar(await pujaImatge('forum-imatges', `${filId}/foto`, asset.uri, asset.mimeType))
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'No s\'ha pogut pujar la imatge')
    }
    setUploadingImage(false)
  }

  async function handleEnviar(imageUrl?: string) {
    const textToSend = text.trim()
    if ((!textToSend && !imageUrl) || !userId || sending) return
    setText('')
    setSending(true)

    const tempId = `temp-${Date.now()}`
    const tempMsg = {
      id: tempId,
      fil_id: filId,
      user_id: userId,
      text: textToSend,
      image_url: imageUrl ?? null,
      created_at: new Date().toISOString(),
      profiles: userProfile,
    }
    setMissatges(prev => [...prev, tempMsg])
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100)

    const { data, error } = await supabase.from('forum_missatges').insert({
      fil_id: filId,
      user_id: userId,
      text: textToSend || ' ',
      image_url: imageUrl ?? null,
    }).select('*, profiles(nom, avatar_url)').single()

    if (!error && data) {
      setMissatges(prev => prev.map(m => m.id === tempId ? data : m))
      await supabase.from('forum_fils').update({ updated_at: new Date().toISOString() }).eq('id', filId)
    } else {
      setMissatges(prev => prev.filter(m => m.id !== tempId))
      if (textToSend) setText(textToSend)
    }
    setSending(false)
  }

  if (loading) {
    return <View style={styles.loader}><ActivityIndicator size="large" color={colors.primary[600]} /></View>
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
        {/* Header */}
        {editingTitle ? (
          <View style={styles.header}>
            <IconButton icon="x" label="Cancel·lar" onPress={() => setEditingTitle(false)} />
            <TextInput style={styles.titleInput} value={draftTitle} onChangeText={setDraftTitle} autoFocus onSubmitEditing={handleSaveTitle} returnKeyType="done" accessibilityLabel="Títol" />
            <Button size="sm" label="Desa" onPress={handleSaveTitle} />
          </View>
        ) : (
          <ScreenHeader title={fil?.titol ?? 'Fil'} right={canEditTitle() ? (
            <View style={{ flexDirection: 'row' }}>
              <IconButton icon="pencil-simple" label="Editar títol" onPress={() => setEditingTitle(true)} />
              <IconButton icon="trash" label="Eliminar fil" color={colors.danger[500]} onPress={eliminaFil} />
            </View>
          ) : undefined} />
        )}

        {/* Missatges */}
        <FlatList
          ref={flatListRef}
          data={missatges}
          keyExtractor={m => m.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item: m, index }) => {
            const isFirst = index === 0
            const isMe = m.user_id === userId
            return (
              <Tap
                activeOpacity={0.85}
                onLongPress={() => handleLongPress(m)}
                style={[styles.msgRow, isMe && styles.msgRowMe]}
              >
                {!isMe && (
                  <Avatar name={m.profiles?.nom ?? ''} uri={m.profiles?.avatar_url} size="sm" style={{ marginTop: 4 }} />
                )}
                <View style={[styles.bubble, isMe && styles.bubbleMe, isFirst && !isMe && styles.bubbleFirst]}>
                  {!isMe && (
                    <Text style={styles.bubbleAutor}>{m.profiles?.nom}</Text>
                  )}
                  {m.image_url ? (
                    <Image source={{ uri: m.image_url }} style={styles.msgImage} resizeMode="cover" />
                  ) : null}
                  {m.text && m.text.trim() && m.text !== ' ' ? (
                    <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe]}>{m.text}</Text>
                  ) : null}
                  <Text style={[styles.bubbleTime, isMe && styles.bubbleTimeMe]}>{tempsRelatiu(m.created_at)}</Text>
                </View>
              </Tap>
            )
          }}
        />

        {/* Input */}
        <View style={styles.inputBar}>
          <Tap
            style={[styles.imageBtn, uploadingImage && { opacity: 0.5 }]}
            onPress={handlePickImage}
            disabled={uploadingImage || sending}
          >
            {uploadingImage
              ? <ActivityIndicator size="small" color={colors.primary[600]} />
              : <Icon name="camera" size={20} color={colors.gray[600]} />
            }
          </Tap>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder="Escriu un missatge..."
            placeholderTextColor={colors.gray[400]}
            multiline
            maxLength={1000}
          />
          <Tap
            style={[styles.sendBtn, (!text.trim() || sending) && styles.sendBtnDisabled]}
            onPress={() => handleEnviar()}
            disabled={!text.trim() || sending}
          >
            {sending
              ? <ActivityIndicator size="small" color={colors.white} />
              : <Icon name="paper-plane-right" size={18} color={colors.white} />
            }
          </Tap>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: colors.gray[50] },
  loader:        { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.screenH, paddingVertical: spacing[3], backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  titleInput:    { flex: 1, ...typography.h3, color: colors.gray[900], borderBottomWidth: 1.5, borderBottomColor: colors.primary[600], paddingVertical: 6, marginRight: spacing[2] },
  list:          { padding: spacing.screenH, gap: spacing[3] },
  msgRow:        { flexDirection: 'row', gap: spacing[2], alignItems: 'flex-start' },
  msgRowMe:      { flexDirection: 'row-reverse' },
  bubble:        { maxWidth: '75%', backgroundColor: colors.white, borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 8, gap: 2, ...surfaces.card },
  bubbleMe:      { backgroundColor: colors.primary[600] },
  bubbleFirst:   { backgroundColor: colors.primary[50], borderWidth: 1, borderColor: colors.primary[100] },
  bubbleAutor:   { ...typography.label, color: colors.primary[600] },
  bubbleText:    { fontSize: 16, lineHeight: 22, color: colors.gray[900] },
  bubbleTextMe:  { color: colors.white },
  bubbleTime:    { ...typography.caption, color: colors.gray[400], alignSelf: 'flex-end' },
  bubbleTimeMe:  { color: 'rgba(255,255,255,0.7)' },
  msgImage:      { width: 200, height: 160, borderRadius: radius.sm },
  inputBar:      { flexDirection: 'row', alignItems: 'flex-end', gap: spacing[2], paddingHorizontal: spacing.screenH, paddingVertical: spacing[3], backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.gray[100] },
  imageBtn:      { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  input:         { flex: 1, minHeight: 44, maxHeight: 120, backgroundColor: colors.gray[100], borderRadius: radius.md, paddingHorizontal: spacing[3], paddingVertical: spacing[2], ...typography.body, color: colors.gray[900] },
  sendBtn:       { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary[600], justifyContent: 'center', alignItems: 'center' },
  sendBtnDisabled:{ backgroundColor: colors.gray[300] },
})
