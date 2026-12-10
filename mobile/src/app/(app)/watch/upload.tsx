import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { uploadFile, UPLOAD_ABORTED, type UploadHandle } from '@/api/upload';
import { ensureFreshToken } from '@/auth/session';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { PickerSheet } from '@/components/ui/PickerSheet';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { env } from '@/config/env';
import { openSettings } from '@/features/chat/pickers';
import { formatBytes, type PickedFile } from '@/features/chat/uploadRules';
import { useCommunities } from '@/features/feed/queries';
import { pickVideo } from '@/features/watch/pickers';
import { usePublishVideo } from '@/features/watch/queries';
import {
  UPLOAD_TIMEOUT_MS,
  uploadTargets,
  validateVideoFile,
  validateVideoForm,
  VIDEO_DESCRIPTION_MAX,
  VIDEO_TITLE_MAX,
} from '@/features/watch/watchLogic';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

type Upload = {
  file: PickedFile;
  progress: number;
  remoteUrl: string | null;
  error: string | null;
};

const VISIBILITY = [
  { value: 'public', label: 'Public' },
  { value: 'only_me', label: 'Only me' },
] as const;

const titleFromName = (name: string): string =>
  name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, VIDEO_TITLE_MAX);

export default function UploadScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const preset = useLocalSearchParams<{ channel?: string }>().channel;
  const communities = useCommunities();
  const publish = usePublishVideo();
  const targets = uploadTargets(communities.data ?? []);
  const [chosenId, setChosenId] = useState<number | null>(null);
  const channel = targets.find((c) => c.id === chosenId) ?? targets.find((c) => c.slug === preset) ?? targets[0];
  const [pickerOpen, setPickerOpen] = useState(false);
  const [upload, setUpload] = useState<Upload | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [audience, setAudience] = useState<'public' | 'only_me'>('public');
  const [touched, setTouched] = useState(false);
  const handle = useRef<UploadHandle | null>(null);

  // Leaving the screen stops an upload that is still running.
  useEffect(() => () => handle.current?.cancel(), []);

  const start = async (file: PickedFile) => {
    handle.current?.cancel();
    setUpload({ file, progress: 0, remoteUrl: null, error: null });
    const h = uploadFile({
      url: `${env.apiUrl}/api/feed/upload-media`,
      token: await ensureFreshToken(),
      file: { uri: file.uri, name: file.name, mimeType: file.mimeType ?? 'video/mp4' },
      timeoutMs: UPLOAD_TIMEOUT_MS,
      onProgress: (p) => setUpload((u) => (u && u.file === file ? { ...u, progress: p } : u)),
    });
    handle.current = h;
    h.promise
      .then((res) => {
        const url = (res as { video_url?: string }).video_url || null;
        setUpload((u) =>
          u && u.file === file
            ? url
              ? { ...u, progress: 1, remoteUrl: url }
              : { ...u, error: 'The server did not return a video. Try another file.' }
            : u,
        );
      })
      .catch((e: unknown) => {
        if (e && typeof e === 'object' && 'code' in e && e.code === UPLOAD_ABORTED) return;
        setUpload((u) => (u && u.file === file ? { ...u, error: userMessage(e) } : u));
      });
  };

  const choose = async () => {
    const res = await pickVideo();
    if (res.status === 'denied') {
      toast.show(res.message, 'error');
      openSettings();
      return;
    }
    if (res.status !== 'picked') return;
    const check = validateVideoFile(res.file);
    if (!check.ok) {
      toast.show(check.message, 'error');
      return;
    }
    setWarning(check.warning);
    if (!title.trim()) setTitle(titleFromName(res.file.name));
    void start(res.file);
  };

  const remove = () => {
    handle.current?.cancel();
    setUpload(null);
    setWarning(null);
  };

  const uploading = !!upload && !upload.remoteUrl && !upload.error;
  const problem = validateVideoForm({
    communityId: channel?.id ?? null,
    title,
    description,
    uploading,
    uploaded: !!upload?.remoteUrl,
  });

  const submit = () => {
    setTouched(true);
    if (problem || !channel || !upload?.remoteUrl) return;
    publish.mutate(
      {
        communityId: channel.id,
        title: title.trim(),
        content: description.trim() || null,
        imageUrl: null,
        videoUrl: upload.remoteUrl,
        audience,
        feeling: null,
        location: null,
      },
      {
        onSuccess: (post) => {
          toast.show('Video published', 'success');
          router.replace({ pathname: '/watch/[id]', params: { id: String(post.id) } });
        },
        onError: (e) => toast.show(userMessage(e), 'error'),
      },
    );
  };

  const status = !upload
    ? null
    : upload.error
      ? upload.error
      : upload.remoteUrl
        ? 'Uploaded and processed'
        : upload.progress >= 1
          ? 'Processing on the server. Large videos can take a few minutes.'
          : `Uploading ${Math.round(upload.progress * 100)}%`;

  return (
    <Screen edges={['top', 'bottom']} keyboard>
      <ScreenHeader title="Upload video" onBack={() => router.back()} />
      {communities.isSuccess && targets.length === 0 ? (
        <EmptyState
          icon="video"
          title="You have no channel to upload to"
          message="Create a channel first. Only channel admins can upload videos."
          actionLabel="Create a channel"
          onAction={() => router.replace('/watch/create-channel')}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <ListRow
            title="Channel"
            subtitle={channel?.name ?? 'Loading…'}
            chevron={targets.length > 1}
            onPress={targets.length > 1 ? () => setPickerOpen(true) : undefined}
          />

          {upload ? (
            <View style={[styles.file, { backgroundColor: colors.neutralTint }]}>
              <Text weight="semibold" numberOfLines={1}>
                {upload.file.name}
              </Text>
              {upload.file.size !== null ? (
                <Text variant="caption" tone="muted">
                  {formatBytes(upload.file.size)}
                </Text>
              ) : null}
              <View
                style={[styles.track, { backgroundColor: colors.line }]}
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: 100, now: Math.round(upload.progress * 100) }}
              >
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${Math.round(upload.progress * 100)}%`,
                      backgroundColor: upload.error ? colors.danger : colors.primary,
                    },
                  ]}
                />
              </View>
              <Text variant="footnote" tone={upload.error ? 'danger' : 'muted'}>
                {status}
              </Text>
              <View style={styles.row}>
                {upload.error ? (
                  <Button label="Retry" size="sm" onPress={() => void start(upload.file)} />
                ) : null}
                <Button
                  label={uploading ? 'Cancel upload' : 'Remove'}
                  size="sm"
                  variant="secondary"
                  onPress={remove}
                />
              </View>
              {warning ? (
                <Text variant="caption" tone="muted">
                  {warning}
                </Text>
              ) : null}
            </View>
          ) : (
            <Button label="Choose a video" icon="video" variant="secondary" onPress={() => void choose()} />
          )}

          <TextField
            label="Title"
            value={title}
            onChangeText={setTitle}
            maxLength={VIDEO_TITLE_MAX}
            error={touched && title.trim().length === 0 ? 'Add a title.' : undefined}
          />
          <TextField
            label="Description (optional)"
            value={description}
            onChangeText={setDescription}
            maxLength={VIDEO_DESCRIPTION_MAX}
            multiline
          />
          <View style={styles.vis}>
            <Text variant="footnote" tone="muted" weight="semibold">
              Visibility
            </Text>
            <SegmentedControl segments={VISIBILITY} value={audience} onChange={setAudience} />
          </View>
          {touched && problem ? (
            <Text variant="footnote" tone="danger">
              {problem}
            </Text>
          ) : null}
          <Text variant="caption" tone="muted">
            Videos are processed on the server while you wait. MP4 up to 250 MB is accepted; keep files under
            100 MB for the most reliable result.
          </Text>
          <Button label="Publish" loading={publish.isPending} onPress={submit} disabled={uploading} />
        </ScrollView>
      )}
      <PickerSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Upload to"
        options={targets.map((c) => ({ value: String(c.id), label: c.name }))}
        value={String(channel?.id ?? '')}
        onChange={(v) => setChosenId(Number(v))}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: spacing.md, gap: spacing.md },
  file: { padding: spacing.md, borderRadius: radii.md, gap: spacing.xs },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', marginVertical: spacing.xs },
  fill: { height: 6 },
  row: { flexDirection: 'row', gap: spacing.sm },
  vis: { gap: spacing.xs },
});
