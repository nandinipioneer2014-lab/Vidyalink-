import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { c, spacing, radius, font } from '@/src/theme';

const { width, height } = Dimensions.get('window');

export default function Onboarding() {
  const router = useRouter();
  return (
    <View style={styles.container} testID="onboarding-screen">
      <Image
        source={{ uri: 'https://images.unsplash.com/photo-1557683316-973673baf926?w=1200' }}
        style={StyleSheet.absoluteFillObject}
        contentFit="cover"
      />
      <LinearGradient
        colors={['rgba(0,45,84,0.15)', 'rgba(0,45,84,0.55)', c.surface]}
        style={StyleSheet.absoluteFillObject}
        locations={[0, 0.55, 1]}
      />

      <View style={styles.content}>
        <View style={styles.top}>
          <View style={styles.logoRow}>
            <View style={styles.logoBadge}>
              <Ionicons name="school" size={22} color={c.onBrandPrimary} />
            </View>
            <Text style={styles.logoText}>Vidyalink</Text>
          </View>
        </View>

        <View style={styles.bottom}>
          <Text style={styles.title}>Find the perfect{'\n'}tutor, near you.</Text>
          <Text style={styles.subtitle}>
            Discover verified tutors across your city — book a free demo class in seconds.
          </Text>

          <Pressable
            testID="onboarding-get-started"
            style={({ pressed }) => [styles.cta, pressed && { opacity: 0.9 }]}
            onPress={() => router.push('/(auth)/sign-up')}
          >
            <Text style={styles.ctaText}>Get Started</Text>
            <Ionicons name="arrow-forward" size={18} color={c.onBrandPrimary} />
          </Pressable>

          <Pressable
            testID="onboarding-sign-in"
            style={styles.ghostBtn}
            onPress={() => router.push('/(auth)/sign-in')}
          >
            <Text style={styles.ghostText}>I already have an account</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: c.surface },
  content: { flex: 1, justifyContent: 'space-between', padding: spacing.xl, paddingTop: 64, paddingBottom: 48 },
  top: {},
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  logoBadge: {
    width: 40, height: 40, borderRadius: radius.md,
    backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center',
  },
  logoText: { fontFamily: font.display, fontSize: 22, color: '#FFF' },
  bottom: { gap: spacing.md },
  title: { fontFamily: font.display, fontSize: 34, lineHeight: 40, color: c.onSurface },
  subtitle: { fontFamily: font.body, fontSize: 15, color: c.muted, lineHeight: 22, marginBottom: spacing.lg },
  cta: {
    backgroundColor: c.brand, paddingVertical: 16, borderRadius: radius.lg,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
  },
  ctaText: { color: c.onBrandPrimary, fontFamily: font.bodyBold, fontSize: 16 },
  ghostBtn: { alignItems: 'center', paddingVertical: spacing.md },
  ghostText: { color: c.brand, fontFamily: font.bodyMedium, fontSize: 14 },
});
