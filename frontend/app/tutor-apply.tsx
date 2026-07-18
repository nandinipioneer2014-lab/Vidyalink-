import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { api } from '@/src/api';
import { useAuth } from '@/src/auth/ctx';
import { c, spacing, radius, font } from '@/src/theme';

const MODES = ['online', 'offline'] as const;

export default function TutorApply() {
  const router = useRouter();
  const { user, refresh } = useAuth();
  const [cats, setCats] = useState<any[]>([]);
  const [cities, setCities] = useState<string[]>([]);

  const [avatar, setAvatar] = useState<string | null>(null);
  const [bio, setBio] = useState('');
  const [subjects, setSubjects] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [experience, setExperience] = useState('');
  const [fee, setFee] = useState('');
  const [city, setCity] = useState(user?.city || 'Bengaluru');
  const [locality, setLocality] = useState('');
  const [languages, setLanguages] = useState('English, Hindi');
  const [selectedCats, setSelectedCats] = useState<Set<string>>(new Set());
  const [selectedModes, setSelectedModes] = useState<Set<string>>(new Set(['online']));

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [catsR, citiesR] = await Promise.all([api.categories(), api.cities()]);
        setCats(catsR); setCities(citiesR);
      } catch {}
    })();
  }, []);

  const pickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') {
      setErr('Please allow photo access to upload your avatar');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setAvatar(`data:image/jpeg;base64,${a.base64}`);
    }
  };

  const toggle = (set: Set<string>, val: string, setter: (s: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(val)) next.delete(val); else next.add(val);
    setter(next);
  };

  const submit = async () => {
    setErr(null);
    if (!bio.trim()) return setErr('Please add a short bio');
    if (bio.trim().length < 30) return setErr('Bio should be at least 30 characters');
    if (!subjects.trim()) return setErr('Please add at least one subject');
    if (selectedCats.size === 0) return setErr('Pick at least one category you teach');
    if (selectedModes.size === 0) return setErr('Pick at least one mode');
    const feeNum = parseInt(fee, 10);
    if (isNaN(feeNum) || feeNum < 100) return setErr('Enter an hourly fee (₹100 or more)');
    const expNum = parseInt(experience, 10);

    setBusy(true);
    try {
      await api.tutorApply({
        bio: bio.trim(),
        qualifications: qualifications.split(',').map(s => s.trim()).filter(Boolean),
        experience_years: isNaN(expNum) ? 0 : expNum,
        subjects: subjects.split(',').map(s => s.trim()).filter(Boolean),
        categories: Array.from(selectedCats),
        languages: languages.split(',').map(s => s.trim()).filter(Boolean),
        city,
        locality: locality.trim(),
        fee_per_hour: feeNum,
        modes: Array.from(selectedModes),
        avatar_url: avatar,
      });
      await refresh();
      router.replace('/(tutor)');
    } catch (e: any) {
      setErr(e.message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} testID="tutor-apply-back">
          <Ionicons name="chevron-back" size={22} color={c.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle}>Become a tutor</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40, gap: spacing.lg }}>
          <Text style={styles.intro}>
            Fill in your details to start receiving bookings from students in your city.
          </Text>

          {/* Avatar */}
          <View style={styles.avatarWrap}>
            <Pressable onPress={pickAvatar} testID="apply-pick-avatar" style={styles.avatarBtn}>
              {avatar ? (
                <Image source={{ uri: avatar }} style={styles.avatar} contentFit="cover" />
              ) : (
                <View style={[styles.avatar, styles.avatarPlaceholder]}>
                  <Ionicons name="camera" size={24} color={c.brand} />
                  <Text style={styles.avatarHint}>Upload photo</Text>
                </View>
              )}
            </Pressable>
          </View>

          <Field label="Short bio *">
            <TextInput testID="apply-bio" value={bio} onChangeText={setBio}
              placeholder="Tell students about your teaching style and experience"
              placeholderTextColor={c.muted} multiline style={[styles.input, { minHeight: 90 }]} />
          </Field>

          <Field label="Qualifications (comma-separated)">
            <TextInput testID="apply-qualifications" value={qualifications} onChangeText={setQualifications}
              placeholder="B.Tech IIT Delhi, M.Sc Mathematics" placeholderTextColor={c.muted} style={styles.input} />
          </Field>

          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <Field label="Experience (years)">
                <TextInput testID="apply-experience" value={experience} onChangeText={setExperience}
                  placeholder="5" placeholderTextColor={c.muted} keyboardType="number-pad" style={styles.input} />
              </Field>
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Fee ₹/hour *">
                <TextInput testID="apply-fee" value={fee} onChangeText={setFee}
                  placeholder="800" placeholderTextColor={c.muted} keyboardType="number-pad" style={styles.input} />
              </Field>
            </View>
          </View>

          <Field label="Subjects you teach (comma-separated) *">
            <TextInput testID="apply-subjects" value={subjects} onChangeText={setSubjects}
              placeholder="Physics, Chemistry, Mathematics" placeholderTextColor={c.muted} style={styles.input} />
          </Field>

          <Field label="Languages">
            <TextInput testID="apply-languages" value={languages} onChangeText={setLanguages}
              placeholder="English, Hindi" placeholderTextColor={c.muted} style={styles.input} />
          </Field>

          <Field label="Categories *">
            <View style={styles.wrap}>
              {cats.map(cat => (
                <Pressable
                  key={cat.id}
                  testID={`apply-cat-${cat.id}`}
                  style={[styles.pill, selectedCats.has(cat.id) && styles.pillActive]}
                  onPress={() => toggle(selectedCats, cat.id, setSelectedCats)}
                >
                  <Text style={[styles.pillText, selectedCats.has(cat.id) && styles.pillTextActive]}>{cat.name}</Text>
                </Pressable>
              ))}
            </View>
          </Field>

          <Field label="Mode *">
            <View style={styles.wrap}>
              {MODES.map(m => (
                <Pressable
                  key={m}
                  testID={`apply-mode-${m}`}
                  style={[styles.pill, selectedModes.has(m) && styles.pillActive]}
                  onPress={() => toggle(selectedModes, m, setSelectedModes)}
                >
                  <Text style={[styles.pillText, selectedModes.has(m) && styles.pillTextActive]}>{m}</Text>
                </Pressable>
              ))}
            </View>
          </Field>

          <Field label="City *">
            <View style={styles.wrap}>
              {cities.map(ct => (
                <Pressable
                  key={ct}
                  testID={`apply-city-${ct}`}
                  style={[styles.pill, city === ct && styles.pillActive]}
                  onPress={() => setCity(ct)}
                >
                  <Text style={[styles.pillText, city === ct && styles.pillTextActive]}>{ct}</Text>
                </Pressable>
              ))}
            </View>
          </Field>

          <Field label="Locality">
            <TextInput testID="apply-locality" value={locality} onChangeText={setLocality}
              placeholder="Koramangala, HSR Layout…" placeholderTextColor={c.muted} style={styles.input} />
          </Field>

          {err && <Text style={styles.err} testID="apply-error">{err}</Text>}

          <Pressable
            testID="apply-submit"
            style={({ pressed }) => [styles.submit, (pressed || busy) && { opacity: 0.85 }]}
            onPress={submit} disabled={busy}
          >
            {busy ? <ActivityIndicator color={c.onBrandPrimary} /> : <Text style={styles.submitText}>Publish tutor profile</Text>}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.surface },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: c.border },
  backBtn: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceSecondary },
  headerTitle: { flex: 1, fontFamily: font.display, fontSize: 18, color: c.onSurface, textAlign: 'center' },

  intro: { fontFamily: font.body, color: c.muted, fontSize: 14, lineHeight: 20 },
  avatarWrap: { alignItems: 'center' },
  avatarBtn: { borderRadius: 60 },
  avatar: { width: 120, height: 120, borderRadius: 60, backgroundColor: c.surfaceSecondary },
  avatarPlaceholder: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: c.brand, borderStyle: 'dashed', gap: 4 },
  avatarHint: { fontFamily: font.bodyMedium, fontSize: 11, color: c.brand },

  label: { fontFamily: font.bodyMedium, fontSize: 13, color: c.onSurface },
  input: { borderWidth: 1, borderColor: c.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: 15, fontFamily: font.body, color: c.onSurface, backgroundColor: c.surface },

  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  pillActive: { backgroundColor: c.brand, borderColor: c.brand },
  pillText: { color: c.onSurface, fontFamily: font.bodyMedium, fontSize: 13, textTransform: 'capitalize' },
  pillTextActive: { color: c.onBrandPrimary },

  err: { color: c.error, fontFamily: font.bodyMedium },
  submit: { backgroundColor: c.brand, paddingVertical: 16, borderRadius: radius.lg, alignItems: 'center' },
  submitText: { color: c.onBrandPrimary, fontFamily: font.bodyBold, fontSize: 15 },
});
