import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useRouter, Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/src/auth/ctx';
import { c, spacing, radius, font } from '@/src/theme';

export default function SignIn() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setErr(null);
    if (!email || !password) return setErr('Please enter email and password');
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      router.replace('/(tabs)');
    } catch (e: any) {
      setErr(e.message || 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable style={styles.backBtn} onPress={() => router.back()} testID="signin-back">
            <Ionicons name="chevron-back" size={24} color={c.onSurface} />
          </Pressable>

          <Text style={styles.h1}>Welcome back</Text>
          <Text style={styles.sub}>Sign in to continue your learning journey.</Text>

          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              testID="signin-email-input"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={c.muted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              testID="signin-password-input"
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              placeholderTextColor={c.muted}
              secureTextEntry
              style={styles.input}
            />
          </View>

          {err && <Text style={styles.err} testID="signin-error">{err}</Text>}

          <Pressable
            testID="signin-submit"
            style={({ pressed }) => [styles.cta, (pressed || busy) && { opacity: 0.85 }]}
            onPress={submit}
            disabled={busy}
          >
            <Text style={styles.ctaText}>{busy ? 'Signing in…' : 'Sign In'}</Text>
          </Pressable>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>New to Vidyalink? </Text>
            <Link href="/(auth)/sign-up" asChild>
              <Pressable testID="signin-go-signup"><Text style={styles.link}>Create account</Text></Pressable>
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
  cta: {
    marginTop: spacing.lg, backgroundColor: c.brand, paddingVertical: 16,
    borderRadius: radius.lg, alignItems: 'center',
  },
  ctaText: { color: c.onBrandPrimary, fontFamily: font.bodyBold, fontSize: 16 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl },
  footerText: { color: c.muted, fontFamily: font.body },
  link: { color: c.brand, fontFamily: font.bodyBold },
});
