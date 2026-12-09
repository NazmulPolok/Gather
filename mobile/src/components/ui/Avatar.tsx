import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { absoluteMediaUrl } from '@/api/media';
import { getAvatarPreset } from '@/features/chat/emoji/avatarPresets';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, sizes } from '@/theme/tokens';

import { Text } from './Text';

const INITIALS_RATIO = 0.38;
const PRESENCE_RATIO = 0.28;

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '?';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

/** Avatars are `preset:<name>`, an uploaded URL, or empty (initials). Presets render as tinted tiles. */
export function Avatar({
  name,
  uri,
  size = sizes.avatarMd,
  online,
}: {
  name: string;
  /** Absolute image URL. `preset:*` values and empty fall back to initials until the preset registry lands. */
  uri?: string | null;
  size?: number;
  online?: boolean;
}) {
  const { colors } = useTheme();
  // Accepts a raw server value: `preset:<name>`, a relative `/uploads/...` path, or an absolute URL.
  const preset = getAvatarPreset(uri);
  const imageUri = preset ? null : absoluteMediaUrl(uri);
  const hasImage = !!imageUri;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${name} avatar${online ? ', online' : ''}`}
      style={{ width: size, height: size }}
    >
      {hasImage ? (
        <Image
          source={{ uri: imageUri ?? undefined }}
          cachePolicy="disk"
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: colors.neutralTint,
          }}
          transition={120}
        />
      ) : preset ? (
        <View
          style={[
            styles.fallback,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: preset.bg,
              borderColor: preset.bg,
            },
          ]}
        >
          <Text fixedScale style={{ fontSize: size * 0.5, lineHeight: size * 0.62 }}>
            {preset.emoji}
          </Text>
        </View>
      ) : (
        <View
          style={[
            styles.fallback,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: colors.tint,
              borderColor: colors.tintBorder,
            },
          ]}
        >
          <Text
            fixedScale
            weight="bold"
            style={{
              color: colors.activeText,
              fontSize: size * INITIALS_RATIO,
              lineHeight: size * INITIALS_RATIO * 1.2,
            }}
          >
            {initialsOf(name)}
          </Text>
        </View>
      )}
      {online ? (
        <View
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: size * PRESENCE_RATIO,
            height: size * PRESENCE_RATIO,
            borderRadius: radii.pill,
            backgroundColor: colors.success,
            borderWidth: 2,
            borderColor: colors.paper,
          }}
        />
      ) : null}
    </View>
  );
}

const OVERLAP_RATIO = 0.3;

export function AvatarStack({
  people,
  size = sizes.avatarSm,
}: {
  people: { name: string; uri?: string | null }[];
  size?: number;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row' }}>
      {people.map((p, i) => (
        <View
          key={`${p.name}-${i}`}
          style={{
            marginLeft: i === 0 ? 0 : -size * OVERLAP_RATIO,
            borderRadius: size,
            borderWidth: 2,
            borderColor: colors.paper,
          }}
        >
          <Avatar name={p.name} uri={p.uri} size={size} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center', borderWidth: sizes.borderWidth },
});
