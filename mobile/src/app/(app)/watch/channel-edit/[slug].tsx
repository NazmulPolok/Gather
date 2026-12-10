import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { absoluteMediaUrl } from '@/api/media';
import { queryKeys } from '@/api/queryKeys';
import type { Community } from '@/api/types/feed';
import { uploadFile } from '@/api/upload';
import { ensureFreshToken } from '@/auth/session';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { env } from '@/config/env';
import { openSettings } from '@/features/chat/pickers';
import { useCommunity } from '@/features/feed/queries';
import { pickCroppedImage } from '@/features/watch/pickers';
import { useChannelVideos, useDeleteChannel, useUpdateChannel } from '@/features/watch/queries';
import {
  CHANNEL_CATEGORIES,
  CHANNEL_DESCRIPTION_MAX,
  CHANNEL_NAME_MAX,
  canManageChannel,
  deleteImpact,
  validateChannelName,
} from '@/features/watch/watchLogic';
import { useTheme } from '@/theme/ThemeProvider';
import { fixedColors, radii, spacing } from '@/theme/tokens';

function EditForm({ channel }: { channel: Community }) {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const { colors } = useTheme();
  const update = useUpdateChannel(channel.slug);
  const del = useDeleteChannel();
  const videos = useChannelVideos(channel.slug);
  const [name, setName] = useState(channel.name);
  const [description, setDescription] = useState(channel.description ?? '');
  const [category, setCategory] = useState(channel.category);
  const [touched, setTouched] = useState(false);
  const [imageBusy, setImageBusy] = useState<'avatar' | 'banner' | null>(null);
  const [confirming, setConfirming] = useState(false);
  const error = touched ? validateChannelName(name) : null;

  const changeImage = async (kind: 'avatar' | 'banner') => {
    const res = await pickCroppedImage(kind === 'avatar' ? [1, 1] : [16, 9]);
    if (res.status === 'denied') {
      toast.show(res.message, 'error');
      openSettings();
      return;
    }
    if (res.status !== 'picked') return;
    setImageBusy(kind);
    try {
      await uploadFile({
        url: `${env.apiUrl}/api/feed/communities/${encodeURIComponent(channel.slug)}/${kind}`,
        token: await ensureFreshToken(),
        file: {
          uri: res.file.uri,
          name: res.file.name,
          mimeType: res.file.mimeType ?? 'image/jpeg',
        },
        timeoutMs: 120_000,
      }).promise;
      await qc.invalidateQueries({ queryKey: queryKeys.community(channel.slug) });
      await qc.invalidateQueries({ queryKey: queryKeys.communities });
      toast.show(kind === 'avatar' ? 'Picture updated' : 'Cover updated', 'success');
    } catch (e) {
      toast.show(userMessage(e), 'error');
    } finally {
      setImageBusy(null);
    }
  };

  const save = () => {
    setTouched(true);
    if (validateChannelName(name)) return;
    update.mutate({ name: name.trim(), description: description.trim(), category });
  };

  const confirmDelete = () =>
    del.mutate(channel.slug, {
      onSuccess: () => {
        setConfirming(false);
        toast.show('Channel deleted', 'success');
        router.dismissTo('/watch/studio');
      },
      onError: (e) => toast.show(userMessage(e), 'error'),
    });

  const banner = absoluteMediaUrl(channel.bannerUrl);
  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Pressable
        onPress={() => void changeImage('banner')}
        accessibilityRole="button"
        accessibilityLabel="Change cover picture"
        style={[styles.banner, { backgroundColor: colors.neutralTint }]}
      >
        {banner ? <Image source={{ uri: banner }} style={styles.fill} contentFit="cover" /> : null}
        <Text variant="footnote" tone={banner ? 'onPrimary' : 'muted'} style={styles.bannerLabel}>
          {imageBusy === 'banner' ? 'Uploading…' : 'Change cover'}
        </Text>
      </Pressable>
      <View style={styles.avatarRow}>
        <Pressable
          onPress={() => void changeImage('avatar')}
          accessibilityRole="button"
          accessibilityLabel="Change channel picture"
        >
          <Avatar name={channel.name} uri={absoluteMediaUrl(channel.avatarUrl)} size={72} />
        </Pressable>
        <Text variant="footnote" tone="muted" style={styles.flex}>
          {imageBusy === 'avatar' ? 'Uploading…' : 'Tap the picture to change it.'}
        </Text>
      </View>

      <TextField
        label="Channel name"
        value={name}
        onChangeText={setName}
        maxLength={CHANNEL_NAME_MAX}
        error={error ?? undefined}
      />
      <TextField
        label="Description"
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
          {[...new Set([category, ...CHANNEL_CATEGORIES])].map((c) => (
            <Chip key={c} label={c} selected={c === category} onPress={() => setCategory(c)} />
          ))}
        </View>
      </View>
      <Text variant="caption" tone="muted">
        Handle: @{channel.slug}. Only you and other channel admins can see it, and it cannot be changed.
      </Text>
      <Button label="Save changes" loading={update.isPending} onPress={save} />

      <View style={[styles.danger, { borderColor: colors.danger }]}>
        <Text weight="bold" tone="danger">
          Danger zone
        </Text>
        <Text variant="footnote" tone="muted">
          {videos.isPending
            ? 'Counting what would be deleted…'
            : deleteImpact(videos.videos.length, channel.memberCount, videos.hasNextPage)}
        </Text>
        <Button
          label="Delete channel"
          variant="destructive"
          icon="trash"
          onPress={() => setConfirming(true)}
        />
      </View>

      <ConfirmSheet
        visible={confirming}
        onClose={() => setConfirming(false)}
        title="Delete this channel?"
        message="All videos and comments are deleted permanently."
        confirmLabel="Delete channel"
        destructive
        loading={del.isPending}
        typedConfirmation={`@${channel.slug}`}
        onConfirm={confirmDelete}
      />
    </ScrollView>
  );
}

export default function ChannelEditScreen() {
  const router = useRouter();
  const slug = String(useLocalSearchParams<{ slug: string }>().slug ?? '');
  const channel = useCommunity(slug);
  return (
    <Screen edges={['top', 'bottom']} keyboard>
      <ScreenHeader title="Customize channel" onBack={() => router.back()} />
      {channel.isError ? (
        <ErrorState message={userMessage(channel.error)} onRetry={() => void channel.refetch()} />
      ) : channel.isPending ? (
        <View style={styles.body}>
          <Skeleton height={120} />
        </View>
      ) : !canManageChannel(channel.data) ? (
        <ErrorState title="Not allowed" message="Only channel admins can change channel settings." />
      ) : (
        <EditForm channel={channel.data} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  body: { padding: spacing.md, gap: spacing.md },
  banner: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radii.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-end',
    backgroundColor: fixedColors.mediaBackdrop,
  },
  bannerLabel: { padding: spacing.sm },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  cats: { gap: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  danger: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
});
