import { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Image, Modal } from 'react-native';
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
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [imageId]);

  if (!uri) return null;
  return <Image source={{ uri }} style={styles.tackleThumb} resizeMode="cover" />;
}

function TackleItemList({ items, category, onToggleStock, onEdit, onRemove }) {
  return (
    <View style={styles.list}>
      {items.length === 0 && <Text style={styles.empty}>None configured yet.</Text>}
      {items.map((item) => {
        const inStock = item.inStock !== false;
        const meta = [item.brand, item.floatieType, item.color].filter(Boolean).join(' • ');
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
              <TouchableOpacity onPress={() => onEdit(category, item)} activeOpacity={0.8}>
                <Text style={styles.editText}>Edit</Text>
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

function ItemList({ items, onRemove, onEdit, renderLabel }) {
  return (
    <View style={styles.list}>
      {items.length === 0 && <Text style={styles.empty}>None configured yet.</Text>}
      {items.map((item) => (
        <View key={item.id || item} style={styles.itemRow}>
          <Text style={styles.itemText}>{renderLabel ? renderLabel(item) : item}</Text>
          <View style={styles.tackleActions}>
            {onEdit && (
              <TouchableOpacity onPress={() => onEdit(item)} activeOpacity={0.8}>
                <Text style={styles.editText}>Edit</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => onRemove(item.id || item)} activeOpacity={0.8}>
              <Text style={styles.removeText}>Remove</Text>
            </TouchableOpacity>
          </View>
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

function SetupForm({ rods, reels, onAdd, editingSetup, onSaveEdit, onCancelEdit }) {
  const [name, setName] = useState('');
  const [rodId, setRodId] = useState('');
  const [reelId, setReelId] = useState('');
  const [lineThickness, setLineThickness] = useState('');
  const [lineType, setLineType] = useState('');

  useEffect(() => {
    if (editingSetup) {
      setName(editingSetup.name || '');
      setRodId(editingSetup.rodId || '');
      setReelId(editingSetup.reelId || '');
      setLineThickness(editingSetup.lineThickness || '');
      setLineType(editingSetup.lineType || '');
    } else {
      setName('');
      setRodId('');
      setReelId('');
      setLineThickness('');
      setLineType('');
    }
  }, [editingSetup]);

  const handleSubmit = () => {
    if (!name.trim() || !rodId || !reelId) return;
    const payload = {
      name: name.trim(),
      rodId,
      reelId,
      lineThickness: lineThickness.trim() || undefined,
      lineType: lineType.trim() || undefined,
    };
    if (editingSetup) {
      onSaveEdit(editingSetup.id, payload);
    } else {
      onAdd(payload);
      setName('');
      setRodId('');
      setReelId('');
      setLineThickness('');
      setLineType('');
    }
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
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TouchableOpacity style={[styles.addBtn, { flex: 1, marginLeft: 0, alignItems: 'center' }]} onPress={handleSubmit} activeOpacity={0.8}>
          <Text style={styles.addBtnText}>{editingSetup ? 'Save Changes' : 'Add Setup'}</Text>
        </TouchableOpacity>
        {editingSetup && (
          <TouchableOpacity style={[styles.addBtn, { backgroundColor: '#455a64', marginLeft: 0 }]} onPress={onCancelEdit} activeOpacity={0.8}>
            <Text style={styles.addBtnText}>Cancel</Text>
          </TouchableOpacity>
        )}
      </View>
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
  const updateSetup = useAppStore((s) => s.updateSetup);
  const removeSetup = useAppStore((s) => s.removeSetup);
  const [editingSetup, setEditingSetup] = useState(null);
  const addTackleItem = useAppStore((s) => s.addTackleItem);
  const updateTackleItem = useAppStore((s) => s.updateTackleItem);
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
  const mapTabParam = (param) => {
    if (!param) return 'tacklebox';
    if (param === 'ai' || param === 'blocks' || param === 'preferences') return 'preferences';
    if (param === 'equipment' || param === 'setups' || param === 'presentations' || param === 'gear') {
      return 'gear';
    }
    return 'tacklebox';
  };
  const [activeTab, setActiveTab] = useState(mapTabParam(searchParams.get('tab')));
  const [tackleFilter, setTackleFilter] = useState('all');
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    const requested = searchParams.get('tab');
    if (requested) setActiveTab(mapTabParam(requested));
  }, [searchParams]);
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
        .catch(() => { });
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
    deleteTackleImage(PENDING_IMAGE_ID).catch(() => { });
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

      const scanRes = await scanTackleImage(compressed.dataUrl, { aiConfig });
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

  const editPhotoInputRef = useRef(null);
  const [editItemState, setEditItemState] = useState({
    visible: false,
    category: 'dip',
    id: null,
    name: '',
    brand: '',
    color: '',
    floatieType: '',
    notes: '',
    imageId: null,
    previewUri: null,
    error: '',
  });

  const openEditTackle = (category, item) => {
    setEditItemState({
      visible: true,
      category,
      id: item.id,
      name: item.name || '',
      brand: item.brand || '',
      color: item.color || '',
      floatieType: item.floatieType || '',
      notes: item.notes || '',
      imageId: item.imageId || null,
      previewUri: null,
      error: '',
    });
    if (item.imageId) {
      getTackleImage(item.imageId)
        .then((uri) => {
          if (uri) setEditItemState((prev) => ({ ...prev, previewUri: uri }));
        })
        .catch(() => {});
    }
  };

  const handleEditPhotoSelected = async (e) => {
    const inputEl = e.target;
    const file = inputEl?.files?.[0];
    if (!file) {
      if (inputEl) inputEl.value = '';
      return;
    }
    try {
      const compressed = await compressImageFile(file, { maxWidth: 800, maxBytes: 150 * 1024 });
      if (inputEl) inputEl.value = '';
      setEditItemState((prev) => ({ ...prev, previewUri: compressed.dataUrl, error: '' }));
    } catch (err) {
      if (inputEl) inputEl.value = '';
      setEditItemState((prev) => ({
        ...prev,
        error: err?.message || 'Could not process selected photo.',
      }));
    }
  };

  const handleSaveEditTackle = async () => {
    if (!editItemState.name.trim()) {
      setEditItemState((prev) => ({ ...prev, error: 'Name is required.' }));
      return;
    }
    let nextImageId = editItemState.imageId;
    if (editItemState.previewUri && editItemState.previewUri.startsWith('data:')) {
      nextImageId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await saveTackleImage(nextImageId, editItemState.previewUri);
    }
    updateTackleItem(editItemState.category, editItemState.id, {
      name: editItemState.name.trim(),
      brand: editItemState.brand.trim(),
      color: editItemState.color.trim(),
      floatieType: editItemState.floatieType.trim(),
      notes: editItemState.notes.trim(),
      imageId: nextImageId,
    });
    setEditItemState((prev) => ({ ...prev, visible: false }));
  };

  const handleRemoveTackle = (category, id, imageId) => {
    removeTackleItem(category, id);
    if (imageId) {
      deleteTackleImage(imageId).catch(() => { });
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
    { key: 'tacklebox', label: 'Tacklebox' },
    { key: 'gear', label: 'Gear & Rigs' },
    { key: 'preferences', label: 'Preferences' },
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
        <input
        ref={editPhotoInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleEditPhotoSelected}
        style={{ display: 'none' }}
      />

      <Modal
        visible={editItemState.visible}
        transparent
        animationType="none"
        onRequestClose={() => setEditItemState((prev) => ({ ...prev, visible: false }))}
      >
        <View style={styles.editOverlay}>
          <View style={styles.editCard}>
            <View style={styles.editHeader}>
              <Text style={styles.editTitle}>Edit Tackle Item</Text>
              <TouchableOpacity
                onPress={() => setEditItemState((prev) => ({ ...prev, visible: false }))}
                activeOpacity={0.8}
              >
                <Text style={styles.editClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.editPhotoRow}>
              {editItemState.previewUri ? (
                <Image
                  source={{ uri: editItemState.previewUri }}
                  style={styles.editThumb}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.editThumbPlaceholder}>
                  <Text style={{ fontSize: 22 }}>📷</Text>
                </View>
              )}
              <TouchableOpacity
                style={styles.editPhotoBtn}
                onPress={() => {
                  if (editPhotoInputRef.current) {
                    editPhotoInputRef.current.value = '';
                    editPhotoInputRef.current.click();
                  }
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.editPhotoBtnText}>
                  {editItemState.previewUri ? '📷 Change Photo' : '📷 Add Photo'}
                </Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={[styles.input, { marginBottom: 8 }]}
              placeholder="Name *"
              placeholderTextColor="#607d8b"
              value={editItemState.name}
              onChangeText={(name) => setEditItemState((prev) => ({ ...prev, name }))}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Brand"
                placeholderTextColor="#607d8b"
                value={editItemState.brand}
                onChangeText={(brand) => setEditItemState((prev) => ({ ...prev, brand }))}
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Color"
                placeholderTextColor="#607d8b"
                value={editItemState.color}
                onChangeText={(color) => setEditItemState((prev) => ({ ...prev, color }))}
              />
            </View>
            {editItemState.category === 'floatie' && (
              <>
                <TextInput
                  style={[styles.input, { marginBottom: 6 }]}
                  placeholder="Floatie Type (e.g. Hard, Soft, Oozer, Mielie)"
                  placeholderTextColor="#607d8b"
                  value={editItemState.floatieType}
                  onChangeText={(floatieType) =>
                    setEditItemState((prev) => ({ ...prev, floatieType }))
                  }
                />
                <View style={styles.filterPillsRow}>
                  {['Hard', 'Soft', 'Oozer', 'Mielie'].map((ft) => (
                    <TouchableOpacity
                      key={ft}
                      style={[
                        styles.filterPill,
                        editItemState.floatieType === ft && styles.filterPillActive,
                      ]}
                      onPress={() => setEditItemState((prev) => ({ ...prev, floatieType: ft }))}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          editItemState.floatieType === ft && styles.filterPillTextActive,
                        ]}
                      >
                        {ft}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
            <TextInput
              style={[styles.input, { marginBottom: 10 }]}
              placeholder="Notes"
              placeholderTextColor="#607d8b"
              value={editItemState.notes}
              onChangeText={(notes) => setEditItemState((prev) => ({ ...prev, notes }))}
            />

            {editItemState.error ? <Text style={styles.scanError}>{editItemState.error}</Text> : null}

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={[styles.editActionBtn, { backgroundColor: '#455a64' }]}
                onPress={() => setEditItemState((prev) => ({ ...prev, visible: false }))}
                activeOpacity={0.8}
              >
                <Text style={styles.editActionText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.editActionBtn, { backgroundColor: '#00acc1' }]}
                onPress={handleSaveEditTackle}
                activeOpacity={0.8}
              >
                <Text style={styles.editActionText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>

      {activeTab === 'tacklebox' && (
        <Section title="Tacklebox (Dips, Floaties & Baits)">
          <TouchableOpacity
            style={styles.snapBtn}
            onPress={() => triggerCamera(tackleFilter === 'all' ? 'dip' : tackleFilter)}
            activeOpacity={0.85}
          >
            <Text style={styles.snapBtnText}>📷 Snap &amp; Stock Tackle</Text>
          </TouchableOpacity>
          {scanState.statusStep ? <Text style={styles.scanStatus}>{scanState.statusStep}</Text> : null}
          {scanState.error ? <Text style={styles.scanError}>{scanState.error}</Text> : null}

          <View style={styles.filterPillsRow}>
            {[
              { key: 'all', label: 'All' },
              { key: 'dip', label: 'Dips' },
              { key: 'floatie', label: 'Floaties' },
              { key: 'bait', label: 'Baits' },
            ].map((f) => (
              <TouchableOpacity
                key={f.key}
                style={[styles.filterPill, tackleFilter === f.key && styles.filterPillActive]}
                onPress={() => setTackleFilter(f.key)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    tackleFilter === f.key && styles.filterPillTextActive,
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {(tackleFilter === 'all' || tackleFilter === 'dip') && (
            <Section title="Dips">
              <AddRow placeholder="New dip..." onAdd={addDip} />
              <TackleItemList
                items={settings.dips}
                category="dip"
                onToggleStock={toggleTackleInStock}
                onEdit={openEditTackle}
                onRemove={handleRemoveTackle}
              />
            </Section>
          )}

          {(tackleFilter === 'all' || tackleFilter === 'floatie') && (
            <Section title="Floaties">
              <AddRow placeholder="New floatie type..." onAdd={addFloatieType} />
              <TackleItemList
                items={settings.floatieTypes}
                category="floatie"
                onToggleStock={toggleTackleInStock}
                onEdit={openEditTackle}
                onRemove={handleRemoveTackle}
              />
            </Section>
          )}

          {(tackleFilter === 'all' || tackleFilter === 'bait') && (
            <Section title="Baits/Feeds">
              <AddRow
                placeholder="Bait name..."
                extraInput={{ placeholder: 'Category (bait/trace/feed)', defaultValue: 'bait' }}
                onAdd={addBait}
              />
              <TackleItemList
                items={settings.baits}
                category="bait"
                onToggleStock={toggleTackleInStock}
                onEdit={openEditTackle}
                onRemove={handleRemoveTackle}
              />
            </Section>
          )}
        </Section>
      )}

      {activeTab === 'gear' && (
        <>
          <Section title="Saved Setups">
            <SetupForm
              rods={settings.equipment.rods || []}
              reels={settings.equipment.reels || []}
              onAdd={addSetup}
              editingSetup={editingSetup}
              onSaveEdit={(id, updates) => {
                updateSetup(id, updates);
                setEditingSetup(null);
              }}
              onCancelEdit={() => setEditingSetup(null)}
            />
            <ItemList
              items={settings.equipment.setups || []}
              onEdit={(su) => setEditingSetup(su)}
              onRemove={(id) => {
                if (editingSetup?.id === id) setEditingSetup(null);
                removeSetup(id);
              }}
              renderLabel={(su) => {
                const rod = (settings.equipment.rods || []).find((r) => r.id === su.rodId);
                const reel = (settings.equipment.reels || []).find((r) => r.id === su.reelId);
                const line = [su.lineThickness, su.lineType].filter(Boolean).join(' ');
                return `${su.name}${rod ? ' — ' + rod.name : ''}${reel ? ' / ' + reel.name : ''}${line ? ' (' + line + ')' : ''}`;
              }}
            />
          </Section>
          <Section title="Rods">
            <AddRow placeholder="Rod name..." onAdd={(name) => addEquipment('rods', name)} />
            <ItemList
              items={settings.equipment.rods || []}
              onRemove={(id) => removeEquipment('rods', id)}
              renderLabel={(e) => e.name}
            />
          </Section>
          <Section title="Reels">
            <AddRow placeholder="Reel name..." onAdd={(name) => addEquipment('reels', name)} />
            <ItemList
              items={settings.equipment.reels || []}
              onRemove={(id) => removeEquipment('reels', id)}
              renderLabel={(e) => e.name}
            />
          </Section>
          <Section title="Presentation Styles">
            <AddRow placeholder="New presentation style..." onAdd={addPresentationStyle} />
            <ItemList items={settings.presentationStyles} onRemove={removePresentationStyle} />
          </Section>
        </>
      )}

      {activeTab === 'preferences' && (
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
      <input
        ref={editPhotoInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleEditPhotoSelected}
        style={{ display: 'none' }}
      />

      <Modal
        visible={editItemState.visible}
        transparent
        animationType="none"
        onRequestClose={() => setEditItemState((prev) => ({ ...prev, visible: false }))}
      >
        <View style={styles.editOverlay}>
          <View style={styles.editCard}>
            <View style={styles.editHeader}>
              <Text style={styles.editTitle}>Edit Tackle Item</Text>
              <TouchableOpacity
                onPress={() => setEditItemState((prev) => ({ ...prev, visible: false }))}
                activeOpacity={0.8}
              >
                <Text style={styles.editClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.editPhotoRow}>
              {editItemState.previewUri ? (
                <Image
                  source={{ uri: editItemState.previewUri }}
                  style={styles.editThumb}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.editThumbPlaceholder}>
                  <Text style={{ fontSize: 22 }}>📷</Text>
                </View>
              )}
              <TouchableOpacity
                style={styles.editPhotoBtn}
                onPress={() => {
                  if (editPhotoInputRef.current) {
                    editPhotoInputRef.current.value = '';
                    editPhotoInputRef.current.click();
                  }
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.editPhotoBtnText}>
                  {editItemState.previewUri ? '📷 Change Photo' : '📷 Add Photo'}
                </Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={[styles.input, { marginBottom: 8 }]}
              placeholder="Name *"
              placeholderTextColor="#607d8b"
              value={editItemState.name}
              onChangeText={(name) => setEditItemState((prev) => ({ ...prev, name }))}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Brand"
                placeholderTextColor="#607d8b"
                value={editItemState.brand}
                onChangeText={(brand) => setEditItemState((prev) => ({ ...prev, brand }))}
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Color"
                placeholderTextColor="#607d8b"
                value={editItemState.color}
                onChangeText={(color) => setEditItemState((prev) => ({ ...prev, color }))}
              />
            </View>
            {editItemState.category === 'floatie' && (
              <>
                <TextInput
                  style={[styles.input, { marginBottom: 6 }]}
                  placeholder="Floatie Type (e.g. Hard, Soft, Oozer, Mielie)"
                  placeholderTextColor="#607d8b"
                  value={editItemState.floatieType}
                  onChangeText={(floatieType) =>
                    setEditItemState((prev) => ({ ...prev, floatieType }))
                  }
                />
                <View style={styles.filterPillsRow}>
                  {['Hard', 'Soft', 'Oozer', 'Mielie'].map((ft) => (
                    <TouchableOpacity
                      key={ft}
                      style={[
                        styles.filterPill,
                        editItemState.floatieType === ft && styles.filterPillActive,
                      ]}
                      onPress={() => setEditItemState((prev) => ({ ...prev, floatieType: ft }))}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          editItemState.floatieType === ft && styles.filterPillTextActive,
                        ]}
                      >
                        {ft}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
            <TextInput
              style={[styles.input, { marginBottom: 10 }]}
              placeholder="Notes"
              placeholderTextColor="#607d8b"
              value={editItemState.notes}
              onChangeText={(notes) => setEditItemState((prev) => ({ ...prev, notes }))}
            />

            {editItemState.error ? <Text style={styles.scanError}>{editItemState.error}</Text> : null}

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={[styles.editActionBtn, { backgroundColor: '#455a64' }]}
                onPress={() => setEditItemState((prev) => ({ ...prev, visible: false }))}
                activeOpacity={0.8}
              >
                <Text style={styles.editActionText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.editActionBtn, { backgroundColor: '#00acc1' }]}
                onPress={handleSaveEditTackle}
                activeOpacity={0.8}
              >
                <Text style={styles.editActionText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  filterPillsRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  filterPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#132f4c',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
    alignItems: 'center',
  },
  filterPillActive: { backgroundColor: '#00acc1', borderColor: '#00acc1' },
  filterPillText: { color: '#90a4ae', fontSize: 12, fontWeight: '600' },
  filterPillTextActive: { color: '#fff' },
  editText: { color: '#fbc02d', fontSize: 12, fontWeight: '600' },
  editOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  editCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#132f4c',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.35)',
    padding: 16,
  },
  editHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  editTitle: { fontSize: 18, fontWeight: '700', color: '#e0e0e0' },
  editClose: { color: '#90a4ae', fontSize: 18 },
  editPhotoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  editThumb: { width: 60, height: 60, borderRadius: 8, backgroundColor: '#0d2137' },
  editThumbPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#0d2137',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
  },
  editPhotoBtn: {
    backgroundColor: '#1e3a5f',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  editPhotoBtnText: { color: '#00acc1', fontSize: 13, fontWeight: '600' },
  editActionBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  editActionText: { color: '#fff', fontSize: 14, fontWeight: '700' },
});
