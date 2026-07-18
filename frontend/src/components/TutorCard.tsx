import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { c, spacing, radius, font } from '@/src/theme';

type Props = {
  tutor: any;
  variant?: 'row' | 'card';
  isWishlisted?: boolean;
  onToggleWishlist?: () => void;
};

export function TutorRow({ tutor, isWishlisted, onToggleWishlist }: Props) {
  const router = useRouter();
  return (
    <Pressable
      testID={`tutor-row-${tutor.id}`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.9 }]}
      onPress={() => router.push(`/tutor/${tutor.id}`)}
    >
      <Image source={{ uri: tutor.avatar_url }} style={styles.avatar} contentFit="cover" />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={styles.name} numberOfLines={1}>{tutor.name}</Text>
          {tutor.verified && <Ionicons name="checkmark-circle" size={14} color={c.brand} />}
        </View>
        <Text style={styles.subj} numberOfLines={1}>{(tutor.subjects || []).slice(0, 3).join(' • ')}</Text>
        <View style={styles.metaRow}>
          <Ionicons name="star" size={12} color="#F59E0B" />
          <Text style={styles.metaText}>{tutor.rating} · {tutor.reviews_count}</Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.metaText}>{tutor.experience_years}y</Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.metaText}>{tutor.city}</Text>
        </View>
        <Text style={styles.fee}>₹{tutor.fee_per_hour}/hr</Text>
      </View>
      {onToggleWishlist && (
        <Pressable
          testID={`wishlist-toggle-${tutor.id}`}
          onPress={onToggleWishlist}
          style={styles.heart}
          hitSlop={8}
        >
          <Ionicons
            name={isWishlisted ? 'heart' : 'heart-outline'}
            size={20}
            color={isWishlisted ? c.error : c.muted}
          />
        </Pressable>
      )}
    </Pressable>
  );
}

export function TutorCard({ tutor }: Props) {
  const router = useRouter();
  return (
    <Pressable
      testID={`tutor-card-${tutor.id}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.95 }]}
      onPress={() => router.push(`/tutor/${tutor.id}`)}
    >
      <Image source={{ uri: tutor.avatar_url }} style={styles.cardImg} contentFit="cover" />
      <View style={{ padding: spacing.md, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={styles.cardName} numberOfLines={1}>{tutor.name}</Text>
          {tutor.verified && <Ionicons name="checkmark-circle" size={12} color={c.brand} />}
        </View>
        <Text style={styles.cardSubj} numberOfLines={1}>{(tutor.subjects || [])[0]}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
          <Ionicons name="star" size={11} color="#F59E0B" />
          <Text style={styles.cardMeta}>{tutor.rating}</Text>
          <Text style={styles.cardMeta}>· ₹{tutor.fee_per_hour}/hr</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', gap: spacing.md, padding: spacing.md,
    backgroundColor: c.surface, borderRadius: radius.lg,
    borderWidth: 1, borderColor: c.border, alignItems: 'center',
  },
  avatar: { width: 64, height: 64, borderRadius: radius.md, backgroundColor: c.surfaceSecondary },
  name: { fontFamily: font.bodyBold, fontSize: 15, color: c.onSurface },
  subj: { fontFamily: font.body, fontSize: 12, color: c.muted },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  metaText: { fontFamily: font.body, fontSize: 12, color: c.onSurface },
  metaDot: { color: c.muted, fontSize: 12 },
  fee: { fontFamily: font.bodyBold, fontSize: 13, color: c.brand, marginTop: 2 },
  heart: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },

  card: {
    width: 180, backgroundColor: c.surface, borderRadius: radius.lg,
    borderWidth: 1, borderColor: c.border, overflow: 'hidden',
  },
  cardImg: { width: '100%', height: 140, backgroundColor: c.surfaceSecondary },
  cardName: { fontFamily: font.bodyBold, fontSize: 14, color: c.onSurface, flex: 1 },
  cardSubj: { fontFamily: font.body, fontSize: 12, color: c.muted },
  cardMeta: { fontFamily: font.bodyMedium, fontSize: 12, color: c.onSurface },
});
