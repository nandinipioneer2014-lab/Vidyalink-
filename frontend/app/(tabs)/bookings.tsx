import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator, RefreshControl } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { api } from '@/src/api';
import { useAuth } from '@/src/auth/ctx';
import { c, spacing, radius, font } from '@/src/theme';

const TABS = ['upcoming', 'history'] as const;

export default function Bookings() {
  const router = useRouter();
  const { user } = useAuth();
  const [tab, setTab] = useState<'upcoming' | 'history'>('upcoming');
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) { setBookings([]); setLoading(false); return; }
    setLoading(true);
    try {
      const res = await api.bookings();
      setBookings(res);
    } catch {} finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = bookings.filter(b => {
    const isUpcoming = b.status === 'confirmed' && new Date(b.date).getTime() > Date.now() - 24 * 60 * 60 * 1000;
    return tab === 'upcoming' ? isUpcoming : !isUpcoming;
  });

  const cancel = async (id: string) => {
    try {
      await api.cancelBooking(id);
      await load();
    } catch {}
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.h1}>My bookings</Text>
        <View style={styles.segment}>
          {TABS.map(t => (
            <Pressable
              key={t}
              testID={`bookings-tab-${t}`}
              style={[styles.segItem, tab === t && styles.segActive]}
              onPress={() => setTab(t)}
            >
              <Text style={[styles.segText, tab === t && styles.segTextActive]}>{t === 'upcoming' ? 'Upcoming' : 'History'}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={c.brand} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(b) => b.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={c.brand} />}
          renderItem={({ item }) => (
            <View style={styles.card} testID={`booking-${item.id}`}>
              <Image source={{ uri: item.tutor_avatar }} style={styles.avatar} contentFit="cover" />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.name}>{item.tutor_name}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Ionicons name="calendar-outline" size={12} color={c.muted} />
                  <Text style={styles.meta}>{new Date(item.date).toDateString()} · {item.slot}</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                  <View style={[styles.badge, item.status === 'cancelled' ? styles.badgeErr : styles.badgeOk]}>
                    <Text style={[styles.badgeText, item.status === 'cancelled' ? styles.badgeTextErr : styles.badgeTextOk]}>
                      {item.status}
                    </Text>
                  </View>
                  <View style={styles.modeBadge}>
                    <Ionicons name={item.mode === 'online' ? 'videocam-outline' : 'location-outline'} size={11} color={c.onBrandSecondary} />
                    <Text style={styles.modeText}>{item.mode}</Text>
                  </View>
                </View>
              </View>
              {tab === 'upcoming' && item.status === 'confirmed' && (
                <Pressable testID={`cancel-${item.id}`} onPress={() => cancel(item.id)} style={styles.cancelBtn}>
                  <Ionicons name="close" size={16} color={c.error} />
                </Pressable>
              )}
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Image source={{ uri: 'https://images.unsplash.com/photo-1760009229725-7ef1990e585f?w=800' }} style={styles.emptyImg} contentFit="cover" />
              <Text style={styles.emptyTitle}>{tab === 'upcoming' ? 'No upcoming bookings' : 'No past bookings yet'}</Text>
              <Text style={styles.emptySub}>Find a tutor and book your first free demo class.</Text>
              <Pressable testID="empty-find-tutor" style={styles.cta} onPress={() => router.push('/(tabs)/search')}>
                <Text style={styles.ctaText}>Find a tutor</Text>
              </Pressable>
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
  segActive: { backgroundColor: c.surface, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  segText: { fontFamily: font.bodyMedium, color: c.muted, fontSize: 13 },
  segTextActive: { color: c.brand },

  card: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: c.surfaceSecondary, alignItems: 'center' },
  avatar: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: c.surface },
  name: { fontFamily: font.bodyBold, fontSize: 15, color: c.onSurface },
  meta: { fontFamily: font.body, fontSize: 12, color: c.muted },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  badgeOk: { backgroundColor: '#DCFCE7' },
  badgeErr: { backgroundColor: '#FEE2E2' },
  badgeText: { fontFamily: font.bodyBold, fontSize: 10, textTransform: 'capitalize' },
  badgeTextOk: { color: '#065F46' },
  badgeTextErr: { color: '#991B1B' },
  modeBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: c.brandSecondary },
  modeText: { fontFamily: font.bodyMedium, fontSize: 10, color: c.onBrandSecondary, textTransform: 'capitalize' },
  cancelBtn: { width: 32, height: 32, borderRadius: radius.pill, backgroundColor: '#FEE2E2', alignItems: 'center', justifyContent: 'center' },

  empty: { alignItems: 'center', padding: spacing.xl, gap: spacing.sm, marginTop: spacing.xl },
  emptyImg: { width: 140, height: 140, borderRadius: radius.lg, marginBottom: spacing.md },
  emptyTitle: { fontFamily: font.display, fontSize: 18, color: c.onSurface },
  emptySub: { fontFamily: font.body, fontSize: 13, color: c.muted, textAlign: 'center' },
  cta: { marginTop: spacing.md, backgroundColor: c.brand, paddingHorizontal: spacing.xl, paddingVertical: 12, borderRadius: radius.pill },
  ctaText: { color: c.onBrandPrimary, fontFamily: font.bodyBold },
});
