import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { api } from '@/src/api';
import { useAuth } from '@/src/auth/ctx';
import { c, spacing, radius, font } from '@/src/theme';

export default function TutorProfileEditor() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [tutor, setTutor] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [bio, setBio] = useState('');
  const [fee, setFee] = useState('');
  const [locality, setLocality] = useState('');
  const [experience, setExperience] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const t = await api.tutorMe();
      setTutor(t);
      setBio(t.bio || ''); setFee(String(t.fee_per_hour || ''));
      setLocality(t.locality || ''); setExperience(String(t.experience_years || ''));
    } catch {} finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const save = async () => {
    setSaving(true); setSaved(false);
    try {
      const feeNum = parseInt(fee, 10);
      const expNum = parseInt(experience, 10);
      const t = await api.tutorUpdate({
        bio,
        fee_per_hour: isNaN(feeNum) ? undefined : feeNum,
        locality,
        experience_years: isNaN(expNum) ? undefined : expNum,
      });
      setTutor(t);
      setSaved(true);
      setTimeout(() => setSaved(false), 4000);
    } catch {} finally { setSaving(false); }
  };

  const doSignOut = async () => {
    await signOut();
    router.replace('/(auth)/onboarding');
  };

  if (loading || !tutor) return <View style={styles.center}><ActivityIndicator color={c.brand} /></View>;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40, gap: spacing.lg }}>
          {/* Header */}
          <View style={styles.headerCard}>
            {tutor.avatar_url ? (
              <Image source={{ uri: tutor.avatar_url }} style={styles.avatar} contentFit="cover" />
            ) : (
              <View style={[styles.avatar, styles.avatarPh]}>
                <Text style={styles.avatarInitials}>{(user?.name || 'T').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase()}</Text>
              </View>
            )}
            <Text style={styles.name}>{tutor.name}</Text>
            <Text style={styles.subj}>{(tutor.subjects || []).slice(0, 3).join(' · ')}</Text>
            <View style={styles.metaRow}>
              <View style={styles.metaChip}>
                <Ionicons name="star" size={12} color="#F59E0B" />
                <Text style={styles.metaText}>{tutor.rating || '—'}</Text>
              </View>
              <View style={styles.metaChip}>
                <Ionicons name="briefcase-outline" size={12} color={c.brand} />
                <Text style={styles.metaText}>{tutor.experience_years}y</Text>
              </View>
              <View style={styles.metaChip}>
                <Ionicons name="location-outline" size={12} color={c.brand} />
                <Text style={styles.metaText}>{tutor.city}</Text>
              </View>
            </View>
          </View>

          <Field label="Bio">
            <TextInput testID="edit-bio" value={bio} onChangeText={setBio}
              multiline style={[styles.input, { minHeight: 90 }]} placeholderTextColor={c.muted} />
          </Field>

          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <Field label="Fee ₹/hour">
                <TextInput testID="edit-fee" value={fee} onChangeText={setFee}
                  keyboardType="number-pad" style={styles.input} placeholderTextColor={c.muted} />
              </Field>
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Experience (years)">
                <TextInput testID="edit-experience" value={experience} onChangeText={setExperience}
                  keyboardType="number-pad" style={styles.input} placeholderTextColor={c.muted} />
              </Field>
            </View>
          </View>

          <Field label="Locality">
            <TextInput testID="edit-locality" value={locality} onChangeText={setLocality}
              style={styles.input} placeholderTextColor={c.muted} />
          </Field>

          {saved && <Text style={styles.savedText} testID="save-success">Saved ✓</Text>}

          <Pressable testID="save-tutor-profile"
            style={({ pressed }) => [styles.cta, (pressed || saving) && { opacity: 0.85 }]}
            onPress={save} disabled={saving}>
            {saving ? <ActivityIndicator color={c.onBrandPrimary} /> : <Text style={styles.ctaText}>Save changes</Text>}
          </Pressable>

          <Pressable testID="tutor-signout" style={styles.signOut} onPress={doSignOut}>
            <Ionicons name="log-out-outline" size={18} color={c.error} />
            <Text style={styles.signOutText}>Sign out</Text>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerCard: { alignItems: 'center', padding: spacing.xl, borderRadius: radius.lg, backgroundColor: c.brandTertiary, gap: 4 },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: c.surface },
  avatarPh: { backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' },
  avatarInitials: { color: c.onBrandPrimary, fontFamily: font.display, fontSize: 30 },
  name: { fontFamily: font.display, fontSize: 22, color: c.onSurface, marginTop: spacing.sm },
  subj: { fontFamily: font.body, fontSize: 13, color: c.muted },
  metaRow: { flexDirection: 'row', gap: 6, marginTop: spacing.sm, flexWrap: 'wrap', justifyContent: 'center' },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: c.surface },
  metaText: { fontFamily: font.bodyMedium, fontSize: 12, color: c.onSurface },

  label: { fontFamily: font.bodyMedium, fontSize: 13, color: c.onSurface },
  input: { borderWidth: 1, borderColor: c.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: 15, fontFamily: font.body, color: c.onSurface, backgroundColor: c.surface },

  savedText: { color: c.success, fontFamily: font.bodyBold, textAlign: 'center' },
  cta: { backgroundColor: c.brand, paddingVertical: 16, borderRadius: radius.lg, alignItems: 'center' },
  ctaText: { color: c.onBrandPrimary, fontFamily: font.bodyBold, fontSize: 15 },
  signOut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: '#FCA5A5' },
  signOutText: { color: c.error, fontFamily: font.bodyBold },
});
