import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, RefreshControl, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/src/auth/ctx';
import { api } from '@/src/api';
import { c, spacing, radius, font } from '@/src/theme';
import { TutorCard, TutorRow } from '@/src/components/TutorCard';

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();
  const [cats, setCats] = useState<any[]>([]);
  const [featured, setFeatured] = useState<any[]>([]);
  const [trending, setTrending] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    try {
      const [catsR, featR, trendR] = await Promise.all([
        api.categories(),
        api.tutors({ featured: true }),
        api.tutors({ city: user?.city }),
      ]);
      setCats(catsR);
      setFeatured(featR);
      setTrending(trendR);
    } catch (e) {
      console.log('home load error', e);
    } finally {
      setLoading(false);
    }
  }, [user?.city]);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.brand} />}
      >
        {/* Hero */}
        <View style={styles.hero}>
          <Image
            source={{ uri: 'https://images.unsplash.com/photo-1557683316-973673baf926?w=1200' }}
            style={StyleSheet.absoluteFillObject}
            contentFit="cover"
          />
          <LinearGradient
            colors={['rgba(0,45,84,0.2)', 'rgba(0,45,84,0.75)', c.surface]}
            locations={[0, 0.65, 1]}
            style={StyleSheet.absoluteFillObject}
          />
          <SafeAreaView edges={['top']} style={styles.heroContent}>
            <View style={styles.heroTopRow}>
              <View>
                <Text style={styles.helloDim}>Hello,</Text>
                <Text style={styles.hello}>{user?.name?.split(' ')[0] || 'there'} 👋</Text>
              </View>
              <View style={styles.cityChip} testID="home-city">
                <Ionicons name="location" size={14} color={c.onBrandSecondary} />
                <Text style={styles.cityText}>{user?.city || 'Bengaluru'}</Text>
              </View>
            </View>

            <Text style={styles.headline}>Find your{'\n'}perfect tutor.</Text>

            <Pressable
              testID="home-search-input"
              style={styles.searchWrap}
              onPress={() => router.push({ pathname: '/(tabs)/search', params: { q } })}
            >
              <Ionicons name="search" size={18} color={c.muted} />
              <TextInput
                value={q}
                onChangeText={setQ}
                onSubmitEditing={() => router.push({ pathname: '/(tabs)/search', params: { q } })}
                placeholder="Search subject, exam, or skill…"
                placeholderTextColor={c.muted}
                style={styles.searchInput}
                returnKeyType="search"
              />
            </Pressable>
          </SafeAreaView>
        </View>

        {/* Categories */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Explore categories</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.md }}
          >
            {cats.map((cat) => (
              <Pressable
                key={cat.id}
                testID={`category-${cat.id}`}
                style={styles.catCard}
                onPress={() => router.push({ pathname: '/(tabs)/search', params: { category: cat.id } })}
              >
                <View style={[styles.catIcon, { backgroundColor: cat.color + '18' }]}>
                  <Ionicons name={cat.icon as any} size={22} color={cat.color} />
                </View>
                <Text style={styles.catName} numberOfLines={2}>{cat.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Featured */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Featured tutors</Text>
            <Pressable onPress={() => router.push('/(tabs)/search')} testID="featured-see-all">
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>
          {loading ? (
            <ActivityIndicator style={{ paddingVertical: 24 }} color={c.brand} />
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.md }}
            >
              {featured.map(t => <TutorCard key={t.id} tutor={t} />)}
            </ScrollView>
          )}
        </View>

        {/* Trending in city */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Trending in {user?.city || 'your city'}</Text>
          </View>
          <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
            {trending.slice(0, 5).map(t => <TutorRow key={t.id} tutor={t} />)}
            {!loading && trending.length === 0 && (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>No tutors in your city yet. Try exploring nearby cities in Search.</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.surface },
  hero: { height: 320, overflow: 'hidden' },
  heroContent: { flex: 1, padding: spacing.xl, gap: spacing.md, justifyContent: 'space-between' },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  helloDim: { color: 'rgba(255,255,255,0.8)', fontFamily: font.body, fontSize: 13 },
  hello: { color: '#FFF', fontFamily: font.display, fontSize: 20 },
  cityChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill,
    backgroundColor: c.brandSecondary,
  },
  cityText: { fontFamily: font.bodyMedium, fontSize: 12, color: c.onBrandSecondary },
  headline: { color: '#FFF', fontFamily: font.display, fontSize: 32, lineHeight: 38, marginTop: spacing.md },
  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: c.surface, borderRadius: radius.lg,
    paddingHorizontal: spacing.md, paddingVertical: 4,
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4,
  },
  searchInput: { flex: 1, paddingVertical: 14, fontSize: 15, fontFamily: font.body, color: c.onSurface },

  section: { marginTop: spacing.xl },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  sectionTitle: { fontFamily: font.display, fontSize: 18, color: c.onSurface },
  seeAll: { color: c.brand, fontFamily: font.bodyMedium, fontSize: 13 },

  catCard: { width: 90, alignItems: 'center', gap: 8 },
  catIcon: { width: 62, height: 62, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  catName: { fontFamily: font.bodyMedium, fontSize: 12, color: c.onSurface, textAlign: 'center' },

  emptyBox: { padding: spacing.lg, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg },
  emptyText: { fontFamily: font.body, color: c.muted, fontSize: 13, textAlign: 'center' },
});
