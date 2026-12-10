import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { uploadFile } from '@/api/upload';
import { ensureFreshToken } from '@/auth/session';
import { Icon } from '@/components/icons/Icon';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { env } from '@/config/env';
import { openSettings } from '@/features/chat/pickers';
import type { PickedFile } from '@/features/chat/uploadRules';
import { pickCroppedImage } from '@/features/watch/pickers';
import { useCreateChannel } from '@/features/watch/queries';
import { useHandleAvailability } from '@/features/watch/useHandleAvailability';
import {
  CHANNEL_CATEGORIES,
  CHANNEL_DESCRIPTION_MAX,
  CHANNEL_NAME_MAX,
  HANDLE_MAX,
  normalizeHandle,
  suggestHandle,
  validateChannelName,
} from '@/features/watch/watchLogic';
import { useTheme } from '@/theme/ThemeProvider';
import { fixedColors, radii, spacing } from '@/theme/tokens';

async function uploadChannelImage(slug: string, kind: 'avatar' | 'banner', file: PickedFile) {
  await uploadFile({
    url: `${env.apiUrl}/api/feed/communities/${encodeURIComponent(slug)}/${kind}`,
    token: await ensureFreshToken(),
    file: { uri: file.uri, name: file.name, mimeType: file.mimeType ?? 'image/jpeg' },
    timeoutMs: 120_000,
  }).promise;
}

export default function CreateChannelScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const create = useCreateChannel();
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [handleTouched, setHandleTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('General');
  const [avatar, setAvatar] = useState<PickedFile | null>(null);
  const [banner, setBanner] = useState<PickedFile | null>(null);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const availability = useHandleAvailability(handle);

  const nameError = touched ? validateChannelName(name) : null;
  const handleBlocked =
    availability.state === 'taken' ||
    availability.state === 'invalid' ||
    availability.state === 'empty';
  const handleMessage =
    availability.state === 'invalid'
      ? availability.message
      : availability.state === 'taken'
        ? 'That handle is taken.'
        : availability.state === 'available'
          ? 'Available'
          : availability.state === 'checking' || availability.state === 'waiting'
            ? 'Checking…'
            : availability.state === 'error'
              ? 'Could not check right now. You can still try to create the channel.'
              : undefined;

  const onName = (v: string) => {
    setName(v);
    if (!handleTouched) setHandle(suggestHandle(v));
  };

  const pick = async (kind: 'avatar' | 'banner') => {
    const res = await pickCroppedImage(kind === 'avatar' ? [1, 1] : [16, 9]);
    if (res.status === 'denied') {
      toast.show(res.message, 'error');
      openSettings();
    } else if (res.status === 'picked') {
      (kind === 'avatar' ? setAvatar : setBanner)(res.file);
    }
  };

  const submit = async () => {
    setTouched(true);
    setHandleTouched(true);
    if (validateChannelName(name) || handleBlocked || busy) return;
    setBusy(true);
    try {
      const slug = normalizeHandle(handle);
      const created = await create.mutateAsync({
        name: name.trim(),
        slug,
        description: description.trim() || null,
        privacy: 'public',
        joinRule: 'open',
        category,
      });
      let imageFailed = false;
      for (const [kind, file] of [
        ['avatar', avatar],
        ['banner', banner],
      ] as const) {
        if (!file) continue;
        try {
          await uploadChannelImage(created.slug, kind, file);
        } catch {
          imageFailed = true;
        }
      }
      toast.show(
        imageFailed
          ? 'Channel created, but a picture failed to upload. Add it from channel settings.'
          : 'Channel created',
        imageFailed ? 'error' : 'success',
      );
      router.replace({ pathname: '/watch/channel/[slug]', params: { slug: created.slug } });
    } catch (e) {
      toast.show(userMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']} keyboard>
      <ScreenHeader title="Create channel" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Pressable
          onPress={() => void pick('banner')}
          accessibilityRole="button"
          accessibilityLabel={banner ? 'Change cover picture' : 'Add a cover picture'}
          style={[styles.banner, { backgroundColor: colors.neutralTint, borderColor: colors.line }]}
        >
          {banner ? (
            <Image source={{ uri: banner.uri }} style={styles.fill} contentFit="cover" />
          ) : (
            <View style={styles.center}>
              <Icon name="image" size={28} color={colors.muted} />
              <Text variant="footnote" tone="muted">
                Add a wide cover (16:9)
              </Text>
            </View>
          )}
        </Pressable>
        <View style={styles.avatarRow}>
          <Pressable
            onPress={() => void pick('avatar')}
            accessibilityRole="button"
            accessibilityLabel={avatar ? 'Change channel picture' : 'Add a channel picture'}
          >
            <Avatar name={name || 'Channel'} uri={avatar?.uri ?? null} size={72} />
          </Pressable>
          <Text variant="footnote" tone="muted" style={styles.flex}>
            Square picture (1:1). You can crop it after choosing.
          </Text>
        </View>

        <TextField
          label="Channel name"
          value={name}
          onChangeText={onName}
          maxLength={CHANNEL_NAME_MAX}
          error={nameError ?? undefined}
        />
        <TextField
          label="Handle"
          prefix="@"
          value={handle}
          onChangeText={(v) => {
            setHandleTouched(true);
            setHandle(v);
          }}
          maxLength={HANDLE_MAX + 1}
          autoCapitalize="none"
          autoCorrect={false}
          helper={availability.state === 'available' ? handleMessage : undefined}
          error={
            handleTouched && availability.state !== 'available' && availability.state !== 'empty'
              ? handleMessage
              : undefined
          }
        />
        <TextField
          label="Description (optional)"
          value={description}
          onChangeText={setDescription}
          maxLength={CHANNEL_DESCRIPTION_MAX}
          multiline
        />
        <View style={styles.cats}>
          <Text variant="footnote" tone="muted" weight="semibold">
            Category
          </Text>
          <View style={styles.chipRow}>
            {CHANNEL_CATEGORIES.map((c) => (
              <Chip key={c} label={c} selected={c === category} onPress={() => setCategory(c)} />
            ))}
          </View>
        </View>
        <Text variant="caption" tone="muted">
          Your handle is visible to you and channel admins only. Viewers see the channel name.
        </Text>
        <Button label="Create channel" loading={busy} onPress={() => void submit()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: spacing.md, gap: spacing.md },
  flex: { flex: 1 },
  fill: { width: '100%', height: '100%' },
  center: { alignItems: 'center', gap: spacing.xs },
  banner: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: fixedColors.mediaBackdrop,
  },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  cats: { gap: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
