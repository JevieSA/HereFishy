import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Modal,
} from 'react-native';
import { useNavigate } from 'react-router-dom';
import { useAppStore, isAiConfigured } from '../store/useAppStore';
import { askAiProvider, getProviderMeta, AiProviderError } from '../services/aiService';
import { scanTackleImage } from '../services/tackleScanner';
import { saveTackleImage } from '../services/tackleboxMedia';
import TackleScanReviewModal from '../components/TackleScanReviewModal';
import BlockCard from './BlockCard';
import { theme } from '../theme';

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
  const stagedTacklePhoto = useAppStore((st) => st.stagedTacklePhoto);
  const clearStagedTacklePhoto = useAppStore((st) => st.clearStagedTacklePhoto);
  const addTackleItem = useAppStore((st) => st.addTackleItem);
  const setAiPlanTier = useAppStore((st) => st.setAiPlanTier);
  const setAiPromptsSilenced = useAppStore((st) => st.setAiPromptsSilenced);

  const aiConfig = settings.ai || { provider: 'gemini', planTier: 'free', apiKey: '', baseUrl: '' };
  const providerMeta = getProviderMeta(aiConfig.provider);
  const aiConfigured = isAiConfigured(settings);
  const aiPromptsSilenced = Boolean(settings.aiPromptsSilenced);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [providerResponse, setProviderResponse] = useState(null);
  const [showGateModal, setShowGateModal] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [reviewState, setReviewState] = useState({
    visible: false,
    detectedItems: [],
    scanMessage: '',
  });

  const runReadLabel = async (customPrompt = '') => {
    if (!stagedTacklePhoto?.dataUrl || loading) return;
    const promptText = customPrompt.trim() || 'Read this tackle/bait label and extract details.';
    setMessages((prev) => [
      ...prev,
      { id: String(Date.now()), role: 'user', content: `📷 ${promptText}` },
    ]);
    setInput('');
    setLoading(true);
    setProviderResponse(null);

    try {
      const res = await scanTackleImage(stagedTacklePhoto.dataUrl, { prompt: promptText, aiConfig });
      const items = Array.isArray(res.items) ? res.items : [];
      setProviderResponse({
        ok: res.status === 'ok',
        providerName: providerMeta.name,
        message: res.message || 'Ready to review and save to your tacklebox.',
      });
      setReviewState({
        visible: true,
        detectedItems: items,
        scanMessage: res.message || '',
      });
    } catch (err) {
      setProviderResponse({
        ok: false,
        providerName: providerMeta.name,
        message: err?.message || 'Could not scan photo.',
      });
    } finally {
      setLoading(false);
    }
  };

  const runChatQuestion = async (q) => {
    const nextHistory = [...messages, { id: String(Date.now()), role: 'user', content: q }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    setProviderResponse(null);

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
      setProviderResponse({
        ok: true,
        providerName: providerMeta.name,
        message: reply,
      });
    } catch (err) {
      if (err instanceof AiProviderError) {
        setProviderResponse({
          ok: false,
          providerName: err.providerName,
          status: err.status,
          retryAfter: err.retryAfter,
          planTier: err.planTier,
          message: err.message,
        });
      } else {
        setProviderResponse({
          ok: false,
          providerName: providerMeta.name,
          message: err?.message || 'Failed to reach AI provider.',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  // Gate every AI trigger behind aiConfigured check
  const handleAiTrigger = (action) => {
    if (!aiConfigured) {
      setPendingAction(() => action);
      setShowGateModal(true);
      return;
    }
    action();
  };

  const handleContinueWithoutSignIn = () => {
    setShowGateModal(false);
    const actionToRun = pendingAction;
    setPendingAction(null);
    if (actionToRun) {
      actionToRun();
    } else if (stagedTacklePhoto?.dataUrl) {
      setReviewState({
        visible: true,
        detectedItems: [],
        scanMessage: 'Manual entry mode — fill in the details below and save to your tacklebox.',
      });
    }
  };

  const handleSaveFromAiModal = async (items) => {
    let imageId = null;
    if (stagedTacklePhoto?.dataUrl) {
      imageId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await saveTackleImage(imageId, stagedTacklePhoto.dataUrl);
    }
    items.forEach((item) => {
      addTackleItem({
        ...item,
        imageId,
        inStock: true,
      });
    });
    setReviewState({ visible: false, detectedItems: [], scanMessage: '' });
    clearStagedTacklePhoto();
  };

  return (
    <>
      <BlockCard
        title="Ask AI Guide"
        icon="✨"
        badge={aiPromptsSilenced ? 'Turned off' : aiConfigured ? providerMeta.name : 'Setup needed'}
        headerRight={
          messages.length > 0 || providerResponse ? (
            <TouchableOpacity
              style={s.clearBtn}
              onPress={(e) => {
                if (e?.stopPropagation) e.stopPropagation();
                setMessages([]);
                setProviderResponse(null);
              }}
              activeOpacity={0.8}
            >
              <Text style={s.clearBtnText}>Clear</Text>
            </TouchableOpacity>
          ) : null
        }
      >
        {stagedTacklePhoto?.dataUrl ? (
          <View style={s.attachedBar}>
            <Image
              source={{ uri: stagedTacklePhoto.dataUrl }}
              style={s.attachedThumb}
              resizeMode="cover"
            />
            <View style={{ flex: 1 }}>
              <Text style={s.attachedTitle}>Tackle photo attached</Text>
              <View style={s.attachedActions}>
                {!aiPromptsSilenced && (
                  <TouchableOpacity
                    style={s.readLabelBtn}
                    onPress={() => handleAiTrigger(() => runReadLabel())}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    <Text style={s.readLabelText}>🏷️ Read label</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={s.manualEntryBtn}
                  onPress={() =>
                    setReviewState({
                      visible: true,
                      detectedItems: [],
                      scanMessage:
                        'Manual entry mode — fill in the details below and save to your tacklebox.',
                    })
                  }
                  activeOpacity={0.8}
                >
                  <Text style={s.manualEntryText}>Enter Manually</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={s.detachBtn}
                  onPress={clearStagedTacklePhoto}
                  activeOpacity={0.8}
                >
                  <Text style={s.detachText}>✕</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : null}

        {aiPromptsSilenced ? (
          <View style={s.silencedBox}>
            <Text style={s.silencedText}>
              AI features are currently turned off.{' '}
              <Text style={s.silencedLink} onPress={() => navigate('/settings?tab=ai')}>
                Enable in Settings
              </Text>
            </Text>
          </View>
        ) : (
          <>
            {!stagedTacklePhoto && (
              <View style={s.chipsRow}>
                {QUICK_PROMPTS.map((prompt) => (
                  <TouchableOpacity
                    key={prompt}
                    style={s.promptChip}
                    onPress={() => handleAiTrigger(() => runChatQuestion(prompt))}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    <Text style={s.promptChipText}>{prompt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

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
                {loading && <Text style={s.thinkingText}>Contacting {providerMeta.name}…</Text>}
              </ScrollView>
            )}

            {providerResponse && (
              !aiConfigured && !providerResponse.ok ? (
                <View style={s.addKeyPromptCard}>
                  <Text style={s.addKeyPromptTitle}>Add an AI Key to Get Started</Text>
                  <Text style={s.addKeyPromptBody}>
                    Add your {providerMeta.name} API key in Settings to get live bait, dip, and rig
                    suggestions.
                  </Text>
                  <TouchableOpacity
                    style={s.addKeyPromptBtn}
                    onPress={() => navigate('/settings?tab=ai')}
                    activeOpacity={0.85}
                  >
                    <Text style={s.addKeyPromptBtnText}>Add AI Key in Settings →</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View
                  style={[
                    s.providerCard,
                    providerResponse.ok ? s.providerCardOk : s.providerCardErr,
                  ]}
                >
                  <Text style={s.providerCardTitle}>
                    AI Provider Response ({providerResponse.providerName}
                    {providerResponse.status ? ` • HTTP ${providerResponse.status}` : ''})
                  </Text>
                  <Text style={s.providerCardBody} numberOfLines={4}>
                    {providerResponse.message}
                  </Text>
                  {providerResponse.retryAfter ? (
                    <Text style={s.providerMetaText}>
                      Retry-After: {providerResponse.retryAfter}s (limit from your AI provider account)
                    </Text>
                  ) : null}
                  {!providerResponse.ok && (aiConfig.planTier || 'free') === 'paid' && (
                    <TouchableOpacity
                      style={s.switchFreeBtn}
                      onPress={() => setAiPlanTier('free')}
                      activeOpacity={0.8}
                    >
                      <Text style={s.switchFreeText}>Switch to Free Tier</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )
            )}

            <View style={s.inputRow}>
              <TextInput
                style={s.input}
                placeholder={
                  stagedTacklePhoto
                    ? 'Ask about this photo or tap Read label...'
                    : 'Ask about dips, weather, depth, rigs...'
                }
                placeholderTextColor="#607d8b"
                value={input}
                onChangeText={setInput}
                onSubmitEditing={() => {
                  const q = input.trim();
                  if (!q) return;
                  handleAiTrigger(() =>
                    stagedTacklePhoto?.dataUrl ? runReadLabel(q) : runChatQuestion(q)
                  );
                }}
                editable={!loading}
              />
              <TouchableOpacity
                style={[s.sendBtn, (loading || !input.trim()) && s.sendBtnDisabled]}
                onPress={() => {
                  const q = input.trim();
                  if (!q) return;
                  handleAiTrigger(() =>
                    stagedTacklePhoto?.dataUrl ? runReadLabel(q) : runChatQuestion(q)
                  );
                }}
                disabled={loading || !input.trim()}
                activeOpacity={0.85}
              >
                <Text style={s.sendBtnText}>{loading ? '…' : 'Ask'}</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </BlockCard>

      {/* Upfront AI Setup Gate Modal */}
      <Modal
        visible={showGateModal}
        transparent
        animationType="none"
        onRequestClose={() => {
          setShowGateModal(false);
          setPendingAction(null);
        }}
      >
        <View
          style={s.modalOverlay}
          onStartShouldSetResponder={() => true}
          onResponderRelease={() => {
            setShowGateModal(false);
            setPendingAction(null);
          }}
        >
          <View
            style={s.modalCard}
            onStartShouldSetResponder={() => true}
            onResponderRelease={(e) => {
              if (e?.stopPropagation) e.stopPropagation();
            }}
          >
            <View style={s.modalHeaderRow}>
              <Text style={s.modalTitle}>Set Up AI Provider</Text>
              <TouchableOpacity
                style={s.modalCloseBtn}
                onPress={() => {
                  setShowGateModal(false);
                  setPendingAction(null);
                }}
                activeOpacity={0.8}
                accessibilityLabel="Close popup"
              >
                <Text style={s.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={s.modalBody}>
              AI needs an API key or custom endpoint before it can answer questions or read tackle
              labels.
            </Text>
            <View style={s.modalActions}>
              <TouchableOpacity
                style={[s.modalBtn, s.modalPrimary]}
                onPress={() => {
                  setShowGateModal(false);
                  navigate('/settings?tab=ai');
                }}
                activeOpacity={0.85}
              >
                <Text style={s.modalPrimaryText}>Set Up AI Now</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.silenceAction}
                onPress={() => {
                  setAiPromptsSilenced(true);
                  setShowGateModal(false);
                  setPendingAction(null);
                }}
                activeOpacity={0.8}
              >
                <Text style={s.silenceActionText}>Don&apos;t Ask Again (Turn Off AI Prompts)</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <TackleScanReviewModal
        visible={reviewState.visible}
        imageDataUrl={stagedTacklePhoto?.dataUrl || null}
        detectedItems={reviewState.detectedItems}
        scanMessage={reviewState.scanMessage}
        scanning={false}
        defaultCategory={stagedTacklePhoto?.defaultCategory || 'dip'}
        onSave={handleSaveFromAiModal}
        onCancel={() => setReviewState({ visible: false, detectedItems: [], scanMessage: '' })}
      />
    </>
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

  attachedBar: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    backgroundColor: '#0d2137',
    borderRadius: 8,
    padding: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.25)',
  },
  attachedThumb: { width: 46, height: 46, borderRadius: 6, backgroundColor: '#132f4c' },
  attachedTitle: { color: '#e0e0e0', fontSize: 12, fontWeight: '600', marginBottom: 4 },
  attachedActions: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  readLabelBtn: {
    backgroundColor: '#00acc1',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  readLabelText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  manualEntryBtn: {
    backgroundColor: '#1e3a5f',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  manualEntryText: { color: '#00acc1', fontSize: 11, fontWeight: '600' },
  detachBtn: { paddingHorizontal: 6, paddingVertical: 4 },
  detachText: { color: '#90a4ae', fontSize: 12, fontWeight: '700' },

  silencedBox: { paddingVertical: 6 },
  silencedText: { color: '#90a4ae', fontSize: 12 },
  silencedLink: { color: '#00acc1', fontWeight: '600' },

  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  promptChip: {
    backgroundColor: '#f5ead6',
    borderWidth: 1,
    borderColor: '#d47a42',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  promptChipText: { color: '#2c1e16', fontSize: 11, fontWeight: '600' },

  chatBox: {
    maxHeight: 240,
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
  msgRole: {
    fontSize: 10,
    fontWeight: '700',
    color: '#00acc1',
    marginBottom: 3,
    textTransform: 'uppercase',
  },
  msgText: { color: '#e0e0e0', fontSize: 13, lineHeight: 18 },
  thinkingText: { color: '#90a4ae', fontSize: 12, fontStyle: 'italic' },

  providerCard: {
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
  },
  providerCardOk: {
    backgroundColor: 'rgba(46,125,50,0.12)',
    borderColor: 'rgba(67,160,71,0.4)',
  },
  providerCardErr: {
    backgroundColor: 'rgba(239,83,80,0.12)',
    borderColor: 'rgba(239,83,80,0.45)',
  },
  providerCardTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#e0e0e0',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  providerCardBody: { fontSize: 12, color: '#cfd8dc', lineHeight: 17 },
  providerMetaText: { fontSize: 11, color: '#fbc02d', marginTop: 4 },
  switchFreeBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: '#00acc1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  switchFreeText: { color: '#fff', fontSize: 11, fontWeight: '700' },

  addKeyPromptCard: {
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
    backgroundColor: 'rgba(0,172,193,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.35)',
  },
  addKeyPromptTitle: { fontSize: 13, fontWeight: '700', color: '#e0e0e0', marginBottom: 4 },
  addKeyPromptBody: { fontSize: 12, color: '#cfd8dc', lineHeight: 17, marginBottom: 10 },
  addKeyPromptBtn: {
    backgroundColor: '#00acc1',
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  addKeyPromptBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },

  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    color: theme.textOnDark,
    fontSize: 16,
  },
  sendBtn: {
    backgroundColor: theme.accent,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  sendBtnDisabled: { opacity: 0.5 },
  sendBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },

  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#132f4c',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.35)',
    padding: 20,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#e0e0e0' },
  modalCloseBtn: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: { color: '#90a4ae', fontSize: 18 },
  modalBody: { fontSize: 14, color: '#cfd8dc', lineHeight: 20, marginBottom: 16 },
  modalActions: { gap: 10 },
  modalBtn: { paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  modalPrimary: { backgroundColor: '#00acc1' },
  modalPrimaryText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  modalSecondary: { backgroundColor: '#455a64' },
  modalSecondaryText: { color: '#e0e0e0', fontWeight: '600', fontSize: 13 },
  silenceAction: { paddingVertical: 8, alignItems: 'center' },
  silenceActionText: { color: '#90a4ae', fontSize: 12, fontWeight: '600' },
});
