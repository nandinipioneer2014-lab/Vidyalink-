import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { api } from '@/src/api';
import { c, spacing, radius, font } from '@/src/theme';

const TABS = [
  { key: 'confirmed', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
] as const;

export default function TutorBookings() {
  const [tab, setTab] = useState<'confirmed' | 'completed' | 'cancelled'>('confirmed');
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const b = await api.tutorBookings();
      setBookings(b);
    } catch {} finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = bookings.filter(b => b.status === tab);

  const setStatus = async (id: string, status: string) => {
    try { await api.updateBookingStatus(id, status); await load(); } catch {}
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.h1}>Your bookings</Text>
        <View style={styles.segment}>
          {TABS.map(t => (
            <Pressable
              key={t.key}
              testID={`tutor-bookings-tab-${t.key}`}
              style={[styles.segItem, tab === t.key && styles.segActive]}
              onPress={() => setTab(t.key as any)}
            >
              <Text style={[styles.segText, tab === t.key && styles.segTextActive]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color={c.brand} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(b) => b.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={c.brand} />}
          renderItem={({ item }) => (
            <View style={styles.card} testID={`tutor-booking-${item.id}`}>
              <View style={styles.iconWrap}>
                <Ionicons name={item.mode === 'online' ? 'videocam' : 'location'} size={20} color={c.brand} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.name}>Booking · {item.mode}</Text>
                <Text style={styles.meta}>{new Date(item.date).toDateString()} · {item.slot}</Text>
                {item.note ? <Text style={styles.note} numberOfLines={2}>&ldquo;{item.note}&rdquo;</Text> : null}
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                  <View style={styles.badgeType}><Text style={styles.badgeTypeText}>{item.type}</Text></View>
                  {item.fee > 0 && <View style={styles.badgeFee}><Text style={styles.badgeFeeText}>₹{item.fee}</Text></View>}
                </View>
              </View>
              {tab === 'confirmed' && (
                <View style={{ gap: 6 }}>
                  <Pressable testID={`complete-${item.id}`} style={styles.actBtn} onPress={() => setStatus(item.id, 'completed')}>
                    <Ionicons name="checkmark" size={16} color={c.success} />
                  </Pressable>
                  <Pressable testID={`reject-${item.id}`} style={[styles.actBtn, { backgroundColor: '#FEE2E2' }]} onPress={() => setStatus(item.id, 'cancelled')}>
                    <Ionicons name="close" size={16} color={c.error} />
                  </Pressable>
                </View>
              )}
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="calendar-outline" size={40} color={c.muted} />
              <Text style={styles.emptyTitle}>No {tab} bookings</Text>
              <Text style={styles.emptySub}>New bookings from students will appear here.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.md, gap: spacing.md, backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border },
  h1: { fontFamily: font.display, fontSize: 26, color: c.onSurface },
  segment: { flexDirection: 'row', backgroundColor: c.surfaceSecondary, borderRadius: radius.pill, padding: 4 },
  segItem: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: radius.pill },
  segActive: { backgroundColor: c.surface, boxShadow: '0px 2px 6px rgba(0,0,0,0.06)', elevation: 2 },
  segText: { fontFamily: font.bodyMedium, color: c.muted, fontSize: 13 },
  segTextActive: { color: c.brand },

  card: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: c.surfaceSecondary, alignItems: 'flex-start' },
  iconWrap: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: c.brandSecondary, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.bodyBold, fontSize: 14, color: c.onSurface, textTransform: 'capitalize' },
  meta: { fontFamily: font.body, fontSize: 12, color: c.muted },
  note: { fontFamily: font.body, fontSize: 12, color: c.onSurface, fontStyle: 'italic', marginTop: 2 },
  badgeType: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: c.brandTertiary },
  badgeTypeText: { fontFamily: font.bodyBold, fontSize: 10, color: c.onBrandTertiary, textTransform: 'uppercase' },
  badgeFee: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: '#DCFCE7' },
  badgeFeeText: { fontFamily: font.bodyBold, fontSize: 10, color: '#065F46' },

  actBtn: { width: 32, height: 32, borderRadius: radius.pill, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center' },

  empty: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { fontFamily: font.display, fontSize: 18, color: c.onSurface },
  emptySub: { fontFamily: font.body, color: c.muted, textAlign: 'center' },
});
