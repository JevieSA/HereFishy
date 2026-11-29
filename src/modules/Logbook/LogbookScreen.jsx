import { useState, useMemo } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useAppStore } from '../../store/useAppStore';

function getLogDipNames(log) {
  const fb = log.feedBait;
  if (!fb) return [];
  if (Array.isArray(fb.dips) && fb.dips.length > 0) {
    return fb.dips.map((d) => d.name).filter((n) => n && n !== 'Unknown');
  }
  return fb.dipName && fb.dipName !== 'Unknown' ? [fb.dipName] : [];
}

function getLogFloatieNames(log) {
  return (log.hooks || [])
    .flatMap((h) => h.floaties || [])
    .map((f) => f.typeName)
    .filter((name) => name && name !== 'Unknown');
}

function formatLogBait(log) {
  const parts = [];
  if (log.feedBait?.baitName && log.feedBait.baitName !== 'Unknown') {
    parts.push(log.feedBait.baitName);
  }
  const dips = getLogDipNames(log);
  if (dips.length > 0) {
    parts.push(dips.join(' + '));
  }
  const floaties = getLogFloatieNames(log);
  if (floaties.length > 0) {
    parts.push(floaties.join(' + '));
  }
  if (parts.length > 0) return parts.join(' • ');
  return log.baitType || '-';
}

function formatLogGear(log) {
  const parts = [];
  if (log.setupName) parts.push(log.setupName);
  if (log.rodName && log.rodName !== log.setupName && log.rodName !== log.castLabel) {
    parts.push(log.rodName);
  }
  if (parts.length > 0) return parts.join(' — ');
  return log.rodId ? log.rodName || '-' : '-';
}

function formatLogPresentation(log) {
  if (Array.isArray(log.presentations) && log.presentations.length > 0) {
    return log.presentations.join(', ');
  }
  return log.presentationStyle || '-';
}

function formatDuration(start, end) {
  if (!start || !end) return null;
  const d = new Date(end).getTime() - new Date(start).getTime();
  if (isNaN(d) || d < 0) return null;
  const h = Math.floor(d / 3600000);
  const m = Math.floor((d % 3600000) / 60000);
  const s = Math.floor((d % 60000) / 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function LogbookScreen() {
  const logs = useAppStore((s) => s.logs);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const filteredLogs = useMemo(() => {
    let result = logs.slice().reverse();
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((l) => {
        const baitText = formatLogBait(l).toLowerCase();
        const presentationText = formatLogPresentation(l).toLowerCase();
        const gearText = formatLogGear(l).toLowerCase();
        return (
          (l.species || '').toLowerCase().includes(q) ||
          (l.castLabel || '').toLowerCase().includes(q) ||
          (l.rodName || '').toLowerCase().includes(q) ||
          gearText.includes(q) ||
          baitText.includes(q) ||
          presentationText.includes(q)
        );
      });
    }
    if (filter !== 'all') {
      result = result.filter((l) => {
        if (filter === 'catch') return l.type === 'catch';
        if (filter === 'no-action') return l.type !== 'catch';
        if (filter === 'hasWeight') return l.type === 'catch' && l.weight && l.weight > 0;
        if (filter === 'hasSpecies') return l.type === 'catch' && Boolean(l.species);
        return true;
      });
    }
    return result;
  }, [logs, search, filter]);

  const totalCasts = logs.length;
  const totalCatches = logs.filter((l) => l.type === 'catch').length;
  const totalWeight = useMemo(() => {
    return logs
      .filter((l) => l.type === 'catch' && l.weight)
      .reduce((sum, l) => sum + (parseFloat(l.weight) || 0), 0);
  }, [logs]);

  // Aggregate hit-rate per Dip, Feed Bait, and Floatie so anglers see what works vs what blanks
  const rigPerformance = useMemo(() => {
    const map = new Map();
    const record = (kind, name, isCatch) => {
      const key = `${kind}:${name}`;
      const cur = map.get(key) || { kind, name, catches: 0, casts: 0 };
      cur.casts += 1;
      if (isCatch) cur.catches += 1;
      map.set(key, cur);
    };

    logs.forEach((l) => {
      const isCatch = l.type === 'catch';
      const dips = getLogDipNames(l);
      dips.forEach((d) => record('Dip', d, isCatch));
      if (l.feedBait?.baitName && l.feedBait.baitName !== 'Unknown') {
        record('Bait', l.feedBait.baitName, isCatch);
      }
      const uniqueFloaties = Array.from(new Set(getLogFloatieNames(l)));
      uniqueFloaties.forEach((f) => record('Floatie', f, isCatch));
    });

    return Array.from(map.values()).sort((a, b) => {
      const rateA = a.casts ? a.catches / a.casts : 0;
      const rateB = b.casts ? b.catches / b.casts : 0;
      if (rateB !== rateA) return rateB - rateA;
      if (b.catches !== a.catches) return b.catches - a.catches;
      return b.casts - a.casts;
    });
  }, [logs]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.pageTitle}>Logbook</Text>
        <View style={styles.profileIcon}>
          <Text style={styles.profileIconText}>📖</Text>
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{totalCasts}</Text>
          <Text style={styles.statLabel}>Total Casts</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{totalCatches}</Text>
          <Text style={styles.statLabel}>Catches</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{totalWeight.toFixed(1)}</Text>
          <Text style={styles.statLabel}>Weight (kg)</Text>
        </View>
      </View>

      {rigPerformance.length > 0 && (
        <View style={styles.perfSection}>
          <Text style={styles.sectionTitle}>WHAT&apos;S WORKING (DIPS, BAITS &amp; FLOATIES)</Text>
          <View style={styles.perfGrid}>
            {rigPerformance.map((item) => {
              const rate = Math.round((item.catches / item.casts) * 100);
              const isWorking = item.catches > 0;
              return (
                <View
                  key={`${item.kind}:${item.name}`}
                  style={[styles.perfCard, isWorking ? styles.perfWorking : styles.perfBlank]}
                >
                  <View style={styles.perfHeader}>
                    <Text style={styles.perfKind}>{item.kind}</Text>
                    <Text style={[styles.perfRate, isWorking ? styles.perfRateGood : styles.perfRateZero]}>
                      {rate}%
                    </Text>
                  </View>
                  <Text style={styles.perfName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.perfCounts}>
                    {item.catches} catch{item.catches === 1 ? '' : 'es'} / {item.casts} cast
                    {item.casts === 1 ? '' : 's'}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      <TextInput
        style={styles.searchInput}
        placeholder="Search by species, cast, rod, dip, bait, style..."
        placeholderTextColor="#607d8b"
        value={search}
        onChangeText={setSearch}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {[
          { key: 'all', label: 'All Casts' },
          { key: 'catch', label: 'Catches' },
          { key: 'no-action', label: 'No Action' },
          { key: 'hasSpecies', label: 'Has Species' },
          { key: 'hasWeight', label: 'Has Weight' },
        ].map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterChip, filter === f.key && styles.filterChipActive]}
            onPress={() => setFilter(filter === f.key ? 'all' : f.key)}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterChipText, filter === f.key && styles.filterChipTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Text style={styles.sectionTitle}>CAST &amp; CATCH HISTORY</Text>

      {filteredLogs.length === 0 && (
        <Text style={styles.emptyText}>
          {logs.length === 0
            ? 'No casts logged yet. Go to Dashboard and start casting!'
            : 'No casts match your filters.'}
        </Text>
      )}

      {filteredLogs.map((log) => {
        const waterTime = formatDuration(log.castTime, log.timestamp);
        const isCatch = log.type === 'catch';
        return (
          <View key={log.id} style={styles.catchCard}>
            <View style={styles.catchHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.catchSpecies}>
                  {isCatch ? log.species || 'Caught Fish' : log.castLabel || log.rodName || 'Cast'}
                </Text>
                {isCatch && (log.castLabel || log.rodName) && (
                  <Text style={styles.catchSubLabel}>{log.castLabel || log.rodName}</Text>
                )}
              </View>
              <View style={styles.badgesRight}>
                {isCatch && log.weight ? (
                  <View style={styles.weightBadge}>
                    <Text style={styles.weightText}>{log.weight} kg</Text>
                  </View>
                ) : null}
                {isCatch && log.length ? (
                  <View style={styles.lengthBadge}>
                    <Text style={styles.weightText}>{log.length} cm</Text>
                  </View>
                ) : null}
                <View style={[styles.outcomeBadge, isCatch ? styles.outcomeCatch : styles.outcomeNoAction]}>
                  <Text style={styles.outcomeBadgeText}>{isCatch ? 'Catch' : 'No Action'}</Text>
                </View>
              </View>
            </View>
            <View style={styles.catchDetails}>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Rod / Setup</Text>
                <Text style={styles.detailValue}>{formatLogGear(log)}</Text>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Bait, Dips &amp; Hooks</Text>
                <Text style={styles.detailValue}>{formatLogBait(log)}</Text>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Presentation</Text>
                <Text style={styles.detailValue}>{formatLogPresentation(log)}</Text>
              </View>
            </View>
            <Text style={styles.catchDate}>
              {waterTime ? `In water: ${waterTime}  •  ` : ''}
              {new Date(log.timestamp).toLocaleString()}
            </Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, maxWidth: 800 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  pageTitle: { fontSize: 28, fontWeight: 'bold', color: '#e0e0e0' },
  profileIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#1e3a5f', alignItems: 'center', justifyContent: 'center' },
  profileIconText: { fontSize: 18 },

  statsRow: { flexDirection: 'row', marginBottom: 20, gap: 12 },
  statCard: { flex: 1, backgroundColor: '#132f4c', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)', padding: 14, alignItems: 'center' },
  statValue: { fontSize: 26, fontWeight: 'bold', color: '#00acc1' },
  statLabel: { fontSize: 11, color: '#90a4ae', marginTop: 4, textTransform: 'uppercase', letterSpacing: 1 },

  perfSection: { marginBottom: 20 },
  perfGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  perfCard: {
    minWidth: 150,
    flexGrow: 1,
    backgroundColor: '#132f4c',
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
  },
  perfWorking: { borderColor: 'rgba(67,160,71,0.5)' },
  perfBlank: { borderColor: 'rgba(144,164,174,0.2)' },
  perfHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  perfKind: { fontSize: 10, color: '#607d8b', textTransform: 'uppercase', letterSpacing: 1, fontWeight: '700' },
  perfRate: { fontSize: 13, fontWeight: '700' },
  perfRateGood: { color: '#66bb6a' },
  perfRateZero: { color: '#90a4ae' },
  perfName: { fontSize: 14, fontWeight: '700', color: '#e0e0e0', marginBottom: 2 },
  perfCounts: { fontSize: 12, color: '#90a4ae' },

  searchInput: { backgroundColor: '#132f4c', borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)', borderRadius: 8, padding: 12, color: '#e0e0e0', fontSize: 14, marginBottom: 12 },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 20, paddingRight: 8 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#132f4c', borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)' },
  filterChipActive: { backgroundColor: '#00acc1', borderColor: '#00acc1' },
  filterChipText: { color: '#90a4ae', fontSize: 12, fontWeight: '600' },
  filterChipTextActive: { color: '#fff' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#00acc1', letterSpacing: 1, marginBottom: 12 },
  emptyText: { color: '#607d8b', fontStyle: 'italic', marginBottom: 12 },

  catchCard: { backgroundColor: '#132f4c', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)', padding: 16, marginBottom: 12 },
  catchHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  catchSpecies: { fontSize: 18, fontWeight: 'bold', color: '#e0e0e0' },
  catchSubLabel: { fontSize: 12, color: '#90a4ae', marginTop: 2 },
  badgesRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  weightBadge: { backgroundColor: '#e65100', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  lengthBadge: { backgroundColor: '#1e3a5f', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  weightText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  outcomeBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  outcomeCatch: { backgroundColor: '#2e7d32' },
  outcomeNoAction: { backgroundColor: '#455a64' },
  outcomeBadgeText: { color: '#fff', fontWeight: '700', fontSize: 11 },

  catchDetails: { flexDirection: 'row', gap: 16, marginBottom: 10 },
  detailItem: { flex: 1 },
  detailLabel: { fontSize: 11, color: '#607d8b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  detailValue: { fontSize: 14, color: '#e0e0e0', fontWeight: '600' },
  catchDate: { fontSize: 12, color: '#607d8b', textAlign: 'right' },
});
