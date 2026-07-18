import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView, Pressable, FlatList, Modal, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '@/src/api';
import { useAuth } from '@/src/auth/ctx';
import { c, spacing, radius, font } from '@/src/theme';
import { TutorRow } from '@/src/components/TutorCard';

const MODES = ['any', 'online', 'offline'];
const RATINGS = [0, 4, 4.5, 4.8];
const FEES = [0, 500, 800, 1200, 2000];

export default function Search() {
  const params = useLocalSearchParams<{ q?: string; category?: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [q, setQ] = useState(params.q || '');
  const [cats, setCats] = useState<any[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [tutors, setTutors] = useState<any[]>([]);
  const [wishlist, setWishlist] = useState<Set<string>>(new Set(user?.wishlist || []));
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // filters
  const [category, setCategory] = useState<string | undefined>(params.category);
  const [city, setCity] = useState<string | undefined>(undefined);
  const [mode, setMode] = useState<string>('any');
  const [minRating, setMinRating] = useState<number>(0);
  const [maxFee, setMaxFee] = useState<number>(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.tutors({
        q: q || undefined,
        category,
        city,
        mode: mode !== 'any' ? mode : undefined,
        min_rating: minRating || undefined,
        max_fee: maxFee || undefined,
      });
      setTutors(res);
    } catch (e) {
      console.log('search err', e);
    } finally {
      setLoading(false);
    }
  }, [q, category, city, mode, minRating, maxFee]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    (async () => {
      try {
        const [catsR, citiesR] = await Promise.all([api.categories(), api.cities()]);
        setCats(catsR);
        setCities(citiesR);
      } catch {}
    })();
  }, []);

  const activeFilters = useMemo(() => {
    let n = 0;
    if (category) n++;
    if (city) n++;
    if (mode !== 'any') n++;
    if (minRating) n++;
    if (maxFee) n++;
    return n;
  }, [category, city, mode, minRating, maxFee]);

  const toggleWishlist = async (id: string) => {
    const next = new Set(wishlist);
    if (next.has(id)) next.delete(id); else next.add(id);
    setWishlist(next);
    try { await api.toggleWishlist(id); } catch {}
  };

  const clearFilters = () => {
    setCategory(undefined); setCity(undefined); setMode('any'); setMinRating(0); setMaxFee(0);
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      {/* Sticky header */}
      <View style={styles.header}>
        <Text style={styles.h1}>Find tutors</Text>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={c.muted} />
          <TextInput
            testID="search-input"
            value={q}
            onChangeText={setQ}
            placeholder="Subject, exam, tutor name…"
            placeholderTextColor={c.muted}
            style={styles.searchInput}
            returnKeyType="search"
            onSubmitEditing={load}
          />
          <Pressable
            testID="search-filter-btn"
            style={styles.filterBtn}
            onPress={() => setFiltersOpen(true)}
          >
            <Ionicons name="options-outline" size={18} color={c.onBrandPrimary} />
            {activeFilters > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{activeFilters}</Text></View>}
          </Pressable>
        </View>

        {/* Category chips - horizontal scroll */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          <Pressable
            testID="chip-all"
            style={[styles.chip, !category && styles.chipActive]}
            onPress={() => setCategory(undefined)}
          >
            <Text style={[styles.chipText, !category && styles.chipTextActive]}>All</Text>
          </Pressable>
          {cats.map(cat => (
            <Pressable
              key={cat.id}
              testID={`chip-${cat.id}`}
              style={[styles.chip, category === cat.id && styles.chipActive]}
              onPress={() => setCategory(prev => prev === cat.id ? undefined : cat.id)}
            >
              <Text style={[styles.chipText, category === cat.id && styles.chipTextActive]}>{cat.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={c.brand} />
      ) : (
        <FlatList
          data={tutors}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 40 }}
          renderItem={({ item }) => (
            <TutorRow
              tutor={item}
              isWishlisted={wishlist.has(item.id)}
              onToggleWishlist={() => toggleWishlist(item.id)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="search-outline" size={40} color={c.muted} />
              <Text style={styles.emptyTitle}>No tutors found</Text>
              <Text style={styles.emptySub}>Try adjusting your filters or search terms.</Text>
              {activeFilters > 0 && (
                <Pressable style={styles.clearBtn} onPress={clearFilters} testID="clear-filters-btn">
                  <Text style={styles.clearBtnText}>Clear filters</Text>
                </Pressable>
              )}
            </View>
          }
        />
      )}

      {/* Filters Modal */}
      <Modal visible={filtersOpen} animationType="slide" transparent onRequestClose={() => setFiltersOpen(false)}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={() => setFiltersOpen(false)} />
          <View style={styles.modalSheet} testID="filters-sheet">
            <View style={styles.modalHandle} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
              <Text style={styles.modalTitle}>Filters</Text>
              <Pressable onPress={clearFilters} testID="filters-clear"><Text style={styles.clearLink}>Clear all</Text></Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.md }} style={{ flex: 1 }}>
            <FilterGroup label="City">
              <View style={styles.wrap}>
                {cities.map(ct => (
                  <Pressable
                    key={ct}
                    testID={`filter-city-${ct}`}
                    style={[styles.pill, city === ct && styles.pillActive]}
                    onPress={() => setCity(prev => prev === ct ? undefined : ct)}
                  >
                    <Text style={[styles.pillText, city === ct && styles.pillTextActive]}>{ct}</Text>
                  </Pressable>
                ))}
              </View>
            </FilterGroup>

            <FilterGroup label="Mode">
              <View style={styles.wrap}>
                {MODES.map(m => (
                  <Pressable
                    key={m}
                    testID={`filter-mode-${m}`}
                    style={[styles.pill, mode === m && styles.pillActive]}
                    onPress={() => setMode(m)}
                  >
                    <Text style={[styles.pillText, mode === m && styles.pillTextActive]}>{m}</Text>
                  </Pressable>
                ))}
              </View>
            </FilterGroup>

            <FilterGroup label="Min rating">
              <View style={styles.wrap}>
                {RATINGS.map(r => (
                  <Pressable
                    key={r}
                    testID={`filter-rating-${r}`}
                    style={[styles.pill, minRating === r && styles.pillActive]}
                    onPress={() => setMinRating(r)}
                  >
                    <Text style={[styles.pillText, minRating === r && styles.pillTextActive]}>
                      {r === 0 ? 'Any' : `${r}+`}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </FilterGroup>

            <FilterGroup label="Max fees (₹/hr)">
              <View style={styles.wrap}>
                {FEES.map(f => (
                  <Pressable
                    key={f}
                    testID={`filter-fee-${f}`}
                    style={[styles.pill, maxFee === f && styles.pillActive]}
                    onPress={() => setMaxFee(f)}
                  >
                    <Text style={[styles.pillText, maxFee === f && styles.pillTextActive]}>
                      {f === 0 ? 'Any' : `≤ ₹${f}`}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </FilterGroup>
          </ScrollView>

            <Pressable
              testID="filters-apply"
              style={styles.applyBtn}
              onPress={() => setFiltersOpen(false)}
            >
              <Text style={styles.applyText}>Show {tutors.length} results</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Text style={styles.groupLabel}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm, backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border },
  h1: { fontFamily: font.display, fontSize: 26, color: c.onSurface, marginBottom: spacing.md },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingRight: 6 },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, fontFamily: font.body, color: c.onSurface },
  filterBtn: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: c.error, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFF', fontFamily: font.bodyBold, fontSize: 11 },
  chipsRow: { gap: spacing.sm, paddingVertical: spacing.md, paddingRight: spacing.lg },
  chip: { flexShrink: 0, height: 36, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface },
  chipActive: { backgroundColor: c.brand, borderColor: c.brand },
  chipText: { fontFamily: font.bodyMedium, fontSize: 13, color: c.onSurface },
  chipTextActive: { color: c.onBrandPrimary },

  empty: { alignItems: 'center', padding: spacing.xxl, gap: spacing.sm },
  emptyTitle: { fontFamily: font.display, fontSize: 18, color: c.onSurface, marginTop: spacing.sm },
  emptySub: { fontFamily: font.body, color: c.muted, textAlign: 'center' },
  clearBtn: { marginTop: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: c.brandSecondary },
  clearBtnText: { color: c.onBrandSecondary, fontFamily: font.bodyBold },

  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  modalSheet: { backgroundColor: c.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.xl, paddingBottom: 32, maxHeight: '85%', flexShrink: 1 },
  modalHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, marginBottom: spacing.md },
  modalTitle: { fontFamily: font.display, fontSize: 22, color: c.onSurface },
  clearLink: { color: c.brand, fontFamily: font.bodyMedium },
  groupLabel: { fontFamily: font.bodyBold, fontSize: 14, color: c.onSurface, marginBottom: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  pillActive: { backgroundColor: c.brand, borderColor: c.brand },
  pillText: { color: c.onSurface, fontFamily: font.bodyMedium, fontSize: 13, textTransform: 'capitalize' },
  pillTextActive: { color: c.onBrandPrimary },
  applyBtn: { backgroundColor: c.brand, paddingVertical: 16, borderRadius: radius.lg, alignItems: 'center' },
  applyText: { color: c.onBrandPrimary, fontFamily: font.bodyBold, fontSize: 15 },
});
