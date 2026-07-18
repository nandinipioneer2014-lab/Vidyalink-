import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/src/auth/ctx';
import { api } from '@/src/api';
import { c, spacing, radius, font } from '@/src/theme';
import { TutorRow } from '@/src/components/TutorCard';

export default function Profile() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [loadingWishlist, setLoadingWishlist] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoadingWishlist(true);
    try {
      const w = await api.wishlist();
      setWishlist(w);
    } catch {} finally {
      setLoadingWishlist(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const doSignOut = async () => {
    await signOut();
    router.replace('/(auth)/onboarding');
  };

  if (!user) return null;

  const initials = user.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 48, gap: spacing.lg }}>
        <View style={styles.headerCard}>
          <View style={styles.avatarBig}>
            <Text style={styles.avatarInitials}>{initials}</Text>
          </View>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.email}>{user.email}</Text>
          <View style={styles.cityChip}>
            <Ionicons name="location" size={12} color={c.onBrandSecondary} />
            <Text style={styles.cityText}>{user.city}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Wishlist</Text>
            <Text style={styles.count}>{wishlist.length}</Text>
          </View>
          {loadingWishlist ? (
            <ActivityIndicator color={c.brand} />
          ) : wishlist.length === 0 ? (
            <View style={styles.emptyWl}>
              <Ionicons name="heart-outline" size={28} color={c.muted} />
              <Text style={styles.emptyWlText}>No favourites yet</Text>
            </View>
          ) : (
            <View style={{ gap: spacing.md }}>
              {wishlist.map(t => <TutorRow key={t.id} tutor={t} isWishlisted onToggleWishlist={async () => { await api.toggleWishlist(t.id); await load(); }} />)}
            </View>
          )}
        </View>

        <View style={styles.menu}>
          <MenuItem icon="school-outline" label="Become a tutor" onPress={() => router.push('/tutor-apply')} testID="menu-become-tutor" highlight />
          <MenuItem icon="notifications-outline" label="Notifications" />
          <MenuItem icon="wallet-outline" label="Wallet & payments" />
          <MenuItem icon="chatbubbles-outline" label="Support & chat" />
          <MenuItem icon="document-text-outline" label="Terms & privacy" />
          <MenuItem icon="information-circle-outline" label="About Vidyalink" />
        </View>

        <Pressable testID="profile-signout" style={styles.signOutBtn} onPress={doSignOut}>
          <Ionicons name="log-out-outline" size={18} color={c.error} />
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function MenuItem({ icon, label, onPress, testID, highlight }: { icon: any; label: string; onPress?: () => void; testID?: string; highlight?: boolean }) {
  return (
    <Pressable style={styles.menuItem} onPress={onPress} testID={testID || `menu-${label.toLowerCase().replace(/[^a-z]/g, '-')}`}>
      <View style={[styles.menuIcon, highlight && { backgroundColor: c.brand }]}>
        <Ionicons name={icon} size={18} color={highlight ? c.onBrandPrimary : c.brand} />
      </View>
      <Text style={[styles.menuLabel, highlight && { color: c.brand, fontFamily: font.bodyBold }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={c.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.surface },
  headerCard: { alignItems: 'center', padding: spacing.xl, borderRadius: radius.lg, backgroundColor: c.brandTertiary, gap: 6 },
  avatarBig: { width: 84, height: 84, borderRadius: 42, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' },
  avatarInitials: { color: c.onBrandPrimary, fontFamily: font.display, fontSize: 30 },
  name: { fontFamily: font.display, fontSize: 22, color: c.onSurface, marginTop: spacing.md },
  email: { fontFamily: font.body, fontSize: 13, color: c.muted },
  cityChip: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: c.brandSecondary },
  cityText: { fontFamily: font.bodyMedium, fontSize: 12, color: c.onBrandSecondary },

  section: {},
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  sectionTitle: { fontFamily: font.display, fontSize: 18, color: c.onSurface },
  count: { fontFamily: font.bodyBold, fontSize: 13, color: c.muted },
  emptyWl: { alignItems: 'center', padding: spacing.xl, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, gap: spacing.sm },
  emptyWlText: { fontFamily: font.body, color: c.muted },

  menu: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, overflow: 'hidden' },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: 14, gap: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
  menuIcon: { width: 34, height: 34, borderRadius: radius.md, backgroundColor: c.brandSecondary, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { flex: 1, fontFamily: font.bodyMedium, fontSize: 14, color: c.onSurface },

  signOutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: '#FCA5A5' },
  signOutText: { color: c.error, fontFamily: font.bodyBold, fontSize: 14 },
});
