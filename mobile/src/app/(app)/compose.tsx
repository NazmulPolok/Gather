import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { absoluteMediaUrl } from '@/api/media';
import { queryKeys } from '@/api/queryKeys';
import type { Audience, Post } from '@/api/types/feed';
import { uploadFile, type UploadHandle } from '@/api/upload';
import { ensureFreshToken, feedApi } from '@/auth/session';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { ErrorState } from '@/components/ui/EmptyState';
import { PickerSheet } from '@/components/ui/PickerSheet';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { env } from '@/config/env';
import { openSettings, pickFromLibrary } from '@/features/chat/pickers';
import { kindOfExtension, extensionOf, MAX_IMAGE_BYTES } from '@/features/chat/uploadRules';
import { clearPostDraft, loadPostDraft, savePostDraft } from '@/features/feed/draft';
import {
  AUDIENCE_LABEL,
  CONTENT_MAX,
  TITLE_MAX,
  validateComposer,
} from '@/features/feed/feedLogic';
import { useCommunities, usePost } from '@/features/feed/queries';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
const FEELINGS = ['happy', 'grateful', 'excited', 'relaxed', 'tired'] as const;

type Media = {
  kind: 'image' | 'video';
  localUri: string;
  remoteUrl: string | null;
  progress: number;
  error?: string;
};

function Form({ editing, initialCommunity }: { editing: Post | null; initialCommunity?: string }) {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const { colors } = useTheme();
  const communities = useCommunities();
  const [draft] = useState(() => (editing ? null : loadPostDraft()));
  const [title, setTitle] = useState(editing?.title ?? draft?.title ?? '');
  const [content, setContent] = useState(editing?.content ?? draft?.content ?? '');
  const [audience, setAudience] = useState<Audience>(
    editing?.audience ?? draft?.audience ?? 'public',
  );
  const [communityId, setCommunityId] = useState<number | null>(
    editing?.community.id ?? draft?.communityId ?? null,
  );
  const [feeling, setFeeling] = useState<string | null>(editing?.feeling ?? null);
  const [media, setMedia] = useState<Media | null>(null);
  const [spaceOpen, setSpaceOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const upload = useRef<UploadHandle | null>(null);

  const postable = (communities.data ?? []).filter((c) => c.canPost);
  const matched = initialCommunity ? postable.find((c) => c.slug === initialCommunity) : undefined;
  const chosenId = communityId ?? matched?.id ?? null;
  const chosen = editing?.community ?? postable.find((c) => c.id === chosenId);
  const locked = (communities.data ?? []).filter((c) => !c.canPost);

  useEffect(() => {
    if (!editing) savePostDraft({ title, content, audience, communityId: chosenId });
  }, [editing, title, content, audience, chosenId]);

  const attach = async () => {
    const result = await pickFromLibrary();
    if (result.status === 'denied') {
      toast.show(result.message, 'error');
      openSettings();
      return;
    }
    const file = result.status === 'picked' ? result.files[0] : undefined;
    if (!file) return;
    const kind = kindOfExtension(extensionOf(file.name)) === 'video' ? 'video' : 'image';
    if (kind === 'video' && chosen && !chosen.canUploadVideo) {
      toast.show(
        'Videos are not allowed in this space. Pick another space or post a photo.',
        'error',
      );
      return;
    }
    if (file.size !== null && file.size > (kind === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES)) {
      toast.show(
        kind === 'video' ? 'That video is over 200 MB.' : 'That photo is over 15 MB.',
        'error',
      );
      return;
    }
    setMedia({ kind, localUri: file.uri, remoteUrl: null, progress: 0 });
    const handle = uploadFile({
      url: `${env.apiUrl}/api/feed/upload-media`,
      token: await ensureFreshToken(),
      file: {
        uri: file.uri,
        name: file.name,
        mimeType: file.mimeType ?? (kind === 'video' ? 'video/mp4' : 'image/jpeg'),
      },
      timeoutMs: 600_000,
      onProgress: (p) => setMedia((m) => (m ? { ...m, progress: p } : m)),
    });
    upload.current = handle;
    handle.promise
      .then((res) => {
        const r = res as { image_url?: string; video_url?: string };
        setMedia((m) =>
          m
            ? {
                ...m,
                progress: 1,
                remoteUrl: (kind === 'video' ? r.video_url : r.image_url) || null,
              }
            : m,
        );
      })
      .catch((e: unknown) => setMedia((m) => (m ? { ...m, error: userMessage(e) } : m)));
  };

  const removeMedia = () => {
    upload.current?.cancel();
    setMedia(null);
  };

  const uploading = !!media && !media.remoteUrl && !media.error;
  const check = validateComposer({ title, content, communityId: chosenId, uploading });

  const submit = async () => {
    if (!check.ok || !chosenId) return;
    setBusy(true);
    try {
      let saved: Post;
      if (editing) {
        saved = await feedApi.updatePost(editing.id, {
          title: title.trim(),
          content: content.trim(),
          audience,
        });
      } else {
        saved = await feedApi.createPost({
          communityId: chosenId,
          title: title.trim(),
          content: content.trim() || null,
          imageUrl: media?.kind === 'image' ? media.remoteUrl : null,
          videoUrl: media?.kind === 'video' ? media.remoteUrl : null,
          audience,
          feeling,
          location: null,
        });
        clearPostDraft();
      }
      void qc.invalidateQueries({ queryKey: ['feed'] });
      void qc.invalidateQueries({ queryKey: ['community-feed'] });
      void qc.invalidateQueries({ queryKey: ['user-posts'] });
      qc.setQueryData(queryKeys.post(saved.id), saved);
      toast.show(editing ? 'Post updated' : 'Posted', 'success');
      router.back();
    } catch (e) {
      toast.show(userMessage(e), 'error');
      setBusy(false);
    }
  };

  const preview = media
    ? media.kind === 'image'
      ? media.localUri
      : null
    : editing
      ? absoluteMediaUrl(editing.imageUrl)
      : null;

  return (
    <Screen edges={['top', 'bottom']} keyboard>
      <ScreenHeader
        title={editing ? 'Edit post' : 'New post'}
        onBack={() => router.back()}
        trailing={
          <Button
            label={editing ? 'Save' : 'Post'}
            size="sm"
            loading={busy}
            disabled={!check.ok}
            onPress={() => void submit()}
          />
        }
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {draft && !editing ? (
          <Text variant="caption" tone="muted">
            Draft restored
          </Text>
        ) : null}

        <Text weight="semibold">Space</Text>
        {editing ? (
          <Text tone="muted">{editing.community.name} (cannot be changed)</Text>
        ) : (
          <View style={styles.wrap}>
            <Chip
              label={chosen ? chosen.name : 'Choose a space'}
              selected={!!chosen}
              onPress={() => setSpaceOpen(true)}
            />
          </View>
        )}
        {!editing && !communities.isPending && postable.length === 0 ? (
          <ErrorState
            message="You can't post anywhere yet. Join an open space or create your own."
            onRetry={() => router.push('/spaces')}
          />
        ) : null}
        {!editing && locked.length > 0 ? (
          <Text variant="caption" tone="muted">
            {locked.length} space{locked.length === 1 ? '' : 's'} only let admins post:{' '}
            {locked
              .slice(0, 3)
              .map((c) => c.name)
              .join(', ')}
            . Create your own space to post freely.
          </Text>
        ) : null}

        <Text weight="semibold">Audience</Text>
        <SegmentedControl
          segments={(['public', 'friends', 'only_me'] as const).map((a) => ({
            value: a,
            label: AUDIENCE_LABEL[a],
          }))}
          value={audience}
          onChange={setAudience}
        />

        <TextField
          label="Title"
          value={title}
          onChangeText={setTitle}
          maxLength={TITLE_MAX}
          helper={`${title.length}/${TITLE_MAX}`}
        />
        <TextField
          label="What's on your mind?"
          value={content}
          onChangeText={setContent}
          multiline
          maxLength={CONTENT_MAX}
          helper={`${content.length}/${CONTENT_MAX}`}
        />

        {!editing ? (
          <>
            <Text weight="semibold">Feeling (optional)</Text>
            <View style={styles.wrap}>
              {FEELINGS.map((f) => (
                <Chip
                  key={f}
                  label={f}
                  selected={feeling === f}
                  onPress={() => setFeeling(feeling === f ? null : f)}
                />
              ))}
            </View>
            <Button
              label={media ? 'Replace media' : 'Add photo or video'}
              variant="secondary"
              icon="image"
              onPress={() => void attach()}
            />
          </>
        ) : null}

        {preview ? (
          <Image source={{ uri: preview }} style={styles.preview} contentFit="cover" />
        ) : null}
        {media?.kind === 'video' ? (
          <Text tone="muted">
            Video attached{media.remoteUrl ? '' : ` (${Math.round(media.progress * 100)}%)`}
          </Text>
        ) : null}
        {media ? (
          <View style={styles.row}>
            {uploading ? (
              <View style={[styles.bar, { backgroundColor: colors.line }]}>
                <View
                  style={[
                    styles.fill,
                    {
                      backgroundColor: colors.primary,
                      width: `${Math.round(media.progress * 100)}%`,
                    },
                  ]}
                />
              </View>
            ) : null}
            {media.error ? (
              <Text tone="danger" style={styles.flex}>
                {media.error}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Remove media"
              onPress={removeMedia}
            >
              <Text tone="primary" weight="semibold">
                Remove
              </Text>
            </Pressable>
          </View>
        ) : null}
        {!check.ok && (title || content) ? (
          <Text variant="caption" tone="muted">
            {check.message}
          </Text>
        ) : null}
      </ScrollView>

      <PickerSheet
        visible={spaceOpen}
        onClose={() => setSpaceOpen(false)}
        title="Post in"
        options={postable.map((c) => ({
          value: String(c.id),
          label: c.name,
          description: c.privacy === 'private' ? 'Private community' : 'Public page',
        }))}
        value={chosenId ? String(chosenId) : ''}
        onChange={(v) => setCommunityId(Number(v))}
      />
    </Screen>
  );
}

export default function ComposeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ edit?: string; space?: string }>();
  const editId = params.edit ? Number(params.edit) : null;
  const post = usePost(editId ?? 0);
  if (editId) {
    if (post.isError) {
      return (
        <Screen edges={['top']}>
          <ScreenHeader title="Edit post" onBack={() => router.back()} />
          <ErrorState message={userMessage(post.error)} onRetry={() => void post.refetch()} />
        </Screen>
      );
    }
    if (!post.data)
      return (
        <Screen edges={['top']}>
          <ScreenHeader title="Edit post" onBack={() => router.back()} />
        </Screen>
      );
    return <Form editing={post.data} />;
  }
  return <Form editing={null} initialCommunity={params.space} />;
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  preview: { width: '100%', aspectRatio: 4 / 3, borderRadius: radii.md },
  bar: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6 },
});
