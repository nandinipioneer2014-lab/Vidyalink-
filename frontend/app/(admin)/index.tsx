import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/src/api';
import { useAuth } from '@/src/auth/ctx';
import { c, spacing, radius, font } from '@/src/theme';

export default function AdminOverview() {
  const router = useRouter();
  const { signOut } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const s = await api.adminStats();
      setStats(s);
    } catch {} finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const doSignOut = async () => {
    await signOut();
    router.replace('/(auth)/onboarding');
  };

  if (loading || !stats) return <View style={styles.center}><ActivityIndicator color={c.brand} /></View>;

  const maxCount = Math.max(1, ...(stats.bookings_last_7_days || []).map((d: any) => d.count));

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.brand} />}
      >
        {/* Hero */}
        <View style={styles.hero}>
          <LinearGradient colors={['#002D54', c.brand]} style={StyleSheet.absoluteFillObject} />
          <SafeAreaView edges={['top']} style={styles.heroContent}>
            <View style={styles.heroTop}>
              <View>
                <Text style={styles.heroLabel}>Admin console</Text>
                <Text style={styles.heroName}>Vidyalink</Text>
              </View>
              <Pressable style={styles.signOutBtn} onPress={doSignOut} testID="admin-signout">
                <Ionicons name="log-out-outline" size={18} color="#FFF" />
              </Pressable>
            </View>
            <Text style={styles.heroTitle}>Platform{'\n'}overview</Text>
          </SafeAreaView>
        </View>

        {/* KPI grid */}
        <View style={styles.kpiGrid}>
          <Kpi icon="people" label="Users" value={String(stats.users_count)} testID="kpi-users" />
          <Kpi icon="school" label="Tutors" value={String(stats.tutors_count)} testID="kpi-tutors" />
          <Kpi icon="calendar" label="Bookings" value={String(stats.bookings_count)} testID="kpi-bookings" />
          <Kpi icon="hourglass" label="Pending review" value={String(stats.pending_verifications)} testID="kpi-pending"
            onPress={() => router.push('/(admin)/verification')} highlight />
        </View>

        {/* Revenue */}
        <View style={styles.revenueCard} testID="revenue-card">
          <View style={{ flex: 1 }}>
            <Text style={styles.revenueLabel}>Platform revenue ({stats.commission_percent}%)</Text>
            <Text style={styles.revenueValue}>₹{stats.platform_earnings.toLocaleString('en-IN')}</Text>
            <Text style={styles.revenueSub}>GMV ₹{stats.revenue_total.toLocaleString('en-IN')} across {stats.bookings_count} bookings</Text>
          </View>
          <View style={styles.revenueIcon}>
            <Ionicons name="trending-up" size={24} color={c.onBrandPrimary} />
          </View>
        </View>

        {/* Bookings last 7 days */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Bookings — last 7 days</Text>
          <View style={styles.chart}>
            {(stats.bookings_last_7_days || []).map((d: any) => (
              <View key={d.date} style={styles.chartCol}>
                <View style={styles.chartBarWrap}>
                  <View style={[styles.chartBar, { height: Math.max(6, (d.count / maxCount) * 100) }]} />
                </View>
                <Text style={styles.chartLabel}>{d.date.slice(5)}</Text>
                <Text style={styles.chartCount}>{d.count}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Top categories */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Top categories</Text>
          <View style={{ gap: spacing.sm }}>
            {(stats.top_categories || []).length === 0 ? (
              <Text style={styles.emptyText}>No tutor categories yet.</Text>
            ) : (
              stats.top_categories.map((t: any) => (
                <View key={t.category} style={styles.catRow} testID={`top-cat-${t.category}`}>
                  <View style={styles.catDot} />
                  <Text style={styles.catName}>{t.category}</Text>
                  <View style={styles.catBarWrap}>
                    <View style={[styles.catBar, { width: `${(t.count / (stats.top_categories[0].count || 1)) * 100}%` }]} />
                  </View>
                  <Text style={styles.catCount}>{t.count}</Text>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function Kpi({ icon, label, value, testID, onPress, highlight }: { icon: any; label: string; value: string; testID: string; onPress?: () => void; highlight?: boolean }) {
  return (
    <Pressable style={[styles.kpiCard, highlight && styles.kpiHighlight]} onPress={onPress} testID={testID} disabled={!onPress}>
      <View style={[styles.kpiIcon, highlight && { backgroundColor: c.brand }]}>
        <Ionicons name={icon} size={16} color={highlight ? c.onBrandPrimary : c.brand} />
      </View>
      <Text style={styles.kpiValue}>{value}</Text>
      <Text style={styles.kpiLabel}>{label}</Text>
      {highlight && onPress && <View style={styles.kpiArrow}><Ionicons name="chevron-forward" size={14} color={c.brand} /></View>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  hero: { height: 220 },
  heroContent: { flex: 1, padding: spacing.xl, gap: spacing.md, justifyContent: 'space-between' },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroLabel: { color: 'rgba(255,255,255,0.75)', fontFamily: font.body, fontSize: 12 },
  heroName: { color: '#FFF', fontFamily: font.display, fontSize: 20 },
  signOutBtn: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: '#FFF', fontFamily: font.display, fontSize: 30, lineHeight: 36 },

  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: spacing.lg, gap: spacing.md },
  kpiCard: { flexBasis: '47%', flexGrow: 1, backgroundColor: c.surfaceSecondary, padding: spacing.md, borderRadius: radius.lg, gap: 4, position: 'relative' },
  kpiHighlight: { borderWidth: 1.5, borderColor: c.brand, backgroundColor: c.brandTertiary },
  kpiIcon: { width: 30, height: 30, borderRadius: radius.md, backgroundColor: c.brandSecondary, alignItems: 'center', justifyContent: 'center' },
  kpiValue: { fontFamily: font.display, fontSize: 22, color: c.onSurface, marginTop: 4 },
  kpiLabel: { fontFamily: font.body, fontSize: 12, color: c.muted },
  kpiArrow: { position: 'absolute', top: spacing.md, right: spacing.md },

  revenueCard: { flexDirection: 'row', alignItems: 'center', padding: spacing.lg, marginHorizontal: spacing.lg, borderRadius: radius.lg, backgroundColor: c.brand, gap: spacing.md },
  revenueLabel: { fontFamily: font.body, fontSize: 12, color: 'rgba(255,255,255,0.75)' },
  revenueValue: { fontFamily: font.display, fontSize: 26, color: '#FFF', marginTop: 2 },
  revenueSub: { fontFamily: font.body, fontSize: 11, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  revenueIcon: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },

  section: { padding: spacing.lg },
  sectionTitle: { fontFamily: font.display, fontSize: 17, color: c.onSurface, marginBottom: spacing.md },
  emptyText: { fontFamily: font.body, color: c.muted },

  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 140, padding: spacing.md, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg },
  chartCol: { alignItems: 'center', gap: 4, flex: 1 },
  chartBarWrap: { width: '55%', height: 100, alignItems: 'center', justifyContent: 'flex-end' },
  chartBar: { width: '100%', backgroundColor: c.brand, borderRadius: 4 },
  chartLabel: { fontFamily: font.body, fontSize: 10, color: c.muted },
  chartCount: { fontFamily: font.bodyBold, fontSize: 11, color: c.onSurface },

  catRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  catDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.brand },
  catName: { fontFamily: font.bodyMedium, fontSize: 13, color: c.onSurface, width: 100, textTransform: 'capitalize' },
  catBarWrap: { flex: 1, height: 8, borderRadius: 4, backgroundColor: c.surfaceSecondary, overflow: 'hidden' },
  catBar: { height: '100%', backgroundColor: c.brand, borderRadius: 4 },
  catCount: { fontFamily: font.bodyBold, fontSize: 12, color: c.onSurface, width: 30, textAlign: 'right' },
});
