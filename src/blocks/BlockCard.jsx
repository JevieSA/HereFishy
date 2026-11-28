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
    backgroundColor: '#132f4c',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.25)',
    marginBottom: 14,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: 'rgba(13,33,55,0.65)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,188,212,0.15)',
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
    color: '#00acc1',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  badge: {
    backgroundColor: '#1e3a5f',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: { color: '#90a4ae', fontSize: 10, fontWeight: '600' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chevron: { color: '#90a4ae', fontSize: 11 },
  body: { padding: 14 },
});
