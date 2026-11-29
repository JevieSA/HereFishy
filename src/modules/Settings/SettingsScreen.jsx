import { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Image } from 'react-native';
import { useSearchParams } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { AI_PROVIDERS, getProviderMeta, testAiConnection } from '../../services/aiService';
import { DashboardBlocks } from '../../blocks/registry';
import { compressImageFile } from '../../utils/imageCompression';
import { scanTackleImage } from '../../services/tackleScanner';
import { saveTackleImage, getTackleImage, deleteTackleImage } from '../../services/tackleboxMedia';
import TackleScanReviewModal from '../../components/TackleScanReviewModal';

function Section({ title, children }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function TackleThumbnail({ imageId }) {
  const [uri, setUri] = useState(null);
  useEffect(() => {
    let active = true;
    if (!imageId) {
      setUri(null);
      return;
    }
    getTackleImage(imageId)
      .then((res) => {
        if (active) setUri(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [imageId]);

  if (!uri) return null;
  return <Image source={{ uri }} style={styles.tackleThumb} resizeMode="cover" />;
}

function TackleItemList({ items, category, onToggleStock, onRemove }) {
  return (
    <View style={styles.list}>
      {items.length === 0 && <Text style={styles.empty}>None configured yet.</Text>}
      {items.map((item) => {
        const inStock = item.inStock !== false;
        const meta = [item.brand, item.color].filter(Boolean).join(' • ');
        return (
          <View key={item.id} style={[styles.itemRow, !inStock && styles.itemRowOut]}>
            <View style={styles.tackleLeft}>
              <TackleThumbnail imageId={item.imageId} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.itemText} numberOfLines={1}>
                  {item.name}
                </Text>
                {meta ? <Text style={styles.tackleMeta}>{meta}</Text> : null}
                {item.notes ? (
                  <Text style={styles.tackleNotes} numberOfLines={1}>
                    {item.notes}
                  </Text>
                ) : null}
              </View>
            </View>
            <View style={styles.tackleActions}>
              <TouchableOpacity
                style={[styles.stockPill, inStock ? styles.stockIn : styles.stockOut]}
                onPress={() => onToggleStock(category, item.id)}
                activeOpacity={0.8}
              >
                <Text style={styles.stockPillText}>{inStock ? 'In Stock' : 'Out'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => onRemove(category, item.id, item.imageId)} activeOpacity={0.8}>
                <Text style={styles.removeText}>Remove</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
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
  const addTackleItem = useAppStore((s) => s.addTackleItem);
  const toggleTackleInStock = useAppStore((s) => s.toggleTackleInStock);
  const removeTackleItem = useAppStore((s) => s.removeTackleItem);
  const setStagedTacklePhoto = useAppStore((s) => s.setStagedTacklePhoto);
  const clearStagedTacklePhoto = useAppStore((s) => s.clearStagedTacklePhoto);
  const setAiPlanTier = useAppStore((s) => s.setAiPlanTier);
  const setAiModelOverride = useAppStore((s) => s.setAiModelOverride);
  const setAiPromptsSilenced = useAppStore((s) => s.setAiPromptsSilenced);
  const updateAiSettings = useAppStore((s) => s.updateAiSettings);
  const toggleBlock = useAppStore((s) => s.toggleBlock);

  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'presentations');
  const [showKey, setShowKey] = useState(false);
  const [showAdvancedAi, setShowAdvancedAi] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const fileInputRef = useRef(null);
  const [scanState, setScanState] = useState({
    visible: false,
    imageDataUrl: null,
    detectedItems: [],
    scanMessage: '',
    scanning: false,
    defaultCategory: 'dip',
    statusStep: '',
    error: '',
  });

  const PENDING_SCAN_KEY = 'herefishy_pending_scan';
  const PENDING_IMAGE_ID = 'pending-scan-image';

  // Restore pending scan if the mobile browser reloaded after returning from camera
  useEffect(() => {
    let active = true;
    try {
      const raw = window.sessionStorage?.getItem(PENDING_SCAN_KEY);
      if (!raw) return;
      const pending = JSON.parse(raw);
      getTackleImage(PENDING_IMAGE_ID)
        .then((dataUrl) => {
          if (!active || !dataUrl) return;
          if (pending.tab) setActiveTab(pending.tab);
          setScanState({
            visible: true,
            imageDataUrl: dataUrl,
            detectedItems: pending.detectedItems || [],
            scanMessage: pending.scanMessage || 'Restored captured photo.',
            scanning: false,
            defaultCategory: pending.defaultCategory || 'dip',
            statusStep: 'Restored pending capture after reload',
            error: '',
          });
        })
        .catch(() => {});
    } catch (_) {
      /* ignore */
    }
    return () => {
      active = false;
    };
  }, []);

  const clearPendingScan = () => {
    try {
      window.sessionStorage?.removeItem(PENDING_SCAN_KEY);
    } catch (_) {
      /* ignore */
    }
    deleteTackleImage(PENDING_IMAGE_ID).catch(() => {});
  };

  const triggerCamera = (category) => {
    setScanState((prev) => ({
      ...prev,
      defaultCategory: category,
      statusStep: 'Opening camera…',
      error: '',
    }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileSelected = async (e) => {
    const inputEl = e.target;
    const file = inputEl?.files?.[0];
    if (!file) {
      setScanState((prev) => ({
        ...prev,
        statusStep: '',
        error: 'Camera cancelled or no photo was returned.',
      }));
      if (inputEl) inputEl.value = '';
      return;
    }

    try {
      setScanState((prev) => ({
        ...prev,
        statusStep: `onChange fired (${file.name || 'photo'}) — compressing…`,
        error: '',
      }));

      const compressed = await compressImageFile(file, { maxWidth: 800, maxBytes: 150 * 1024 });
      if (inputEl) inputEl.value = '';

      // Persist immediately to survive mobile tab reloads
      await saveTackleImage(PENDING_IMAGE_ID, compressed.dataUrl);
      setStagedTacklePhoto({
        imageId: PENDING_IMAGE_ID,
        dataUrl: compressed.dataUrl,
        defaultCategory: scanState.defaultCategory,
      });
      try {
        window.sessionStorage?.setItem(
          PENDING_SCAN_KEY,
          JSON.stringify({
            tab: activeTab,
            defaultCategory: scanState.defaultCategory,
            detectedItems: [],
            scanMessage: 'Photo ready to review.',
          })
        );
      } catch (_) {
        /* ignore */
      }

      setScanState((prev) => ({
        ...prev,
        visible: true,
        imageDataUrl: compressed.dataUrl,
        detectedItems: [],
        scanMessage: 'Scanning label…',
        scanning: true,
        statusStep: 'Opening review modal…',
        error: '',
      }));

      const scanRes = await scanTackleImage(compressed.dataUrl);
      try {
        window.sessionStorage?.setItem(
          PENDING_SCAN_KEY,
          JSON.stringify({
            tab: activeTab,
            defaultCategory: scanState.defaultCategory,
            detectedItems: scanRes.items || [],
            scanMessage: scanRes.message || '',
          })
        );
      } catch (_) {
        /* ignore */
      }

      setScanState((prev) => ({
        ...prev,
        detectedItems: scanRes.items || [],
        scanMessage: scanRes.message || '',
        scanning: false,
        statusStep: '',
      }));
    } catch (err) {
      if (inputEl) inputEl.value = '';
      setScanState((prev) => ({
        ...prev,
        visible: false,
        scanning: false,
        statusStep: '',
        error: err?.message || 'Could not process selected photo.',
      }));
    }
  };

  const handleSaveScannedItems = async (items) => {
    let imageId = null;
    if (scanState.imageDataUrl) {
      imageId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await saveTackleImage(imageId, scanState.imageDataUrl);
    }
    items.forEach((item) => {
      addTackleItem({
        ...item,
        imageId,
        inStock: true,
      });
    });
    clearPendingScan();
    clearStagedTacklePhoto();
    setScanState((prev) => ({
      ...prev,
      visible: false,
      imageDataUrl: null,
      detectedItems: [],
      statusStep: '',
      error: '',
    }));
  };

  const handleRemoveTackle = (category, id, imageId) => {
    removeTackleItem(category, id);
    if (imageId) {
      deleteTackleImage(imageId).catch(() => {});
    }
  };

  useEffect(() => {
    const requested = searchParams.get('tab');
    if (requested) setActiveTab(requested);
  }, [searchParams]);

  const aiConfig = settings.ai || { provider: 'gemini', planTier: 'free', apiKey: '', baseUrl: '' };
  const providerMeta = getProviderMeta(aiConfig.provider);
  const aiPromptsSilenced = Boolean(settings.aiPromptsSilenced);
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
          <TouchableOpacity
            style={styles.snapBtn}
            onPress={() => triggerCamera('bait')}
            activeOpacity={0.85}
          >
            <Text style={styles.snapBtnText}>📷 Snap &amp; Stock Bait</Text>
          </TouchableOpacity>
          {scanState.statusStep ? <Text style={styles.scanStatus}>{scanState.statusStep}</Text> : null}
          {scanState.error ? <Text style={styles.scanError}>{scanState.error}</Text> : null}
          <AddRow
            placeholder="Bait name..."
            extraInput={{ placeholder: 'Category (bait/trace/feed)', defaultValue: 'bait' }}
            onAdd={addBait}
          />
          <TackleItemList
            items={settings.baits}
            category="bait"
            onToggleStock={toggleTackleInStock}
            onRemove={handleRemoveTackle}
          />
        </Section>
      )}

      {activeTab === 'dips' && (
        <Section title="Available Dips">
          <TouchableOpacity
            style={styles.snapBtn}
            onPress={() => triggerCamera('dip')}
            activeOpacity={0.85}
          >
            <Text style={styles.snapBtnText}>📷 Snap &amp; Stock Dip</Text>
          </TouchableOpacity>
          {scanState.statusStep ? <Text style={styles.scanStatus}>{scanState.statusStep}</Text> : null}
          {scanState.error ? <Text style={styles.scanError}>{scanState.error}</Text> : null}
          <AddRow placeholder="New dip..." onAdd={addDip} />
          <TackleItemList
            items={settings.dips}
            category="dip"
            onToggleStock={toggleTackleInStock}
            onRemove={handleRemoveTackle}
          />
        </Section>
      )}

      {activeTab === 'floaties' && (
        <Section title="Floatie Types">
          <TouchableOpacity
            style={styles.snapBtn}
            onPress={() => triggerCamera('floatie')}
            activeOpacity={0.85}
          >
            <Text style={styles.snapBtnText}>📷 Snap &amp; Stock Floatie</Text>
          </TouchableOpacity>
          {scanState.statusStep ? <Text style={styles.scanStatus}>{scanState.statusStep}</Text> : null}
          {scanState.error ? <Text style={styles.scanError}>{scanState.error}</Text> : null}
          <AddRow placeholder="New floatie type..." onAdd={addFloatieType} />
          <TackleItemList
            items={settings.floatieTypes}
            category="floatie"
            onToggleStock={toggleTackleInStock}
            onRemove={handleRemoveTackle}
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
                  setTestResult(null);
                  updateAiSettings({ provider: providerId });
                }}
                options={AI_PROVIDERS.map((p) => ({ value: p.id, label: p.name }))}
              />
            </View>
            <Text style={styles.helperNote}>{providerMeta.note}</Text>

            <View style={styles.pickerRow}>
              <Text style={styles.pickerLabel}>Plan Tier:</Text>
              <View style={{ flex: 1, flexDirection: 'row', gap: 8 }}>
                {[
                  { key: 'free', label: 'Free Tier' },
                  { key: 'paid', label: 'Paid Tier' },
                ].map((tier) => {
                  const active = (aiConfig.planTier || 'free') === tier.key;
                  return (
                    <TouchableOpacity
                      key={tier.key}
                      style={[styles.tierPill, active && styles.tierPillActive]}
                      onPress={() => {
                        setTestResult(null);
                        setAiPlanTier(tier.key);
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.tierPillText, active && styles.tierPillTextActive]}>
                        {tier.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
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

            <TouchableOpacity
              style={{ marginTop: 12 }}
              onPress={() => setShowAdvancedAi((v) => !v)}
              activeOpacity={0.8}
            >
              <Text style={styles.toggleKeyText}>
                {showAdvancedAi ? '▼ Hide Advanced Model Override' : '▶ Advanced: Override Model ID'}
              </Text>
            </TouchableOpacity>
            {showAdvancedAi && (
              <View style={[styles.pickerRow, { marginTop: 10, marginBottom: 0 }]}>
                <Text style={styles.pickerLabel}>Override:</Text>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Leave blank for automatic tier model"
                  placeholderTextColor="#607d8b"
                  value={aiConfig.modelOverrides?.[aiConfig.provider]?.[aiConfig.planTier || 'free'] || ''}
                  onChangeText={(val) =>
                    setAiModelOverride(aiConfig.provider, aiConfig.planTier || 'free', val)
                  }
                />
              </View>
            )}
          </View>

          <View style={styles.itemRow}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.itemText}>Disable / Silence AI Features &amp; Setup Prompts</Text>
              <Text style={styles.blockDesc}>
                Turn off AI nudges and prompts across the app. You can re-enable this anytime.
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.blockToggleBtn, aiPromptsSilenced ? styles.blockToggleOff : styles.blockToggleOn]}
              onPress={() => setAiPromptsSilenced(!aiPromptsSilenced)}
              activeOpacity={0.8}
            >
              <Text style={styles.blockToggleText}>{aiPromptsSilenced ? 'Silenced' : 'Enabled'}</Text>
            </TouchableOpacity>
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

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelected}
        style={{ display: 'none' }}
      />

      <TackleScanReviewModal
        visible={scanState.visible}
        imageDataUrl={scanState.imageDataUrl}
        detectedItems={scanState.detectedItems}
        scanMessage={scanState.scanMessage}
        scanning={scanState.scanning}
        defaultCategory={scanState.defaultCategory}
        onSave={handleSaveScannedItems}
        onCancel={() => {
          clearPendingScan();
    clearStagedTacklePhoto();
          setScanState((prev) => ({
            ...prev,
            visible: false,
            imageDataUrl: null,
            detectedItems: [],
            statusStep: '',
          }));
        }}
        onRetake={() => triggerCamera(scanState.defaultCategory)}
      />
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

  snapBtn: {
    backgroundColor: '#1e3a5f',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.4)',
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  snapBtnText: { color: '#00acc1', fontSize: 14, fontWeight: '700' },
  scanStatus: { color: '#00acc1', fontSize: 12, marginBottom: 8 },
  scanError: { color: '#ef5350', fontSize: 12, marginBottom: 8 },
  itemRowOut: { opacity: 0.65 },
  tackleLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  tackleThumb: {
    width: 42,
    height: 42,
    borderRadius: 6,
    backgroundColor: '#0d2137',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
  },
  tackleMeta: { color: '#90a4ae', fontSize: 12, marginTop: 2 },
  tackleNotes: { color: '#607d8b', fontSize: 11, marginTop: 1 },
  tackleActions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: 8 },
  stockPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  stockIn: { backgroundColor: '#2e7d32' },
  stockOut: { backgroundColor: '#455a64' },
  stockPillText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  tierPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#0d2137',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
    alignItems: 'center',
  },
  tierPillActive: { backgroundColor: '#00acc1', borderColor: '#00acc1' },
  tierPillText: { color: '#90a4ae', fontSize: 13, fontWeight: '600' },
  tierPillTextActive: { color: '#fff' },
});
