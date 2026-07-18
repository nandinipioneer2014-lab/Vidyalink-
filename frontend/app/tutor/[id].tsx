import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Modal, ActivityIndicator, TextInput, Platform } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '@/src/api';
import { useAuth } from '@/src/auth/ctx';
import { c, spacing, radius, font } from '@/src/theme';

export default function TutorProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, refresh } = useAuth();
  const [tutor, setTutor] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [wishlisted, setWishlisted] = useState<boolean>(!!user?.wishlist?.includes(id!));

  const [mode, setMode] = useState<'online' | 'offline'>('online');
  const [slot, setSlot] = useState<string>('10:00 AM');
  const [note, setNote] = useState('');
  const [booking, setBooking] = useState(false);
  const [confirmed, setConfirmed] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const t = await api.tutor(id!);
      setTutor(t);
    } catch {} finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const toggleWishlist = async () => {
    setWishlisted(v => !v);
    try { await api.toggleWishlist(id!); await refresh(); } catch { setWishlisted(v => !v); }
  };

  const submitBooking = async () => {
    setBooking(true);
    try {
      const date = new Date();
      date.setDate(date.getDate() + 1);
      const res = await api.createBooking({
        tutor_id: id!,
        mode,
        date: date.toISOString(),
        slot,
        note,
      });
      setConfirmed(res);
    } catch {} finally {
      setBooking(false);
    }
  };

  const closeBookingModal = () => {
    setBookingOpen(false);
    setConfirmed(null);
    setNote('');
  };

  if (loading || !tutor) {
    return (
      <View style={styles.center}><ActivityIndicator color={c.brand} /></View>
    );
  }

  const slots = ['09:00 AM', '10:00 AM', '11:00 AM', '04:00 PM', '06:00 PM', '08:00 PM'];

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        {/* Cover */}
        <View style={styles.cover}>
          <Image source={{ uri: tutor.cover_url }} style={StyleSheet.absoluteFillObject} contentFit="cover" />
          <LinearGradient
            colors={['rgba(0,45,84,0.15)', 'rgba(0,45,84,0.75)']}
            style={StyleSheet.absoluteFillObject}
          />
          <SafeAreaView edges={['top']} style={styles.coverTop}>
            <Pressable style={styles.iconBtn} onPress={() => router.back()} testID="tutor-back">
              <Ionicons name="chevron-back" size={22} color="#FFF" />
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={toggleWishlist} testID="tutor-wishlist-toggle">
              <Ionicons name={wishlisted ? 'heart' : 'heart-outline'} size={20} color={wishlisted ? '#FF6B8A' : '#FFF'} />
            </Pressable>
          </SafeAreaView>
        </View>

        {/* Portrait + basic */}
        <View style={styles.headerBox}>
          <Image source={{ uri: tutor.avatar_url }} style={styles.portrait} contentFit="cover" />
          <View style={styles.nameRow}>
            <Text style={styles.name}>{tutor.name}</Text>
            {tutor.verified && <Ionicons name="checkmark-circle" size={16} color={c.brand} />}
          </View>
          <Text style={styles.subj}>{(tutor.subjects || []).slice(0, 4).join(' · ')}</Text>

          <View style={styles.metaRow}>
            <MetaChip icon="star" text={`${tutor.rating}`} sub={`${tutor.reviews_count} reviews`} />
            <MetaChip icon="briefcase-outline" text={`${tutor.experience_years}y`} sub="experience" />
            <MetaChip icon="cash-outline" text={`₹${tutor.fee_per_hour}`} sub="per hour" />
          </View>
        </View>

        {/* Bio */}
        <Section title="About">
          <Text style={styles.bio}>{tutor.bio}</Text>
        </Section>

        {/* Qualifications */}
        <Section title="Qualifications">
          <View style={styles.wrap}>
            {(tutor.qualifications || []).map((q: string) => (
              <View key={q} style={styles.qualChip}>
                <Ionicons name="ribbon-outline" size={12} color={c.brand} />
                <Text style={styles.qualText}>{q}</Text>
              </View>
            ))}
          </View>
        </Section>

        {/* Details */}
        <Section title="Details">
          <DetailRow icon="location-outline" label="City" value={`${tutor.locality}, ${tutor.city}`} />
          <DetailRow icon="videocam-outline" label="Modes" value={(tutor.modes || []).join(', ')} />
          <DetailRow icon="language-outline" label="Languages" value={(tutor.languages || []).join(', ')} />
        </Section>

        {/* Reviews */}
        <Section title={`Reviews (${tutor.reviews_count})`}>
          {(tutor.reviews || []).slice(0, 3).map((r: any) => (
            <View key={r.id} style={styles.reviewCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.reviewName}>{r.user_name}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  <Ionicons name="star" size={12} color="#F59E0B" />
                  <Text style={styles.reviewRating}>{r.rating}</Text>
                </View>
              </View>
              <Text style={styles.reviewText}>{r.comment}</Text>
            </View>
          ))}
          {(!tutor.reviews || tutor.reviews.length === 0) && (
            <Text style={styles.emptyText}>No reviews yet. Be the first to leave one after your class.</Text>
          )}
        </Section>
      </ScrollView>

      {/* Sticky CTA */}
      <View style={styles.stickyBar}>
        <View>
          <Text style={styles.stickyLabel}>Free demo class</Text>
          <Text style={styles.stickyValue}>15 min · No charges</Text>
        </View>
        <Pressable
          testID="book-demo-cta"
          style={({ pressed }) => [styles.bookBtn, pressed && { opacity: 0.9 }]}
          onPress={() => setBookingOpen(true)}
        >
          <Text style={styles.bookBtnText}>Book demo</Text>
          <Ionicons name="arrow-forward" size={16} color={c.onBrandPrimary} />
        </Pressable>
      </View>

      {/* Booking Modal */}
      <Modal visible={bookingOpen} transparent animationType="slide" onRequestClose={closeBookingModal}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={closeBookingModal} />
          <View style={styles.modalSheet} testID="booking-sheet">
            <View style={styles.modalHandle} />

          {confirmed ? (
            <View style={{ alignItems: 'center', padding: spacing.md, gap: spacing.md }}>
              <View style={styles.successIcon}>
                <Ionicons name="checkmark" size={32} color="#FFF" />
              </View>
              <Text style={styles.confirmTitle}>Demo booked!</Text>
              <Text style={styles.confirmSub}>
                Your free demo with {tutor.name} is confirmed for{'\n'}
                {new Date(confirmed.date).toDateString()} at {confirmed.slot}.
              </Text>
              <Pressable
                testID="booking-view-bookings"
                style={styles.applyBtn}
                onPress={() => { closeBookingModal(); router.replace('/(tabs)/bookings'); }}
              >
                <Text style={styles.applyText}>View my bookings</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text style={styles.modalTitle}>Book free demo</Text>
              <Text style={styles.modalSub}>With {tutor.name}</Text>

              <Text style={styles.groupLabel}>Mode</Text>
              <View style={styles.wrap}>
                {(tutor.modes || ['online']).map((m: string) => (
                  <Pressable key={m} testID={`booking-mode-${m}`}
                    style={[styles.pill, mode === m && styles.pillActive]}
                    onPress={() => setMode(m as any)}>
                    <Text style={[styles.pillText, mode === m && styles.pillTextActive]}>{m}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.groupLabel}>Pick a slot (tomorrow)</Text>
              <View style={styles.wrap}>
                {slots.map(s => (
                  <Pressable key={s} testID={`booking-slot-${s}`}
                    style={[styles.pill, slot === s && styles.pillActive]}
                    onPress={() => setSlot(s)}>
                    <Text style={[styles.pillText, slot === s && styles.pillTextActive]}>{s}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.groupLabel}>Message (optional)</Text>
              <TextInput
                testID="booking-note"
                value={note} onChangeText={setNote}
                placeholder="Anything the tutor should know?"
                placeholderTextColor={c.muted}
                multiline
                style={styles.noteInput}
              />

              <Pressable
                testID="booking-confirm"
                style={({ pressed }) => [styles.applyBtn, (pressed || booking) && { opacity: 0.85 }]}
                onPress={submitBooking} disabled={booking}
              >
                <Text style={styles.applyText}>{booking ? 'Booking…' : 'Confirm booking'}</Text>
              </Pressable>
            </>
          )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.lg }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function MetaChip({ icon, text, sub }: { icon: any; text: string; sub: string }) {
  return (
    <View style={styles.metaChip}>
      <Ionicons name={icon} size={14} color={c.brand} />
      <Text style={styles.metaText}>{text}</Text>
      <Text style={styles.metaSub}>{sub}</Text>
    </View>
  );
}

function DetailRow({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailIcon}><Ionicons name={icon} size={16} color={c.brand} /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface },
  cover: { height: 260, backgroundColor: c.brand },
  coverTop: { flexDirection: 'row', justifyContent: 'space-between', padding: spacing.lg, alignItems: 'center' },
  iconBtn: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)' },

  headerBox: { paddingHorizontal: spacing.lg, marginTop: -50, alignItems: 'flex-start', gap: 6 },
  portrait: { width: 100, height: 100, borderRadius: radius.lg, borderWidth: 4, borderColor: c.surface, backgroundColor: c.surfaceSecondary },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
  name: { fontFamily: font.display, fontSize: 24, color: c.onSurface },
  subj: { fontFamily: font.body, color: c.muted, fontSize: 13 },
  metaRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.brandTertiary, paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill },
  metaText: { fontFamily: font.bodyBold, fontSize: 13, color: c.onBrandTertiary },
  metaSub: { fontFamily: font.body, fontSize: 11, color: c.muted },

  sectionTitle: { fontFamily: font.display, fontSize: 17, color: c.onSurface, marginBottom: spacing.sm },
  bio: { fontFamily: font.body, fontSize: 14, color: c.onSurface, lineHeight: 22 },

  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  qualChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.surfaceSecondary, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill },
  qualText: { fontFamily: font.bodyMedium, fontSize: 12, color: c.onSurface },

  detailRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 10 },
  detailIcon: { width: 34, height: 34, borderRadius: radius.md, backgroundColor: c.brandTertiary, alignItems: 'center', justifyContent: 'center' },
  detailLabel: { fontFamily: font.body, fontSize: 12, color: c.muted },
  detailValue: { fontFamily: font.bodyMedium, fontSize: 14, color: c.onSurface },

  reviewCard: { padding: spacing.md, backgroundColor: c.surfaceSecondary, borderRadius: radius.md, marginBottom: spacing.sm, gap: 4 },
  reviewName: { fontFamily: font.bodyBold, fontSize: 13, color: c.onSurface },
  reviewRating: { fontFamily: font.bodyMedium, fontSize: 12 },
  reviewText: { fontFamily: font.body, fontSize: 13, color: c.onSurface, lineHeight: 19 },
  emptyText: { fontFamily: font.body, color: c.muted, fontSize: 13 },

  stickyBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: Platform.OS === 'ios' ? 32 : spacing.md,
    backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.border,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  stickyLabel: { fontFamily: font.body, fontSize: 12, color: c.muted },
  stickyValue: { fontFamily: font.bodyBold, fontSize: 14, color: c.onSurface },
  bookBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.brand, paddingHorizontal: spacing.xl, paddingVertical: 14, borderRadius: radius.pill },
  bookBtnText: { color: c.onBrandPrimary, fontFamily: font.bodyBold, fontSize: 15 },

  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  modalSheet: { backgroundColor: c.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.xl, paddingBottom: 32, maxHeight: '85%' },
  modalHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, marginBottom: spacing.md },
  modalTitle: { fontFamily: font.display, fontSize: 22, color: c.onSurface },
  modalSub: { fontFamily: font.body, color: c.muted, marginBottom: spacing.lg },
  groupLabel: { fontFamily: font.bodyBold, fontSize: 13, color: c.onSurface, marginTop: spacing.md, marginBottom: spacing.sm },
  pill: { paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border },
  pillActive: { backgroundColor: c.brand, borderColor: c.brand },
  pillText: { color: c.onSurface, fontFamily: font.bodyMedium, fontSize: 13, textTransform: 'capitalize' },
  pillTextActive: { color: c.onBrandPrimary },
  noteInput: { borderWidth: 1, borderColor: c.border, borderRadius: radius.md, padding: spacing.md, minHeight: 60, fontFamily: font.body, color: c.onSurface },
  applyBtn: { marginTop: spacing.lg, backgroundColor: c.brand, paddingVertical: 16, borderRadius: radius.lg, alignItems: 'center' },
  applyText: { color: c.onBrandPrimary, fontFamily: font.bodyBold, fontSize: 15 },
  successIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: c.success, alignItems: 'center', justifyContent: 'center' },
  confirmTitle: { fontFamily: font.display, fontSize: 22, color: c.onSurface },
  confirmSub: { fontFamily: font.body, color: c.muted, textAlign: 'center', lineHeight: 20 },
});
