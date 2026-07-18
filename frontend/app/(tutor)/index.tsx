import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Pressable, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/src/auth/ctx';
import { api } from '@/src/api';
import { c, spacing, radius, font } from '@/src/theme';

export default function TutorDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const [tutor, setTutor] = useState<any>(null);
  const [stats, setStats] = useState<any>({ total_bookings: 0, completed_bookings: 0, upcoming_bookings: 0, earnings_total: 0, rating: 0, reviews_count: 0 });
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, s, b] = await Promise.all([api.tutorMe(), api.tutorEarnings(), api.tutorBookings()]);
      setTutor(t); setStats(s); setBookings(b);
    } catch {} finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const upcoming = bookings.filter(b => b.status === 'confirmed').slice(0, 3);

  if (loading && !tutor) return <View style={styles.center}><ActivityIndicator color={c.brand} /></View>;

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.brand} />}
      >
        {/* Hero card */}
        <View style={styles.hero}>
          <Image source={{ uri: tutor?.cover_url || 'https://images.unsplash.com/photo-1557683316-973673baf926?w=1200' }} style={StyleSheet.absoluteFillObject} contentFit="cover" />
          <LinearGradient colors={['rgba(0,45,84,0.35)', 'rgba(0,45,84,0.9)']} style={StyleSheet.absoluteFillObject} />
          <SafeAreaView edges={['top']} style={styles.heroContent}>
            <View style={styles.heroTop}>
              <View>
                <Text style={styles.heroLabel}>Hello,</Text>
                <Text style={styles.heroName}>{user?.name?.split(' ')[0] || 'Tutor'} 👋</Text>
              </View>
              {tutor?.verified ? (
                <View style={styles.verifiedChip}>
                  <Ionicons name="checkmark-circle" size={12} color={c.onBrandSecondary} />
                  <Text style={styles.verifiedText}>Verified</Text>
                </View>
              ) : (
                <View style={styles.pendingChip}>
                  <Ionicons name="time-outline" size={12} color={c.warning} />
                  <Text style={styles.pendingText}>Pending review</Text>
                </View>
              )}
            </View>

            <Text style={styles.heroTitle}>Your tutor{'\n'}dashboard</Text>

            <Pressable
              testID="dashboard-view-public"
              style={styles.viewPublicBtn}
              onPress={() => tutor?.id && router.push(`/tutor/${tutor.id}`)}
            >
              <Ionicons name="eye-outline" size={14} color={c.onBrandPrimary} />
              <Text style={styles.viewPublicText}>View public profile</Text>
            </Pressable>
          </SafeAreaView>
        </View>

        {/* Stats grid */}
        <View style={styles.statsGrid}>
          <StatCard icon="calendar" label="Total bookings" value={String(stats.total_bookings)} testID="stat-total" />
          <StatCard icon="checkmark-circle" label="Completed" value={String(stats.completed_bookings)} testID="stat-completed" />
          <StatCard icon="cash-outline" label="Earnings" value={`₹${stats.earnings_total}`} testID="stat-earnings" />
          <StatCard icon="star" label="Rating" value={stats.rating ? `${stats.rating}` : '—'} sub={`${stats.reviews_count} reviews`} testID="stat-rating" />
        </View>

        {/* Upcoming */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Upcoming bookings</Text>
            <Pressable onPress={() => router.push('/(tutor)/bookings')} testID="dashboard-see-all-bookings">
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>
          {upcoming.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="calendar-outline" size={26} color={c.muted} />
              <Text style={styles.emptyText}>No upcoming bookings yet.</Text>
            </View>
          ) : (
            <View style={{ gap: spacing.md }}>
              {upcoming.map(b => (
                <View key={b.id} style={styles.bookingCard} testID={`upcoming-${b.id}`}>
                  <View style={styles.bookingIcon}>
                    <Ionicons name={b.mode === 'online' ? 'videocam-outline' : 'location-outline'} size={20} color={c.brand} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.bookingWho}>Student booking · {b.mode}</Text>
                    <Text style={styles.bookingDate}>{new Date(b.date).toDateString()} · {b.slot}</Text>
                    {b.note ? <Text style={styles.bookingNote} numberOfLines={1}>&ldquo;{b.note}&rdquo;</Text> : null}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick actions</Text>
          <View style={{ gap: spacing.md, marginTop: spacing.sm }}>
            <ActionRow icon="create-outline" label="Edit tutor profile" onPress={() => router.push('/(tutor)/profile')} testID="quick-edit-profile" />
            <ActionRow icon="pricetag-outline" label="Update fees & availability" onPress={() => router.push('/(tutor)/profile')} testID="quick-update-fees" />
            <ActionRow icon="wallet-outline" label="Wallet & withdrawals" testID="quick-wallet" locked />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function StatCard({ icon, label, value, sub, testID }: { icon: any; label: string; value: string; sub?: string; testID: string }) {
  return (
    <View style={styles.statCard} testID={testID}>
      <View style={styles.statIcon}><Ionicons name={icon} size={16} color={c.brand} /></View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      {sub && <Text style={styles.statSub}>{sub}</Text>}
    </View>
  );
}

function ActionRow({ icon, label, onPress, testID, locked }: { icon: any; label: string; onPress?: () => void; testID: string; locked?: boolean }) {
  return (
    <Pressable style={styles.actionRow} onPress={onPress} testID={testID} disabled={locked}>
      <View style={styles.actionIcon}><Ionicons name={icon} size={18} color={c.brand} /></View>
      <Text style={styles.actionLabel}>{label}</Text>
      {locked ? <Ionicons name="lock-closed-outline" size={16} color={c.muted} /> : <Ionicons name="chevron-forward" size={18} color={c.muted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  hero: { height: 240 },
  heroContent: { flex: 1, padding: spacing.xl, gap: spacing.md, justifyContent: 'space-between' },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLabel: { color: 'rgba(255,255,255,0.85)', fontFamily: font.body, fontSize: 13 },
  heroName: { color: '#FFF', fontFamily: font.display, fontSize: 20 },
  verifiedChip: { flexDirection: 'row', gap: 4, alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: c.brandSecondary },
  verifiedText: { fontFamily: font.bodyMedium, fontSize: 12, color: c.onBrandSecondary },
  pendingChip: { flexDirection: 'row', gap: 4, alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: '#FEF3C7' },
  pendingText: { fontFamily: font.bodyMedium, fontSize: 12, color: '#B45309' },
  heroTitle: { color: '#FFF', fontFamily: font.display, fontSize: 28, lineHeight: 34 },
  viewPublicBtn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill },
  viewPublicText: { color: '#FFF', fontFamily: font.bodyMedium, fontSize: 12 },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: spacing.lg, gap: spacing.md },
  statCard: { flexBasis: '47%', flexGrow: 1, backgroundColor: c.surfaceSecondary, padding: spacing.md, borderRadius: radius.lg, gap: 4 },
  statIcon: { width: 30, height: 30, borderRadius: radius.md, backgroundColor: c.brandSecondary, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontFamily: font.display, fontSize: 22, color: c.onSurface, marginTop: 4 },
  statLabel: { fontFamily: font.body, fontSize: 12, color: c.muted },
  statSub: { fontFamily: font.body, fontSize: 11, color: c.muted },

  section: { paddingHorizontal: spacing.lg, marginTop: spacing.lg },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  sectionTitle: { fontFamily: font.display, fontSize: 17, color: c.onSurface },
  seeAll: { color: c.brand, fontFamily: font.bodyMedium, fontSize: 13 },

  empty: { padding: spacing.xl, alignItems: 'center', backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, gap: spacing.sm },
  emptyText: { fontFamily: font.body, color: c.muted },

  bookingCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg },
  bookingIcon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: c.brandSecondary, alignItems: 'center', justifyContent: 'center' },
  bookingWho: { fontFamily: font.bodyBold, fontSize: 14, color: c.onSurface, textTransform: 'capitalize' },
  bookingDate: { fontFamily: font.body, fontSize: 12, color: c.muted },
  bookingNote: { fontFamily: font.body, fontSize: 12, color: c.onSurface, fontStyle: 'italic' },

  actionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg },
  actionIcon: { width: 34, height: 34, borderRadius: radius.md, backgroundColor: c.brandSecondary, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { flex: 1, fontFamily: font.bodyMedium, fontSize: 14, color: c.onSurface },
});
