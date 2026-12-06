import { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  Image,
  ActivityIndicator,
} from 'react-native';

const CATEGORIES = [
  { key: 'dip', label: 'Dip' },
  { key: 'floatie', label: 'Floatie' },
  { key: 'bait', label: 'Bait' },
];

const FLOATIE_TYPE_SUGGESTIONS = ['Hard', 'Soft', 'Oozer', 'Mielie'];

function makeBlankItem(defaultCategory = 'dip') {
  return {
    category: defaultCategory,
    name: '',
    brand: '',
    color: '',
    floatieType: '',
    notes: '',
  };
}

export default function TackleScanReviewModal({
  visible,
  imageDataUrl,
  detectedItems,
  scanMessage,
  scanning,
  defaultCategory = 'dip',
  onSave,
  onCancel,
  onRetake,
}) {
  const [items, setItems] = useState([makeBlankItem(defaultCategory)]);
  const [showBulk, setShowBulk] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setError('');
    if (Array.isArray(detectedItems) && detectedItems.length > 0) {
      setItems(
        detectedItems.map((it) => ({
          category:
            it.category === 'dip' || it.category === 'floatie' || it.category === 'bait'
              ? it.category
              : defaultCategory,
          name: it.name || '',
          brand: it.brand || '',
          color: it.color || '',
          floatieType: it.floatieType || '',
          notes: it.notes || '',
        }))
      );
    } else {
      setItems([makeBlankItem(defaultCategory)]);
    }
  }, [visible, detectedItems, defaultCategory]);

  const updateItem = (idx, key, val) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [key]: val } : it)));
  };

  const handleSave = () => {
    const valid = items.filter((it) => it.name.trim());
    if (valid.length === 0) {
      setError('Please enter a name for at least one item.');
      return;
    }
    onSave(
      valid.map((it) => ({
        ...it,
        name: it.name.trim(),
        brand: it.brand.trim(),
        color: it.color.trim(),
        floatieType: (it.floatieType || '').trim(),
        notes: it.notes.trim(),
      }))
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={s.overlay}>
        <View style={s.card}>
          <View style={s.header}>
            <Text style={s.title}>Review &amp; Stock Tackle</Text>
            <TouchableOpacity onPress={onCancel} activeOpacity={0.8} style={s.closeBtn}>
              <Text style={s.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={s.body} contentContainerStyle={s.bodyContent}>
            {imageDataUrl ? (
              <View style={s.previewRow}>
                <Image source={{ uri: imageDataUrl }} style={s.thumbnail} resizeMode="cover" />
                <View style={{ flex: 1 }}>
                  {scanning ? (
                    <View style={s.scanningRow}>
                      <ActivityIndicator size="small" color="#00acc1" />
                      <Text style={s.scanningText}>
                        Reading label with AI… extracting item name, brand &amp; colour.
                      </Text>
                    </View>
                  ) : (
                    <Text style={s.statusText}>
                      {scanMessage || 'Photo ready to save.'}
                    </Text>
                  )}
                  {onRetake && (
                    <TouchableOpacity style={s.retakeBtn} onPress={onRetake} activeOpacity={0.8}>
                      <Text style={s.retakeText}>Retake Photo</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ) : null}

            {items.map((item, idx) => (
              <View key={idx} style={s.itemCard}>
                <View style={s.itemHeader}>
                  <Text style={s.itemTitle}>Item {idx + 1}</Text>
                  {items.length > 1 && (
                    <TouchableOpacity
                      onPress={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      activeOpacity={0.8}
                    >
                      <Text style={s.removeText}>Remove</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <Text style={s.label}>Category</Text>
                <View style={s.catRow}>
                  {CATEGORIES.map((cat) => {
                    const active = item.category === cat.key;
                    return (
                      <TouchableOpacity
                        key={cat.key}
                        style={[s.catPill, active && s.catPillActive]}
                        onPress={() => updateItem(idx, 'category', cat.key)}
                        activeOpacity={0.8}
                      >
                        <Text style={[s.catText, active && s.catTextActive]}>{cat.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={s.label}>Name *</Text>
                <TextInput
                  style={s.input}
                  placeholder="e.g. Bunspice, Garlic Hard Floats"
                  placeholderTextColor="#607d8b"
                  value={item.name}
                  onChangeText={(t) => updateItem(idx, 'name', t)}
                />

                <View style={s.twoCol}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>Brand</Text>
                    <TextInput
                      style={s.input}
                      placeholder="e.g. Supercast"
                      placeholderTextColor="#607d8b"
                      value={item.brand}
                      onChangeText={(t) => updateItem(idx, 'brand', t)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>Color</Text>
                    <TextInput
                      style={s.input}
                      placeholder="e.g. Yellow, Red"
                      placeholderTextColor="#607d8b"
                      value={item.color}
                      onChangeText={(t) => updateItem(idx, 'color', t)}
                    />
                  </View>
                </View>

                {item.category === 'floatie' && (
                  <>
                    <Text style={s.label}>Floatie Type</Text>
                    <TextInput
                      style={s.input}
                      placeholder="e.g. Hard, Soft, Oozer, Mielie"
                      placeholderTextColor="#607d8b"
                      value={item.floatieType || ''}
                      onChangeText={(t) => updateItem(idx, 'floatieType', t)}
                    />
                    <View style={s.catRow}>
                      {FLOATIE_TYPE_SUGGESTIONS.map((ft) => (
                        <TouchableOpacity
                          key={ft}
                          style={[s.catPill, item.floatieType === ft && s.catPillActive]}
                          onPress={() => updateItem(idx, 'floatieType', ft)}
                          activeOpacity={0.8}
                        >
                          <Text style={[s.catText, item.floatieType === ft && s.catTextActive]}>
                            {ft}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                )}

                <Text style={s.label}>Notes</Text>
                <TextInput
                  style={s.input}
                  placeholder="Flavour profile, size, or mix tip..."
                  placeholderTextColor="#607d8b"
                  value={item.notes}
                  onChangeText={(t) => updateItem(idx, 'notes', t)}
                />
              </View>
            ))}

            <TouchableOpacity
              style={s.addAnotherBtn}
              onPress={() => setItems((prev) => [...prev, makeBlankItem(defaultCategory)])}
              activeOpacity={0.8}
            >
              <Text style={s.addAnotherText}>+ Add Another Item from Photo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={s.addAnotherBtn}
              onPress={() => setShowBulk((v) => !v)}
              activeOpacity={0.8}
            >
              <Text style={s.addAnotherText}>
                {showBulk ? '▼ Hide Bulk Add' : '📋 Bulk Add Names (one per line)'}
              </Text>
            </TouchableOpacity>

            {showBulk && (
              <View style={s.itemCard}>
                <Text style={s.label}>Paste or type multiple names (one per line)</Text>
                <TextInput
                  style={[s.input, { minHeight: 88, textAlignVertical: 'top' }]}
                  multiline
                  placeholder={'Bunspice\nSweetcorn\nGarlic\nFX'}
                  placeholderTextColor="#607d8b"
                  value={bulkText}
                  onChangeText={setBulkText}
                />
                <TouchableOpacity
                  style={s.saveBtn}
                  onPress={() => {
                    const names = bulkText
                      .split(/\r?\n/)
                      .map((l) => l.trim())
                      .filter(Boolean);
                    if (names.length === 0) return;
                    const newItems = names.map((name) => ({
                      ...makeBlankItem(defaultCategory),
                      name,
                    }));
                    setItems((prev) => {
                      const nonEmpty = prev.filter((it) => it.name.trim());
                      return [...nonEmpty, ...newItems];
                    });
                    setBulkText('');
                    setShowBulk(false);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={s.saveText}>Add Lines to List</Text>
                </TouchableOpacity>
              </View>
            )}

            {error ? <Text style={s.errorText}>{error}</Text> : null}
          </ScrollView>

          <View style={s.footer}>
            <TouchableOpacity style={[s.footerBtn, s.cancelBtn]} onPress={onCancel} activeOpacity={0.8}>
              <Text style={s.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.footerBtn, s.saveBtn]}
              onPress={handleSave}
              disabled={scanning}
              activeOpacity={0.8}
            >
              <Text style={s.saveText}>Save to Tacklebox</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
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
  card: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '90dvh',
    backgroundColor: '#132f4c',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.35)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,188,212,0.15)',
  },
  title: { fontSize: 18, fontWeight: '700', color: '#e0e0e0' },
  closeBtn: { minWidth: 36, minHeight: 36, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#90a4ae', fontSize: 18 },

  body: { flex: 1 },
  bodyContent: { padding: 16 },
  previewRow: { flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 14 },
  thumbnail: {
    width: 76,
    height: 76,
    borderRadius: 8,
    backgroundColor: '#0d2137',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.25)',
  },
  statusText: { color: '#cfd8dc', fontSize: 13, lineHeight: 18, marginBottom: 6 },
  scanningRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  scanningText: { flex: 1, color: '#00acc1', fontSize: 13, fontWeight: '600', lineHeight: 18 },
  retakeBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#1e3a5f',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  retakeText: { color: '#00acc1', fontSize: 12, fontWeight: '600' },

  itemCard: {
    backgroundColor: '#0d2137',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.18)',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  itemTitle: { color: '#00acc1', fontSize: 13, fontWeight: '700' },
  removeText: { color: '#ef5350', fontSize: 12, fontWeight: '600' },

  label: { color: '#90a4ae', fontSize: 12, marginBottom: 4, marginTop: 4 },
  catRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  catPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#132f4c',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
    alignItems: 'center',
  },
  catPillActive: { backgroundColor: '#00acc1', borderColor: '#00acc1' },
  catText: { color: '#90a4ae', fontSize: 13, fontWeight: '600' },
  catTextActive: { color: '#fff' },

  input: {
    backgroundColor: '#132f4c',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
    borderRadius: 8,
    padding: 10,
    color: '#e0e0e0',
    fontSize: 16,
    marginBottom: 8,
  },
  twoCol: { flexDirection: 'row', gap: 8 },

  addAnotherBtn: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#1e3a5f',
    alignItems: 'center',
    marginBottom: 8,
  },
  addAnotherText: { color: '#00acc1', fontSize: 13, fontWeight: '600' },
  errorText: { color: '#ef5350', fontSize: 13, marginTop: 4 },

  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,188,212,0.15)',
  },
  footerBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  cancelBtn: { backgroundColor: '#455a64' },
  saveBtn: { backgroundColor: '#00acc1' },
  cancelText: { color: '#e0e0e0', fontWeight: '600', fontSize: 14 },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
