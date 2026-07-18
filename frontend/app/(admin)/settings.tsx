import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { api } from '@/src/api';
import { c, spacing, radius, font } from '@/src/theme';

export default function AdminSettings() {
  const [settings, setSettings] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [savedFlash, setSavedFlash] = useState(false);

  const [commission, setCommission] = useState('');
  const [minFee, setMinFee] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newCity, setNewCity] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, cats, cts] = await Promise.all([api.adminGetSettings(), api.categories(), api.cities()]);
      setSettings(s); setCategories(cats); setCities(cts);
      setCommission(String(s.commission_percent));
      setMinFee(String(s.minimum_fee));
    } catch {} finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const saveSettings = async () => {
    const cp = parseFloat(commission);
    const mf = parseInt(minFee, 10);
    try {
      const updated = await api.adminUpdateSettings({
        commission_percent: isNaN(cp) ? undefined : cp,
        minimum_fee: isNaN(mf) ? undefined : mf,
      });
      setSettings(updated);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 3000);
    } catch {}
  };

  const addCategory = async () => {
    const n = newCategory.trim();
    if (!n) return;
    try {
      await api.adminAddCategory({ name: n });
      setNewCategory('');
      await load();
    } catch {}
  };

  const delCategory = async (id: string) => {
    try { await api.adminDeleteCategory(id); await load(); } catch {}
  };

  const addCity = async () => {
    const n = newCity.trim();
    if (!n) return;
    try { await api.adminAddCity(n); setNewCity(''); await load(); } catch {}
  };

  const delCity = async (name: string) => {
    try { await api.adminDeleteCity(name); await load(); } catch {}
  };

  if (loading || !settings) return <View style={styles.center}><ActivityIndicator color={c.brand} /></View>;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40, gap: spacing.lg }} keyboardShouldPersistTaps="handled">
          <Text style={styles.h1}>Settings</Text>

          <Section title="Marketplace">
            <View style={styles.field}>
              <Text style={styles.label}>Commission (%)</Text>
              <TextInput testID="setting-commission" value={commission} onChangeText={setCommission}
                keyboardType="decimal-pad" style={styles.input} placeholderTextColor={c.muted} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Minimum tutor fee (₹/hr)</Text>
              <TextInput testID="setting-minfee" value={minFee} onChangeText={setMinFee}
                keyboardType="number-pad" style={styles.input} placeholderTextColor={c.muted} />
            </View>
            {savedFlash && <Text style={styles.saved} testID="settings-saved">Saved ✓</Text>}
            <Pressable testID="save-settings" style={styles.cta} onPress={saveSettings}>
              <Text style={styles.ctaText}>Save settings</Text>
            </Pressable>
          </Section>

          <Section title="Categories">
            <View style={styles.inlineRow}>
              <TextInput testID="new-category-input" value={newCategory} onChangeText={setNewCategory}
                placeholder="New category name…" placeholderTextColor={c.muted} style={[styles.input, { flex: 1 }]} />
              <Pressable testID="add-category" style={styles.addBtn} onPress={addCategory}>
                <Ionicons name="add" size={20} color={c.onBrandPrimary} />
              </Pressable>
            </View>
            <View style={styles.wrap}>
              {categories.map((cat: any) => (
                <View key={cat.id} style={styles.tag}>
                  <Text style={styles.tagText}>{cat.name}</Text>
                  <Pressable testID={`del-cat-${cat.id}`} onPress={() => delCategory(cat.id)} hitSlop={8}>
                    <Ionicons name="close-circle" size={16} color={c.muted} />
                  </Pressable>
                </View>
              ))}
            </View>
          </Section>

          <Section title="Cities">
            <View style={styles.inlineRow}>
              <TextInput testID="new-city-input" value={newCity} onChangeText={setNewCity}
                placeholder="New city…" placeholderTextColor={c.muted} style={[styles.input, { flex: 1 }]} />
              <Pressable testID="add-city" style={styles.addBtn} onPress={addCity}>
                <Ionicons name="add" size={20} color={c.onBrandPrimary} />
              </Pressable>
            </View>
            <View style={styles.wrap}>
              {cities.map(city => (
                <View key={city} style={styles.tag}>
                  <Text style={styles.tagText}>{city}</Text>
                  <Pressable testID={`del-city-${city}`} onPress={() => delCity(city)} hitSlop={8}>
                    <Ionicons name="close-circle" size={16} color={c.muted} />
                  </Pressable>
                </View>
              ))}
            </View>
          </Section>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={{ gap: spacing.md }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  h1: { fontFamily: font.display, fontSize: 26, color: c.onSurface, marginBottom: spacing.sm },

  section: { padding: spacing.lg, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, gap: spacing.md },
  sectionTitle: { fontFamily: font.display, fontSize: 17, color: c.onSurface },

  field: { gap: spacing.xs },
  label: { fontFamily: font.bodyMedium, fontSize: 13, color: c.onSurface },
  input: { borderWidth: 1, borderColor: c.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: 15, fontFamily: font.body, color: c.onSurface, backgroundColor: c.surface },

  inlineRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  addBtn: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' },

  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
  tagText: { fontFamily: font.bodyMedium, fontSize: 12, color: c.onSurface },

  saved: { color: c.success, fontFamily: font.bodyBold, textAlign: 'center' },
  cta: { backgroundColor: c.brand, paddingVertical: 14, borderRadius: radius.lg, alignItems: 'center' },
  ctaText: { color: c.onBrandPrimary, fontFamily: font.bodyBold, fontSize: 14 },
});
