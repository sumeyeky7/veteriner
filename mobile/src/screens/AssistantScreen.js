// Yapay zekâ asistanı (Google Gemini): sohbet, hasta bağlamı ve hazır sorular.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, FlatList, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView, Alert,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';
import { Card, Button, OptionSheet } from '../components/ui';
import { askGemini, SYSTEM_ASSISTANT } from '../services/gemini';
import { getApiKey } from '../services/settings';
import { buildAnimalContext } from '../services/animalContext';
import { cleanMarkdown } from '../utils/format';

const QUICK = [
  'Bu hastanın aşı takvimini değerlendir',
  'Bu belirtiler ne olabilir: ',
  'Sahibine evde bakım önerileri yaz',
  'Yavru kediler için aşı takvimi nedir?',
];

export default function AssistantScreen({ route, navigation }) {
  const db = useSQLiteContext();
  const listRef = useRef(null);
  const [hasKey, setHasKey] = useState(true);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [animals, setAnimals] = useState([]);
  const [animalId, setAnimalId] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Ekran her açıldığında: API anahtarı var mı, hayvan listesi güncel mi?
  useFocusEffect(useCallback(() => {
    getApiKey().then((k) => setHasKey(!!k));
    db.getAllAsync('SELECT id, name, species FROM animals ORDER BY name')
      .then(setAnimals)
      .catch(() => Alert.alert('Hata', 'Hayvan listesi yüklenemedi.'));
  }, [db]));

  // Hayvan detay sayfasından "Asistana Sor" ile gelindiyse o hastayı seç
  useEffect(() => {
    if (route.params?.animalId) {
      setAnimalId(route.params.animalId);
      setMessages([]);
    }
  }, [route.params?.animalId]);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => messages.length ? (
        <Pressable onPress={() => setMessages([])} style={{ marginRight: 14 }} hitSlop={8}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>Temizle</Text>
        </Pressable>
      ) : null,
    });
  }, [navigation, messages.length]);

  const selected = animals.find((a) => a.id === animalId);

  const send = async (textArg) => {
    const text = (textArg ?? input).trim();
    if (!text || loading) return;
    const history = [...messages, { role: 'user', text }];
    setMessages(history);
    setInput('');
    setLoading(true);
    try {
      let system = SYSTEM_ASSISTANT;
      if (animalId) system += `\n\nŞu anda konuşulan hastanın klinik kayıtları:\n${await buildAnimalContext(db, animalId)}`;
      const reply = await askGemini({ system, history });
      setMessages([...history, { role: 'model', text: cleanMarkdown(reply) }]);
    } catch (e) {
      setMessages([...history, { role: 'error', text: e.message }]);
    } finally {
      setLoading(false);
    }
  };

  if (!hasKey) {
    return (
      <View style={{ padding: 16 }}>
        <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
          <Ionicons name="key-outline" size={40} color={colors.purple} />
          <Text style={st.title}>Gemini API anahtarı gerekli</Text>
          <Text style={st.center}>Yapay zekâ asistanını kullanmak için Ayarlar ekranından ücretsiz Gemini API anahtarınızı girin.</Text>
          <Button title="Ayarlara Git" icon="settings-outline" onPress={() => navigation.navigate('Settings')} />
        </Card>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <Pressable style={st.context} onPress={() => setPickerOpen(true)}>
        <Ionicons name="paw-outline" size={18} color={colors.primaryDark} />
        <Text style={st.contextText} numberOfLines={1}>
          {selected ? `Hasta: ${selected.name} (${selected.species}) — kayıtları kullanılıyor` : 'Hasta seçilmedi (genel soru)'}
        </Text>
        {selected ? (
          <Pressable onPress={() => setAnimalId(null)} hitSlop={8}><Ionicons name="close-circle" size={20} color={colors.muted} /></Pressable>
        ) : <Ionicons name="chevron-down" size={18} color={colors.muted} />}
      </Pressable>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={{ padding: 16, paddingBottom: 8, flexGrow: 1 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={{ alignItems: 'center', paddingTop: 20 }}>
            <View style={st.bigIcon}><Ionicons name="sparkles" size={34} color="#fff" /></View>
            <Text style={st.title}>VetCare Yapay Zekâ Asistanı</Text>
            <Text style={st.center}>Hayvan sağlığı, aşılar ve bakım hakkında sorular sorun. Üstten hasta seçerseniz yanıtlar o hastanın kayıtlarına göre hazırlanır.</Text>
            <View style={{ width: '100%', marginTop: 16, gap: 8 }}>
              {QUICK.map((q) => (
                <Pressable key={q} style={st.quick} onPress={() => (q.endsWith(': ') ? setInput(q) : send(q))}>
                  <Ionicons name="chatbubble-ellipses-outline" size={16} color={colors.purple} />
                  <Text style={{ color: colors.text, flex: 1 }}>{q}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[st.bubble, item.role === 'user' ? st.user : item.role === 'error' ? st.error : st.bot]}>
            {item.role === 'model' && <Text style={st.botLabel}>✨ Asistan</Text>}
            <Text style={[st.msg, item.role === 'user' && { color: '#fff' }, item.role === 'error' && { color: colors.red }]} selectable>
              {item.text}
            </Text>
          </View>
        )}
        ListFooterComponent={loading ? (
          <View style={[st.bubble, st.bot, { flexDirection: 'row', gap: 8, alignItems: 'center' }]}>
            <ActivityIndicator color={colors.purple} /><Text style={{ color: colors.text2 }}>Yazıyor...</Text>
          </View>
        ) : null}
      />

      <Text style={st.disclaimer}>Yapay zekâ yanıtları bilgilendirme amaçlıdır; veteriner hekim muayenesinin yerini tutmaz.</Text>
      <View style={st.inputRow}>
        <TextInput style={st.input} value={input} onChangeText={setInput} placeholder="Sorunuzu yazın..."
          placeholderTextColor={colors.muted} multiline maxLength={2000} />
        <Pressable onPress={() => send()} disabled={!input.trim() || loading}
          style={[st.send, (!input.trim() || loading) && { opacity: 0.4 }]} accessibilityLabel="Gönder">
          <Ionicons name="send" size={20} color="#fff" />
        </Pressable>
      </View>

      <OptionSheet visible={pickerOpen} title="Hasta seçin" onClose={() => setPickerOpen(false)}
        options={animals.map((a) => ({ value: a.id, label: `${a.name} (${a.species})` }))}
        onSelect={(v) => { setAnimalId(v); setPickerOpen(false); }} />
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  context: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primaryBg, paddingHorizontal: 16,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  contextText: { flex: 1, color: colors.primaryDeep, fontWeight: '600' },
  bigIcon: { width: 68, height: 68, borderRadius: 20, backgroundColor: colors.purple, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center' },
  center: { color: colors.text2, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  quick: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd6fe',
    borderRadius: 12, padding: 12,
  },
  bubble: { maxWidth: '88%', padding: 12, borderRadius: 16, marginBottom: 10 },
  user: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bot: { alignSelf: 'flex-start', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: 4 },
  error: { alignSelf: 'flex-start', backgroundColor: colors.redBg, borderBottomLeftRadius: 4 },
  botLabel: { color: colors.purple, fontWeight: '700', fontSize: 12, marginBottom: 4 },
  msg: { fontSize: 15, lineHeight: 21, color: colors.text },
  disclaimer: { fontSize: 11, color: colors.muted, textAlign: 'center', paddingHorizontal: 16 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: colors.border },
  input: {
    flex: 1, maxHeight: 120, backgroundColor: colors.bg, borderRadius: 20, paddingHorizontal: 16, paddingTop: 10,
    paddingBottom: 10, fontSize: 15, color: colors.text,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
