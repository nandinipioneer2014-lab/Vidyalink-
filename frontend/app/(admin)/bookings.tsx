import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { api } from '@/src/api';
import { c, spacing, radius, font } from '@/src/theme';

const FILTERS = ['all', 'confirmed', 'completed', 'cancelled'] as const;

export default function AdminBookings() {
  const [filter, setFilter] = useState<typeof FILTERS[number]>('all');
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.adminBookings(filter === 'all' ? undefined : filter);
      setBookings(res);
    } catch {} finally { setLoading(false); }
  }, [filter]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.h1}>All bookings</Text>
        <Text style={styles.count}>{bookings.length} results</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {FILTERS.map(f => (
            <Pressable
              key={f}
              testID={`filter-${f}`}
              style={[styles.chip, filter === f && styles.chipActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[styles.chipText, filter === f && styles.chipTextActive]}>{f}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator color={c.brand} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(b) => b.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={c.brand} />}
          renderItem={({ item }) => (
            <View style={styles.card} testID={`admin-booking-${item.id}`}>
              <View style={styles.iconWrap}>
                <Ionicons name={item.mode === 'online' ? 'videocam' : 'location'} size={18} color={c.brand} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.name} numberOfLines={1}>{item.tutor_name}</Text>
                <Text style={styles.meta}>{new Date(item.date).toDateString()} · {item.slot}</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                  <StatusBadge status={item.status} />
                  <View style={styles.typeBadge}><Text style={styles.typeText}>{item.type}</Text></View>
                  {item.fee > 0 && <View style={styles.feeBadge}><Text style={styles.feeText}>₹{item.fee}</Text></View>}
                </View>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="calendar-outline" size={40} color={c.muted} />
              <Text style={styles.emptyTitle}>No {filter === 'all' ? '' : filter} bookings</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, { bg: string; fg: string }> = {
    confirmed: { bg: '#DCFCE7', fg: '#065F46' },
    completed: { bg: '#DBEAFE', fg: '#1E3A8A' },
    cancelled: { bg: '#FEE2E2', fg: '#991B1B' },
  };
  const cc = colors[status] || { bg: c.surfaceSecondary, fg: c.onSurface };
  return (
    <View style={[styles.statusBadge, { backgroundColor: cc.bg }]}>
      <Text style={[styles.statusText, { color: cc.fg }]}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.md, gap: spacing.sm, backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border },
  h1: { fontFamily: font.display, fontSize: 24, color: c.onSurface },
  count: { fontFamily: font.body, fontSize: 12, color: c.muted },
  chipsRow: { gap: 8, paddingRight: spacing.lg, paddingVertical: spacing.sm },
  chip: { flexShrink: 0, height: 36, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center' },
  chipActive: { backgroundColor: c.brand, borderColor: c.brand },
  chipText: { fontFamily: font.bodyMedium, fontSize: 13, color: c.onSurface, textTransform: 'capitalize' },
  chipTextActive: { color: c.onBrandPrimary },

  card: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: c.surfaceSecondary, alignItems: 'center' },
  iconWrap: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: c.brandSecondary, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.bodyBold, fontSize: 14, color: c.onSurface },
  meta: { fontFamily: font.body, fontSize: 12, color: c.muted },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  statusText: { fontFamily: font.bodyBold, fontSize: 10, textTransform: 'capitalize' },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: c.brandTertiary },
  typeText: { fontFamily: font.bodyBold, fontSize: 10, color: c.onBrandTertiary, textTransform: 'uppercase' },
  feeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: '#DCFCE7' },
  feeText: { fontFamily: font.bodyBold, fontSize: 10, color: '#065F46' },

  empty: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { fontFamily: font.display, fontSize: 18, color: c.onSurface, textTransform: 'capitalize' },
});
