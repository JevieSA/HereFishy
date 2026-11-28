import { useState, useMemo } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useAppStore } from '../../store/useAppStore';

export default function LogbookScreen() {
  const logs = useAppStore((s) => s.logs);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const catches = useMemo(() => {
    let result = logs.filter((l) => l.type === 'catch').slice().reverse();
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (l) =>
          (l.species || '').toLowerCase().includes(q) ||
          (l.rodName || '').toLowerCase().includes(q) ||
          (l.baitType || '').toLowerCase().includes(q) ||
          (l.presentationStyle || '').toLowerCase().includes(q)
      );
    }
    if (filter !== 'all') {
      result = result.filter((l) => {
        if (filter === 'hasWeight') return l.weight && l.weight > 0;
        if (filter === 'noWeight') return !l.weight;
        if (filter === 'hasSpecies') return !!l.species;
        if (filter === 'noSpecies') return !l.species;
        return true;
      });
    }
    return result;
  }, [logs, search, filter]);

  const totalCatches = logs.filter((l) => l.type === 'catch').length;
  const totalWeight = useMemo(() => {
    return logs
      .filter((l) => l.type === 'catch' && l.weight)
      .reduce((sum, l) => sum + (parseFloat(l.weight) || 0), 0);
  }, [logs]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.pageTitle}>Logbook</Text>
        <View style={styles.profileIcon}><Text style={styles.profileIconText}>📖</Text></View>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{totalCatches}</Text>
          <Text style={styles.statLabel}>Total Catches</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{totalWeight.toFixed(1)}</Text>
          <Text style={styles.statLabel}>Total Weight (kg)</Text>
        </View>
      </View>

      <TextInput
        style={styles.searchInput}
        placeholder="Search by species, rod, bait..."
        placeholderTextColor="#607d8b"
        value={search}
        onChangeText={setSearch}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {[
          { key: 'all', label: 'All' },
          { key: 'hasSpecies', label: 'Has Species' },
          { key: 'hasWeight', label: 'Has Weight' },
          { key: 'noSpecies', label: 'No Species' },
          { key: 'noWeight', label: 'No Weight' },
        ].map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterChip, filter === f.key && styles.filterChipActive]}
            onPress={() => setFilter(filter === f.key ? 'all' : f.key)}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterChipText, filter === f.key && styles.filterChipTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Text style={styles.sectionTitle}>CATCH LOGS</Text>

      {catches.length === 0 && (
        <Text style={styles.emptyText}>
          {logs.filter((l) => l.type === 'catch').length === 0
            ? 'No catches logged yet. Go to Dashboard and mark a rod as caught!'
            : 'No catches match your filters.'}
        </Text>
      )}

      {catches.map((log) => (
        <View key={log.id} style={styles.catchCard}>
          <View style={styles.catchHeader}>
            <Text style={styles.catchSpecies}>{log.species || 'Unknown Species'}</Text>
            {log.weight ? (
              <View style={styles.weightBadge}>
                <Text style={styles.weightText}>{log.weight} kg</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.catchDetails}>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Rod</Text>
              <Text style={styles.detailValue}>{log.rodName}</Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Bait</Text>
              <Text style={styles.detailValue}>{log.baitType || '-'}</Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Presentation</Text>
              <Text style={styles.detailValue}>{log.presentationStyle || '-'}</Text>
            </View>
          </View>
          <Text style={styles.catchDate}>{new Date(log.timestamp).toLocaleString()}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, maxWidth: 800 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  pageTitle: { fontSize: 28, fontWeight: 'bold', color: '#e0e0e0' },
  profileIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#1e3a5f', alignItems: 'center', justifyContent: 'center' },
  profileIconText: { fontSize: 18 },
  statsRow: { flexDirection: 'row', marginBottom: 20, gap: 12 },
  statCard: { flex: 1, backgroundColor: '#132f4c', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)', padding: 16, alignItems: 'center' },
  statValue: { fontSize: 28, fontWeight: 'bold', color: '#00acc1' },
  statLabel: { fontSize: 12, color: '#90a4ae', marginTop: 4, textTransform: 'uppercase', letterSpacing: 1 },
  searchInput: { backgroundColor: '#132f4c', borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)', borderRadius: 8, padding: 12, color: '#e0e0e0', fontSize: 14, marginBottom: 12 },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 20, paddingRight: 8 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#132f4c', borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)' },
  filterChipActive: { backgroundColor: '#00acc1', borderColor: '#00acc1' },
  filterChipText: { color: '#90a4ae', fontSize: 12, fontWeight: '600' },
  filterChipTextActive: { color: '#fff' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#00acc1', letterSpacing: 1, marginBottom: 14 },
  emptyText: { color: '#607d8b', fontStyle: 'italic', marginBottom: 12 },
  catchCard: { backgroundColor: '#132f4c', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)', padding: 16, marginBottom: 12 },
  catchHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  catchSpecies: { fontSize: 18, fontWeight: 'bold', color: '#e0e0e0' },
  weightBadge: { backgroundColor: '#e65100', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  weightText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  catchDetails: { flexDirection: 'row', gap: 16, marginBottom: 10 },
  detailItem: { flex: 1 },
  detailLabel: { fontSize: 11, color: '#607d8b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  detailValue: { fontSize: 14, color: '#e0e0e0', fontWeight: '600' },
  catchDate: { fontSize: 12, color: '#607d8b', textAlign: 'right' },
});
