import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { PlaylistSheet } from '@/features/watch/PlaylistSheet';
import {
  useDeletePlaylist,
  usePlaylists,
  useTogglePlaylistItem,
  useVideosById,
} from '@/features/watch/queries';
import { VideoCard } from '@/features/watch/VideoCard';
import { spacing } from '@/theme/tokens';

export default function PlaylistScreen() {
  const router = useRouter();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const playlists = usePlaylists();
  const playlist = playlists.data?.find((p) => p.id === id);
  const { videos, loading } = useVideosById(playlist?.postIds ?? []);
  const toggle = useTogglePlaylistItem();
  const remove = useDeletePlaylist();
  const [deleting, setDeleting] = useState(false);
  const [playlistFor, setPlaylistFor] = useState<number | null>(null);

  // The server keeps playlists in the order videos were added; there is no reorder endpoint.
  const ordered = (playlist?.postIds ?? [])
    .map((pid) => videos.find((v) => v.id === pid))
    .filter((v) => !!v);
  const queue = ordered.map((v) => v?.id ?? 0).filter((n) => n > 0);

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        title={playlist?.name ?? 'Playlist'}
        onBack={() => router.back()}
        trailing={
          playlist ? (
            <IconButton
              icon="trash"
              label="Delete playlist"
              tone="danger"
              onPress={() => setDeleting(true)}
            />
          ) : null
        }
      />
      {playlists.isPending ? (
        <View style={styles.pad}>
          <Skeleton height={190} />
        </View>
      ) : !playlist ? (
        <ErrorState title="Playlist not found" message="It may have been deleted." onRetry={() => router.back()} />
      ) : (
        <FlatList
          data={ordered}
          keyExtractor={(v) => String(v?.id)}
          ListHeaderComponent={
            <View style={styles.pad}>
              <Text variant="footnote" tone="muted">
                {playlist.postIds.length} {playlist.postIds.length === 1 ? 'video' : 'videos'}
              </Text>
              {queue.length > 0 ? (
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
          renderItem={({ item }) =>
            item ? (
              <VideoCard
                video={item}
                queue={queue}
                onAddToPlaylist={setPlaylistFor}
                extraActions={[
                  {
                    key: 'remove',
                    label: 'Remove from this playlist',
                    icon: 'trash',
                    destructive: true,
                    onPress: () => toggle.mutate({ playlistId: playlist.id, postId: item.id }),
                  },
                ]}
              />
            ) : null
          }
          ListEmptyComponent={
            loading ? (
              <View style={styles.pad}>
                <Skeleton height={190} />
              </View>
            ) : (
              <EmptyState
                icon="video"
                title="This playlist is empty"
                message='Use "Add to playlist" on any video.'
              />
            )
          }
        />
      )}
      <ConfirmSheet
        visible={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this playlist?"
        message="The videos stay where they are; only the playlist is removed."
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() =>
          remove.mutate(id, {
            onSuccess: () => {
              setDeleting(false);
              router.back();
            },
          })
        }
      />
      <PlaylistSheet postId={playlistFor} onClose={() => setPlaylistFor(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({ pad: { padding: spacing.md, gap: spacing.md } });
