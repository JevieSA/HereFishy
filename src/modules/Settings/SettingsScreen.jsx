import { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useSearchParams } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { AI_PROVIDERS, getProviderMeta, testAiConnection } from '../../services/aiService';
import { DashboardBlocks } from '../../blocks/registry';

function Section({ title, children }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function ItemList({ items, onRemove, renderLabel }) {
  return (
    <View style={styles.list}>
      {items.length === 0 && <Text style={styles.empty}>None configured yet.</Text>}
      {items.map((item) => (
        <View key={item.id || item} style={styles.itemRow}>
          <Text style={styles.itemText}>{renderLabel ? renderLabel(item) : item}</Text>
          <TouchableOpacity onPress={() => onRemove(item.id || item)} activeOpacity={0.8}>
            <Text style={styles.removeText}>Remove</Text>
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

function AddRow({ placeholder, onAdd, extraInput }) {
  const [value, setValue] = useState('');
  const [extra, setExtra] = useState(extraInput ? extraInput.defaultValue || '' : '');

  const handleAdd = () => {
    if (!value.trim()) return;
    if (extraInput && !extra.trim()) return;
    onAdd(value.trim(), extraInput ? extra.trim() : undefined);
    setValue('');
    if (extraInput) setExtra(extraInput.defaultValue || '');
  };

  return (
    <View style={styles.addRow}>
      <TextInput
        style={[styles.input, { flex: 1 }]}
        placeholder={placeholder}
        placeholderTextColor="#607d8b"
        value={value}
        onChangeText={setValue}
        onSubmitEditing={handleAdd}
      />
      {extraInput && (
        <TextInput
          style={[styles.input, { flex: 1, marginLeft: 8 }]}
          placeholder={extraInput.placeholder}
          placeholderTextColor="#607d8b"
          value={extra}
          onChangeText={setExtra}
        />
      )}
      <TouchableOpacity style={styles.addBtn} onPress={handleAdd} activeOpacity={0.8}>
        <Text style={styles.addBtnText}>Add</Text>
      </TouchableOpacity>
    </View>
  );
}

function MiniSelect({ value, onChange, options, placeholder }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <View style={{ flex: 1 }}>
      <TouchableOpacity style={styles.miniSelect} onPress={() => setOpen(!open)} activeOpacity={0.8}>
        <Text style={styles.miniSelectText} numberOfLines={1}>{selected ? selected.label : (placeholder || 'Select...')}</Text>
        <Text style={styles.miniSelectArrow}>{open ? '▲' : '▼'}</Text>
      </TouchableOpacity>
      {open && (
        <View style={styles.miniDropdown}>
          {options.map((o) => (
            <TouchableOpacity key={o.value} style={[styles.miniOption, value === o.value && styles.miniOptionActive]} onPress={() => { onChange(o.value); setOpen(false); }} activeOpacity={0.8}>
              <Text style={[styles.miniOptionText, value === o.value && styles.miniOptionTextActive]}>{o.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

function SetupForm({ rods, reels, onAdd }) {
  const [name, setName] = useState('');
  const [rodId, setRodId] = useState('');
  const [reelId, setReelId] = useState('');
  const [lineThickness, setLineThickness] = useState('');
  const [lineType, setLineType] = useState('');

  const handleAdd = () => {
    if (!name.trim() || !rodId || !reelId) return;
    onAdd({
      name: name.trim(),
      rodId,
      reelId,
      lineThickness: lineThickness.trim() || undefined,
      lineType: lineType.trim() || undefined,
    });
    setName(''); setRodId(''); setReelId(''); setLineThickness(''); setLineType('');
  };

  return (
    <View style={styles.formCard}>
      <TextInput style={styles.input} placeholder="Setup name (e.g. Carp Combo 1)" placeholderTextColor="#607d8b" value={name} onChangeText={setName} />
      <View style={styles.pickerRow}>
        <Text style={styles.pickerLabel}>Rod:</Text>
        <MiniSelect value={rodId} onChange={setRodId} placeholder="Select rod..." options={rods.map((r) => ({ value: r.id, label: r.name }))} />
      </View>
      <View style={styles.pickerRow}>
        <Text style={styles.pickerLabel}>Reel:</Text>
        <MiniSelect value={reelId} onChange={setReelId} placeholder="Select reel..." options={reels.map((r) => ({ value: r.id, label: r.name }))} />
      </View>
      <View style={styles.pickerRow}>
        <Text style={styles.pickerLabel}>Line:</Text>
        <TextInput style={[styles.input, { flex: 1 }]} placeholder="Thickness (e.g. 0.35mm)" placeholderTextColor="#607d8b" value={lineThickness} onChangeText={setLineThickness} />
        <TextInput style={[styles.input, { flex: 1, marginLeft: 8 }]} placeholder="Type (e.g. Mono)" placeholderTextColor="#607d8b" value={lineType} onChangeText={setLineType} />
      </View>
      <TouchableOpacity style={styles.addBtn} onPress={handleAdd} activeOpacity={0.8}>
        <Text style={styles.addBtnText}>Add Setup</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function SettingsScreen() {
  const settings = useAppStore((s) => s.settings);
  const addPresentationStyle = useAppStore((s) => s.addPresentationStyle);
  const removePresentationStyle = useAppStore((s) => s.removePresentationStyle);
  const addBait = useAppStore((s) => s.addBait);
  const removeBait = useAppStore((s) => s.removeBait);
  const addDip = useAppStore((s) => s.addDip);
  const removeDip = useAppStore((s) => s.removeDip);
  const addFloatieType = useAppStore((s) => s.addFloatieType);
  const removeFloatieType = useAppStore((s) => s.removeFloatieType);
  const addEquipment = useAppStore((s) => s.addEquipment);
  const removeEquipment = useAppStore((s) => s.removeEquipment);
  const addSetup = useAppStore((s) => s.addSetup);
  const removeSetup = useAppStore((s) => s.removeSetup);
  const updateAiSettings = useAppStore((s) => s.updateAiSettings);
  const toggleBlock = useAppStore((s) => s.toggleBlock);

  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'presentations');
  const [showKey, setShowKey] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    const requested = searchParams.get('tab');
    if (requested) setActiveTab(requested);
  }, [searchParams]);

  const aiConfig = settings.ai || { provider: 'gemini', model: 'gemini-2.5-flash', apiKey: '', baseUrl: '' };
  const providerMeta = getProviderMeta(aiConfig.provider);
  const blockPrefs = settings.blocks || { weather: true, 'ai-assistant': true };

  const handleTestAi = async () => {
    setTestingAi(true);
    setTestResult(null);
    try {
      const reply = await testAiConnection(aiConfig);
      setTestResult({ ok: true, message: `Success: ${reply}` });
    } catch (err) {
      setTestResult({ ok: false, message: err?.message || 'Connection failed.' });
    } finally {
      setTestingAi(false);
    }
  };

  const tabs = [
    { key: 'presentations', label: 'Presentations' },
    { key: 'baits', label: 'Baits' },
    { key: 'dips', label: 'Dips' },
    { key: 'floaties', label: 'Floaties' },
    { key: 'equipment', label: 'Equipment' },
    { key: 'setups', label: 'Setups' },
    { key: 'ai', label: 'AI Provider' },
    { key: 'blocks', label: 'Dashboard Blocks' },
  ];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.pageTitle}>Settings</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {tabs.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tab, activeTab === t.key && styles.tabActive]}
            onPress={() => setActiveTab(t.key)}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabText, activeTab === t.key && styles.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {activeTab === 'presentations' && (
        <Section title="Presentation Styles">
          <AddRow placeholder="New presentation style..." onAdd={addPresentationStyle} />
          <ItemList
            items={settings.presentationStyles}
            onRemove={removePresentationStyle}
          />
        </Section>
      )}

      {activeTab === 'baits' && (
        <Section title="Available Baits">
          <AddRow
            placeholder="Bait name..."
            extraInput={{ placeholder: 'Category (bait/trace/feed)', defaultValue: 'bait' }}
            onAdd={addBait}
          />
          <ItemList
            items={settings.baits}
            onRemove={removeBait}
            renderLabel={(b) => `${b.name} (${b.category})`}
          />
        </Section>
      )}

      {activeTab === 'dips' && (
        <Section title="Available Dips">
          <AddRow placeholder="New dip..." onAdd={addDip} />
          <ItemList
            items={settings.dips}
            onRemove={removeDip}
            renderLabel={(d) => d.name}
          />
        </Section>
      )}

      {activeTab === 'floaties' && (
        <Section title="Floatie Types">
          <AddRow placeholder="New floatie type..." onAdd={addFloatieType} />
          <ItemList
            items={settings.floatieTypes}
            onRemove={removeFloatieType}
            renderLabel={(f) => f.name}
          />
        </Section>
      )}

      {activeTab === 'equipment' && (
        <>
          <Section title="Rods">
            <AddRow placeholder="Rod name..." onAdd={(name) => addEquipment('rods', name)} />
            <ItemList items={settings.equipment.rods || []} onRemove={(id) => removeEquipment('rods', id)} renderLabel={(e) => e.name} />
          </Section>
          <Section title="Reels">
            <AddRow placeholder="Reel name..." onAdd={(name) => addEquipment('reels', name)} />
            <ItemList items={settings.equipment.reels || []} onRemove={(id) => removeEquipment('reels', id)} renderLabel={(e) => e.name} />
          </Section>
        </>
      )}

      {activeTab === 'setups' && (
        <>
          <Section title="Create Setup">
            <SetupForm
              rods={settings.equipment.rods || []}
              reels={settings.equipment.reels || []}
              onAdd={addSetup}
            />
          </Section>
          <Section title="Saved Setups">
            <ItemList
              items={settings.equipment.setups || []}
              onRemove={removeSetup}
              renderLabel={(su) => {
                const rod = (settings.equipment.rods || []).find((r) => r.id === su.rodId);
                const reel = (settings.equipment.reels || []).find((r) => r.id === su.reelId);
                const line = [su.lineThickness, su.lineType].filter(Boolean).join(' ');
                return `${su.name}${rod ? ' — ' + rod.name : ''}${reel ? ' / ' + reel.name : ''}${line ? ' (' + line + ')' : ''}`;
              }}
            />
          </Section>
        </>
      )}

      {activeTab === 'ai' && (
        <Section title="AI Provider (Bring Your Own Key)">
          <View style={styles.formCard}>
            <View style={styles.pickerRow}>
              <Text style={styles.pickerLabel}>Provider:</Text>
              <MiniSelect
                value={aiConfig.provider}
                onChange={(providerId) => {
                  const nextMeta = getProviderMeta(providerId);
                  setTestResult(null);
                  updateAiSettings({
                    provider: providerId,
                    model: nextMeta.defaultModel,
                  });
                }}
                options={AI_PROVIDERS.map((p) => ({ value: p.id, label: p.name }))}
              />
            </View>
            <Text style={styles.helperNote}>{providerMeta.note}</Text>

            <View style={styles.pickerRow}>
              <Text style={styles.pickerLabel}>Model:</Text>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder={providerMeta.defaultModel}
                placeholderTextColor="#607d8b"
                value={aiConfig.model || ''}
                onChangeText={(model) => updateAiSettings({ model })}
              />
            </View>

            {aiConfig.provider === 'custom' && (
              <View style={styles.pickerRow}>
                <Text style={styles.pickerLabel}>URL:</Text>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="http://localhost:11434/v1/chat/completions"
                  placeholderTextColor="#607d8b"
                  value={aiConfig.baseUrl || ''}
                  onChangeText={(baseUrl) => updateAiSettings({ baseUrl })}
                />
              </View>
            )}

            <View style={styles.pickerRow}>
              <Text style={styles.pickerLabel}>API Key:</Text>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder={providerMeta.requiresKey ? 'Paste your API key...' : 'Optional for local endpoints'}
                placeholderTextColor="#607d8b"
                secureTextEntry={!showKey}
                value={aiConfig.apiKey || ''}
                onChangeText={(apiKey) => updateAiSettings({ apiKey })}
              />
              <TouchableOpacity
                style={styles.toggleKeyBtn}
                onPress={() => setShowKey((v) => !v)}
                activeOpacity={0.8}
              >
                <Text style={styles.toggleKeyText}>{showKey ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.aiActionRow}>
              <TouchableOpacity
                style={[styles.addBtn, { marginLeft: 0 }]}
                onPress={handleTestAi}
                disabled={testingAi}
                activeOpacity={0.8}
              >
                <Text style={styles.addBtnText}>
                  {testingAi ? 'Testing...' : 'Test Connection'}
                </Text>
              </TouchableOpacity>
              {Boolean(aiConfig.apiKey) && (
                <TouchableOpacity
                  style={styles.clearKeyBtn}
                  onPress={() => {
                    updateAiSettings({ apiKey: '' });
                    setTestResult(null);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.removeText}>Clear Key</Text>
                </TouchableOpacity>
              )}
            </View>

            {testResult && (
              <Text style={[styles.testMsg, testResult.ok ? styles.testOk : styles.testErr]}>
                {testResult.message}
              </Text>
            )}

            <Text style={styles.privacyNote}>
              Your API key is stored only in this browser&apos;s localStorage and sent directly from
              your device to the provider you select.
            </Text>
          </View>
        </Section>
      )}

      {activeTab === 'blocks' && (
        <Section title="Dashboard Right-Rail Blocks">
          <View style={styles.list}>
            {DashboardBlocks.map((block) => {
              const enabled = blockPrefs[block.id] !== false;
              return (
                <View key={block.id} style={styles.itemRow}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={styles.itemText}>{block.title}</Text>
                    <Text style={styles.blockDesc}>{block.description}</Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.blockToggleBtn, enabled ? styles.blockToggleOn : styles.blockToggleOff]}
                    onPress={() => toggleBlock(block.id)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.blockToggleText}>{enabled ? 'Visible' : 'Hidden'}</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        </Section>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, maxWidth: 800 },
  headerRow: { marginBottom: 20 },
  pageTitle: { fontSize: 28, fontWeight: 'bold', color: '#e0e0e0' },

  tabs: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#132f4c',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
  },
  tabActive: { backgroundColor: '#00acc1', borderColor: '#00acc1' },
  tabText: { color: '#90a4ae', fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: '#fff' },

  section: { marginBottom: 24 },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#00acc1',
    letterSpacing: 1,
    marginBottom: 12,
  },
  empty: { color: '#607d8b', fontStyle: 'italic' },

  addRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  input: {
    backgroundColor: '#0d2137',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
    borderRadius: 8,
    padding: 10,
    color: '#e0e0e0',
    fontSize: 14,
  },
  addBtn: {
    backgroundColor: '#00acc1',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginLeft: 8,
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  list: { gap: 8 },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#132f4c',
    borderRadius: 8,
    padding: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.15)',
  },
  itemText: { color: '#e0e0e0', fontSize: 14, fontWeight: '600' },
  removeText: { color: '#ef5350', fontSize: 12, fontWeight: '600' },

  formCard: { backgroundColor: '#132f4c', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0,188,212,0.25)', padding: 16, marginBottom: 16 },
  pickerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  pickerLabel: { fontSize: 13, color: '#90a4ae', width: 60 },

  miniSelect: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#0d2137', borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)', borderRadius: 8, padding: 10, height: 40 },
  miniSelectText: { color: '#e0e0e0', fontSize: 14, flex: 1 },
  miniSelectArrow: { color: '#90a4ae', fontSize: 12 },
  miniDropdown: { backgroundColor: '#0d2137', borderWidth: 1, borderColor: 'rgba(0,188,212,0.3)', borderRadius: 8, marginTop: 4, overflow: 'hidden' },
  miniOption: { padding: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(0,188,212,0.1)' },
  miniOptionActive: { backgroundColor: 'rgba(0,172,193,0.15)' },
  miniOptionText: { color: '#e0e0e0', fontSize: 14 },
  miniOptionTextActive: { color: '#00acc1', fontWeight: '600' },

  helperNote: { color: '#90a4ae', fontSize: 12, marginBottom: 12, lineHeight: 17 },
  toggleKeyBtn: {
    marginLeft: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#1e3a5f',
  },
  toggleKeyText: { color: '#00acc1', fontSize: 12, fontWeight: '600' },
  aiActionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  clearKeyBtn: { paddingHorizontal: 10, paddingVertical: 8 },
  testMsg: { fontSize: 12, marginTop: 10, lineHeight: 17 },
  testOk: { color: '#66bb6a' },
  testErr: { color: '#ef5350' },
  privacyNote: { color: '#607d8b', fontSize: 11, marginTop: 12, lineHeight: 16 },
  blockDesc: { color: '#90a4ae', fontSize: 12, marginTop: 3 },
  blockToggleBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  blockToggleOn: { backgroundColor: '#2e7d32' },
  blockToggleOff: { backgroundColor: '#455a64' },
  blockToggleText: { color: '#fff', fontSize: 12, fontWeight: '700' },
});
