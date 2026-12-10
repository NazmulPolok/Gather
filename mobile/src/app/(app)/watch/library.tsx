import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import type { Post } from '@/api/types/feed';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextField } from '@/components/ui/TextField';
import { Icon } from '@/components/icons/Icon';
import { PlaylistSheet } from '@/features/watch/PlaylistSheet';
import {
  useClearHistory,
  useCreatePlaylist,
  useHistory,
  usePlaylists,
  useVideosById,
  useWatchLater,
} from '@/features/watch/queries';
import { VideoCard } from '@/features/watch/VideoCard';
import { historyOrder, PLAYLIST_NAME_MAX, validatePlaylistName } from '@/features/watch/watchLogic';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

type Tab = 'history' | 'later' | 'playlists';
const TABS = [
  { value: 'history', label: 'History' },
  { value: 'later', label: 'Watch later' },
  { value: 'playlists', label: 'Playlists' },
] as const;

function VideoIdList({
  ids,
  loading,
  empty,
  header,
  onAddToPlaylist,
}: {
  ids: readonly number[];
  loading: boolean;
  empty: { title: string; message: string };
  header?: React.ReactNode;
  onAddToPlaylist: (id: number) => void;
}) {
  const router = useRouter();
  const { videos, loading: loadingVideos, truncated } = useVideosById(ids);
  // Keep the order of `ids`; unavailable videos were dropped by the hook.
  const ordered = ids
    .map((id) => videos.find((v) => v.id === id))
    .filter((v): v is Post => !!v);
  const queue = ordered.map((v) => v.id);

  if (loading || (loadingVideos && ordered.length === 0)) {
    return (
      <View style={styles.pad}>
        <Skeleton height={190} />
        <Skeleton height={20} width="60%" />
      </View>
    );
  }
  return (
    <FlatList
      data={ordered}
      keyExtractor={(v) => String(v.id)}
      ListHeaderComponent={
        <View style={styles.pad}>
          {header}
          {ordered.length > 0 ? (
            <Button
              label="Play all"
              icon="play"
              onPress={() =>
                router.push({
                  pathname: '/watch/[id]',
                  params: { id: String(queue[0]), queue: queue.join(',') },
                })
              }
            />
          ) : null}
        </View>
      }
      renderItem={({ item }) => (
        <VideoCard video={item} queue={queue} onAddToPlaylist={onAddToPlaylist} />
      )}
      ListEmptyComponent={<EmptyState icon="play" title={empty.title} message={empty.message} />}
      ListFooterComponent={
        truncated ? (
          <View style={styles.pad}>
            <EmptyState icon="info" title="Showing the most recent 60" />
          </View>
        ) : undefined
      }
    />
  );
}

function NewPlaylistSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const create = useCreatePlaylist();
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);
  const error = touched ? validatePlaylistName(name) : null;
  const submit = () => {
    setTouched(true);
    if (validatePlaylistName(name)) return;
    create.mutate(name, {
      onSuccess: () => {
        setName('');
        setTouched(false);
        onClose();
      },
    });
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="New playlist">
      <View style={styles.sheet}>
        <TextField
          label="Name"
          value={name}
          onChangeText={setName}
          maxLength={PLAYLIST_NAME_MAX}
          error={error ?? undefined}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={submit}
        />
        <Button label="Create" loading={create.isPending} onPress={submit} />
      </View>
    </Sheet>
  );
}

export default function LibraryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [tab, setTab] = useState<Tab>('history');
  const [playlistFor, setPlaylistFor] = useState<number | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const history = useHistory();
  const later = useWatchLater();
  const playlists = usePlaylists();
  const clear = useClearHistory();

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="Library" onBack={() => router.back()} />
      <View style={styles.tabs}>
        <SegmentedControl segments={TABS} value={tab} onChange={setTab} />
      </View>

      {tab === 'history' ? (
        history.isError ? (
          <ErrorState message={userMessage(history.error)} onRetry={() => void history.refetch()} />
        ) : (
          <VideoIdList
            ids={historyOrder(history.data ?? [])}
            loading={history.isPending}
            empty={{ title: 'No watch history', message: 'Videos you watch show up here.' }}
            onAddToPlaylist={setPlaylistFor}
            header={
              (history.data ?? []).length > 0 ? (
                <Button
                  label="Clear watch history"
                  icon="trash"
                  variant="secondary"
                  onPress={() => setClearing(true)}
                />
              ) : null
            }
          />
        )
      ) : tab === 'later' ? (
        later.isError ? (
          <ErrorState message={userMessage(later.error)} onRetry={() => void later.refetch()} />
        ) : (
          <VideoIdList
            ids={later.data ?? []}
            loading={later.isPending}
            empty={{
              title: 'Nothing saved',
              message: 'Use "Save to Watch Later" on a video to find it here.',
            }}
            onAddToPlaylist={setPlaylistFor}
          />
        )
      ) : playlists.isError ? (
        <ErrorState message={userMessage(playlists.error)} onRetry={() => void playlists.refetch()} />
      ) : playlists.isPending ? (
        <View style={styles.pad}>
          <Skeleton height={56} />
        </View>
      ) : (
        <FlatList
          data={playlists.data}
          keyExtractor={(p) => String(p.id)}
          ListHeaderComponent={
            <View style={styles.pad}>
              <Button label="New playlist" icon="plus" onPress={() => setNewOpen(true)} />
            </View>
          }
          renderItem={({ item }) => (
            <ListRow
              title={item.name}
              subtitle={`${item.postIds.length} ${item.postIds.length === 1 ? 'video' : 'videos'}`}
              leading={<Icon name="video" size={22} color={colors.muted} />}
              chevron
              onPress={() =>
                router.push({ pathname: '/watch/playlist/[id]', params: { id: String(item.id) } })
              }
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="video"
              title="No playlists"
              message="Create a playlist to group videos."
            />
          }
        />
      )}

      <ConfirmSheet
        visible={clearing}
        onClose={() => setClearing(false)}
        title="Clear watch history?"
        message="Your watch history and resume positions are removed. This cannot be undone."
        confirmLabel="Clear"
        destructive
        loading={clear.isPending}
        onConfirm={() => clear.mutate(undefined, { onSettled: () => setClearing(false) })}
      />
      <NewPlaylistSheet visible={newOpen} onClose={() => setNewOpen(false)} />
      <PlaylistSheet postId={playlistFor} onClose={() => setPlaylistFor(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md, gap: spacing.md },
  tabs: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  sheet: { paddingHorizontal: spacing.lg, gap: spacing.md },
});
