import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { userMessage } from '@/api/errors';
import type { Post } from '@/api/types/feed';
import { useSessionStore } from '@/auth/sessionStore';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextField } from '@/components/ui/TextField';
import { useEditVideo, useVideo } from '@/features/watch/queries';
import { canEditVideo, VIDEO_DESCRIPTION_MAX, VIDEO_TITLE_MAX } from '@/features/watch/watchLogic';
import { spacing } from '@/theme/tokens';

function Form({ video }: { video: Post }) {
  const router = useRouter();
  const edit = useEditVideo();
  const [title, setTitle] = useState(video.title);
  const [description, setDescription] = useState(video.content ?? '');
  const invalid = title.trim().length === 0;
  const unchanged = title.trim() === video.title && description === (video.content ?? '');
  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <TextField
        label="Title"
        value={title}
        onChangeText={setTitle}
        maxLength={VIDEO_TITLE_MAX}
        error={invalid ? 'Add a title.' : undefined}
      />
      <TextField
        label="Description"
        value={description}
        onChangeText={setDescription}
        maxLength={VIDEO_DESCRIPTION_MAX}
        multiline
      />
      <Button
        label="Save"
        loading={edit.isPending}
        disabled={invalid || unchanged}
        onPress={() =>
          edit.mutate(
            { id: video.id, title: title.trim(), content: description },
            { onSuccess: () => router.back() },
          )
        }
      />
    </ScrollView>
  );
}

export default function EditVideoScreen() {
  const router = useRouter();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const meId = useSessionStore((s) => s.user?.id);
  const video = useVideo(id);
  return (
    <Screen edges={['top', 'bottom']} keyboard>
      <ScreenHeader title="Edit video" onBack={() => router.back()} />
      {video.isError ? (
        <ErrorState message={userMessage(video.error)} onRetry={() => void video.refetch()} />
      ) : video.isPending ? (
        <Skeleton height={120} style={styles.body} />
      ) : !canEditVideo(video.data, meId) ? (
        <ErrorState title="Not allowed" message="Only the person who uploaded a video can edit it." />
      ) : (
        <Form video={video.data} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { padding: spacing.md, gap: spacing.md } });
