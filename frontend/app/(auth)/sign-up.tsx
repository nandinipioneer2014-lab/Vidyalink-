import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useRouter, Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/src/auth/ctx';
import { c, spacing, radius, font } from '@/src/theme';

export default function SignUp() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setErr(null);
    if (!name || !email || !password) return setErr('Please fill all fields');
    if (password.length < 6) return setErr('Password must be at least 6 characters');
    setBusy(true);
    try {
      await signUp(email.trim(), password, name.trim(), city);
      router.replace('/(tabs)');
    } catch (e: any) {
      setErr(e.message || 'Sign up failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable style={styles.backBtn} onPress={() => router.back()} testID="signup-back">
            <Ionicons name="chevron-back" size={24} color={c.onSurface} />
          </Pressable>

          <Text style={styles.h1}>Create account</Text>
          <Text style={styles.sub}>Join Vidyalink and unlock India&apos;s best tutors.</Text>

          <View style={styles.field}>
            <Text style={styles.label}>Full name</Text>
            <TextInput testID="signup-name-input" value={name} onChangeText={setName}
              placeholder="Your name" placeholderTextColor={c.muted} style={styles.input} />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <TextInput testID="signup-email-input" value={email} onChangeText={setEmail}
              placeholder="you@example.com" placeholderTextColor={c.muted}
              autoCapitalize="none" keyboardType="email-address" style={styles.input} />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <TextInput testID="signup-password-input" value={password} onChangeText={setPassword}
              placeholder="At least 6 characters" placeholderTextColor={c.muted}
              secureTextEntry style={styles.input} />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>City</Text>
            <TextInput testID="signup-city-input" value={city} onChangeText={setCity}
              placeholder="Your city" placeholderTextColor={c.muted} style={styles.input} />
          </View>

          {err && <Text style={styles.err} testID="signup-error">{err}</Text>}

          <Pressable testID="signup-submit"
            style={({ pressed }) => [styles.cta, (pressed || busy) && { opacity: 0.85 }]}
            onPress={submit} disabled={busy}>
            <Text style={styles.ctaText}>{busy ? 'Creating…' : 'Create Account'}</Text>
          </Pressable>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Link href="/(auth)/sign-in" asChild>
              <Pressable testID="signup-go-signin"><Text style={styles.link}>Sign in</Text></Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: c.surface },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxl },
  backBtn: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceSecondary, marginBottom: spacing.xl },
  h1: { fontFamily: font.display, fontSize: 30, color: c.onSurface, marginBottom: spacing.xs },
  sub: { fontFamily: font.body, color: c.muted, fontSize: 14, marginBottom: spacing.xl },
  field: { marginBottom: spacing.md },
  label: { fontFamily: font.bodyMedium, fontSize: 13, color: c.onSurface, marginBottom: spacing.xs },
  input: {
    borderWidth: 1, borderColor: c.border, borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: 14, fontSize: 15, fontFamily: font.body,
    color: c.onSurface, backgroundColor: c.surface,
  },
  err: { color: c.error, fontFamily: font.bodyMedium, marginTop: spacing.sm },
  cta: { marginTop: spacing.lg, backgroundColor: c.brand, paddingVertical: 16, borderRadius: radius.lg, alignItems: 'center' },
  ctaText: { color: c.onBrandPrimary, fontFamily: font.bodyBold, fontSize: 16 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl },
  footerText: { color: c.muted, fontFamily: font.body },
  link: { color: c.brand, fontFamily: font.bodyBold },
});
