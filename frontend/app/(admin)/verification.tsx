import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator, RefreshControl } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { api } from '@/src/api';
import { c, spacing, radius, font } from '@/src/theme';

const TABS = [
  { key: 'pending', label: 'Pending' },
  { key: 'verified', label: 'Verified' },
] as const;

export default function AdminVerification() {
  const [tab, setTab] = useState<'pending' | 'verified'>('pending');
  const [tutors, setTutors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.adminTutors(tab === 'pending');
      setTutors(res);
    } catch {} finally { setLoading(false); }
  }, [tab]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const patch = async (id: string, body: any) => {
    try {
      await api.adminPatchTutor(id, body);
      await load();
    } catch {}
  };

  const remove = async (id: string) => {
    try {
      await api.adminDeleteTutor(id);
      await load();
    } catch {}
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.h1}>Verification queue</Text>
        <View style={styles.segment}>
          {TABS.map(t => (
            <Pressable
              key={t.key}
              testID={`verify-tab-${t.key}`}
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
          data={tutors}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={c.brand} />}
          renderItem={({ item }) => (
            <View style={styles.card} testID={`verify-card-${item.id}`}>
              <View style={styles.rowTop}>
                <Image source={{ uri: item.avatar_url || 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200' }} style={styles.avatar} contentFit="cover" />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
                    {item.verified && <Ionicons name="checkmark-circle" size={14} color={c.brand} />}
                    {item.featured && <Ionicons name="star" size={12} color="#F59E0B" />}
                  </View>
                  <Text style={styles.subj} numberOfLines={1}>{(item.subjects || []).slice(0, 3).join(' · ')}</Text>
                  <Text style={styles.meta}>{item.city} · ₹{item.fee_per_hour}/hr · {item.experience_years}y</Text>
                </View>
              </View>
              <Text style={styles.bio} numberOfLines={3}>{item.bio}</Text>
              <View style={styles.actions}>
                {!item.verified ? (
                  <Pressable testID={`approve-${item.id}`} style={[styles.actBtn, styles.approve]}
                    onPress={() => patch(item.id, { verified: true })}>
                    <Ionicons name="checkmark" size={14} color="#FFF" />
                    <Text style={styles.approveText}>Approve</Text>
                  </Pressable>
                ) : (
                  <Pressable testID={`unapprove-${item.id}`} style={[styles.actBtn, styles.neutral]}
                    onPress={() => patch(item.id, { verified: false })}>
                    <Ionicons name="close" size={14} color={c.onSurface} />
                    <Text style={styles.neutralText}>Unverify</Text>
                  </Pressable>
                )}
                <Pressable testID={`feature-${item.id}`} style={[styles.actBtn, item.featured ? styles.featured : styles.neutral]}
                  onPress={() => patch(item.id, { featured: !item.featured })}>
                  <Ionicons name="star" size={14} color={item.featured ? '#FFF' : c.onSurface} />
                  <Text style={item.featured ? styles.featuredText : styles.neutralText}>{item.featured ? 'Featured' : 'Feature'}</Text>
                </Pressable>
                <Pressable testID={`delete-${item.id}`} style={[styles.actBtn, styles.reject]}
                  onPress={() => remove(item.id)}>
                  <Ionicons name="trash-outline" size={14} color={c.error} />
                </Pressable>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="shield-checkmark-outline" size={40} color={c.muted} />
              <Text style={styles.emptyTitle}>No {tab} tutors</Text>
              <Text style={styles.emptySub}>
                {tab === 'pending' ? 'All caught up — no tutor listings waiting for review.' : 'No verified tutors yet.'}
              </Text>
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
  h1: { fontFamily: font.display, fontSize: 24, color: c.onSurface },
  segment: { flexDirection: 'row', backgroundColor: c.surfaceSecondary, borderRadius: radius.pill, padding: 4 },
  segItem: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: radius.pill },
  segActive: { backgroundColor: c.surface, boxShadow: '0px 2px 6px rgba(0,0,0,0.06)', elevation: 2 },
  segText: { fontFamily: font.bodyMedium, color: c.muted, fontSize: 13 },
  segTextActive: { color: c.brand },

  card: { padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, gap: spacing.md, backgroundColor: c.surface },
  rowTop: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  avatar: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: c.surfaceSecondary },
  name: { flex: 1, fontFamily: font.bodyBold, fontSize: 15, color: c.onSurface },
  subj: { fontFamily: font.body, fontSize: 12, color: c.muted },
  meta: { fontFamily: font.body, fontSize: 12, color: c.onSurface },
  bio: { fontFamily: font.body, fontSize: 13, color: c.onSurface, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  actBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1 },
  approve: { backgroundColor: c.brand, borderColor: c.brand },
  approveText: { color: '#FFF', fontFamily: font.bodyBold, fontSize: 12 },
  featured: { backgroundColor: '#F59E0B', borderColor: '#F59E0B' },
  featuredText: { color: '#FFF', fontFamily: font.bodyBold, fontSize: 12 },
  neutral: { backgroundColor: c.surface, borderColor: c.border },
  neutralText: { color: c.onSurface, fontFamily: font.bodyMedium, fontSize: 12 },
  reject: { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' },

  empty: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { fontFamily: font.display, fontSize: 18, color: c.onSurface },
  emptySub: { fontFamily: font.body, color: c.muted, textAlign: 'center' },
});
