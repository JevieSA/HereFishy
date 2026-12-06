import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default function BlockCard({
  title,
  icon,
  badge,
  headerRight,
  defaultCollapsed = false,
  children,
}) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  return (
    <View style={s.card}>
      <TouchableOpacity
        style={s.header}
        onPress={() => setCollapsed((c) => !c)}
        activeOpacity={0.85}
      >
        <View style={s.headerLeft}>
          {icon ? <Text style={s.icon}>{icon}</Text> : null}
          <Text style={s.title} numberOfLines={1}>
            {title}
          </Text>
          {badge ? (
            <View style={s.badge}>
              <Text style={s.badgeText}>{badge}</Text>
            </View>
          ) : null}
        </View>
        <View style={s.headerRight}>
          {headerRight}
          <Text style={s.chevron}>{collapsed ? '▶' : '▼'}</Text>
        </View>
      </TouchableOpacity>
      {!collapsed && <View style={s.body}>{children}</View>}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: '#e6cea8',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(212,122,66,0.45)',
    marginBottom: 14,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#d9bc8c',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(44,30,22,0.15)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    gap: 8,
  },
  icon: { fontSize: 16 },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2c1e16',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  badge: {
    backgroundColor: '#2c1e16',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: { color: '#f2e6cf', fontSize: 10, fontWeight: '600' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chevron: { color: '#2c1e16', fontSize: 11 },
  body: { padding: 14 },
});
