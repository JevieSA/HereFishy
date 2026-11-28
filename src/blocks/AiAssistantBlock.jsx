import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { askAiProvider, getProviderMeta } from '../services/aiService';
import BlockCard from './BlockCard';

const QUICK_PROMPTS = [
  'Best dip combo for these conditions?',
  'Why am I blanking today?',
  'Suggest a Specimen vs Papgooi approach',
];

export default function AiAssistantBlock() {
  const navigate = useNavigate();
  const weather = useAppStore((st) => st.weather);
  const settings = useAppStore((st) => st.settings);
  const casts = useAppStore((st) => st.casts);
  const logs = useAppStore((st) => st.logs);

  const aiConfig = settings.ai || { provider: 'gemini', model: '', apiKey: '', baseUrl: '' };
  const providerMeta = getProviderMeta(aiConfig.provider);
  const isConfigured =
    aiConfig.provider === 'custom'
      ? Boolean((aiConfig.baseUrl || '').trim())
      : Boolean((aiConfig.apiKey || '').trim());

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const sendQuestion = async (text) => {
    const q = (text || '').trim();
    if (!q || loading) return;

    const nextHistory = [...messages, { id: String(Date.now()), role: 'user', content: q }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const reply = await askAiProvider({
        aiConfig,
        question: q,
        history: messages,
        context: { weather, settings, casts, logs },
      });
      setMessages((prev) => [
        ...prev,
        { id: String(Date.now() + 1), role: 'assistant', content: reply },
      ]);
    } catch (err) {
      setError(err?.message || 'Failed to reach AI provider.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <BlockCard
      title="Ask AI Guide"
      icon="✨"
      badge={isConfigured ? providerMeta.name : 'Not connected'}
      headerRight={
        messages.length > 0 ? (
          <TouchableOpacity
            style={s.clearBtn}
            onPress={(e) => {
              if (e?.stopPropagation) e.stopPropagation();
              setMessages([]);
              setError(null);
            }}
            activeOpacity={0.8}
          >
            <Text style={s.clearBtnText}>Clear</Text>
          </TouchableOpacity>
        ) : null
      }
    >
      {!isConfigured ? (
        <View style={s.setupPrompt}>
          <Text style={s.setupText}>
            Connect your preferred AI provider (Gemini, OpenAI, OpenRouter, Claude, Groq, or
            Ollama) to get live bait, dip, and rig advice using your weather &amp; tackle box.
          </Text>
          <TouchableOpacity
            style={s.connectBtn}
            onPress={() => navigate('/settings?tab=ai')}
            activeOpacity={0.85}
          >
            <Text style={s.connectBtnText}>Configure AI Provider →</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={s.chipsRow}>
            {QUICK_PROMPTS.map((prompt) => (
              <TouchableOpacity
                key={prompt}
                style={s.promptChip}
                onPress={() => sendQuestion(prompt)}
                disabled={loading}
                activeOpacity={0.8}
              >
                <Text style={s.promptChipText}>{prompt}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {messages.length > 0 && (
            <ScrollView style={s.chatBox} contentContainerStyle={s.chatContent}>
              {messages.map((m) => (
                <View
                  key={m.id}
                  style={[s.msgBubble, m.role === 'user' ? s.msgUser : s.msgAssistant]}
                >
                  <Text style={s.msgRole}>{m.role === 'user' ? 'You' : providerMeta.name}</Text>
                  <Text style={s.msgText}>{m.content}</Text>
                </View>
              ))}
              {loading && <Text style={s.thinkingText}>Thinking…</Text>}
            </ScrollView>
          )}

          {error && <Text style={s.errorText}>{error}</Text>}

          <View style={s.inputRow}>
            <TextInput
              style={s.input}
              placeholder="Ask about dips, weather, depth, rigs..."
              placeholderTextColor="#607d8b"
              value={input}
              onChangeText={setInput}
              onSubmitEditing={() => sendQuestion(input)}
              editable={!loading}
            />
            <TouchableOpacity
              style={[s.sendBtn, (loading || !input.trim()) && s.sendBtnDisabled]}
              onPress={() => sendQuestion(input)}
              disabled={loading || !input.trim()}
              activeOpacity={0.85}
            >
              <Text style={s.sendBtnText}>{loading ? '…' : 'Ask'}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={s.settingsLink}
            onPress={() => navigate('/settings?tab=ai')}
            activeOpacity={0.8}
          >
            <Text style={s.settingsLinkText}>
              Using {providerMeta.name} ({aiConfig.model || providerMeta.defaultModel}) • Change
            </Text>
          </TouchableOpacity>
        </>
      )}
    </BlockCard>
  );
}

const s = StyleSheet.create({
  clearBtn: {
    backgroundColor: '#1e3a5f',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  clearBtnText: { color: '#90a4ae', fontSize: 11, fontWeight: '600' },

  setupPrompt: { gap: 10 },
  setupText: { color: '#cfd8dc', fontSize: 13, lineHeight: 19 },
  connectBtn: {
    backgroundColor: '#00acc1',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  connectBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },

  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  promptChip: {
    backgroundColor: '#0d2137',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.25)',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  promptChipText: { color: '#00acc1', fontSize: 11, fontWeight: '600' },

  chatBox: {
    maxHeight: 280,
    backgroundColor: '#0a1929',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.15)',
    marginBottom: 10,
  },
  chatContent: { padding: 10, gap: 8 },
  msgBubble: { borderRadius: 8, padding: 9 },
  msgUser: { backgroundColor: '#1e3a5f', alignSelf: 'flex-end', maxWidth: '90%' },
  msgAssistant: { backgroundColor: '#132f4c', alignSelf: 'flex-start', maxWidth: '95%' },
  msgRole: { fontSize: 10, fontWeight: '700', color: '#00acc1', marginBottom: 3, textTransform: 'uppercase' },
  msgText: { color: '#e0e0e0', fontSize: 13, lineHeight: 18 },
  thinkingText: { color: '#90a4ae', fontSize: 12, fontStyle: 'italic' },

  errorText: { color: '#ef5350', fontSize: 12, marginBottom: 8 },

  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    backgroundColor: '#0d2137',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    color: '#e0e0e0',
    fontSize: 13,
  },
  sendBtn: {
    backgroundColor: '#00acc1',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  sendBtnDisabled: { opacity: 0.5 },
  sendBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },

  settingsLink: { marginTop: 8, alignSelf: 'flex-end' },
  settingsLinkText: { color: '#607d8b', fontSize: 11 },
});
