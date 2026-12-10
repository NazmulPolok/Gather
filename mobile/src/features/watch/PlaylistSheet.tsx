import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { Button } from '@/components/ui/Button';
import { ListRow } from '@/components/ui/ListRow';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { useCreatePlaylist, usePlaylists, useTogglePlaylistItem } from './queries';
import { isInPlaylist, PLAYLIST_NAME_MAX, validatePlaylistName } from './watchLogic';

/** "Save to" sheet: a checkbox row per playlist, plus inline creation. */
export function PlaylistSheet({
  postId,
  onClose,
}: {
  /** Null keeps the sheet closed. */
  postId: number | null;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const playlists = usePlaylists();
  const toggle = useTogglePlaylistItem();
  const create = useCreatePlaylist();
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);
  const error = touched ? validatePlaylistName(name) : null;

  const submit = () => {
    setTouched(true);
    if (postId === null || validatePlaylistName(name)) return;
    create.mutate(name, {
      onSuccess: (created) => {
        setName('');
        setTouched(false);
        toggle.mutate({ playlistId: created.id, postId });
      },
    });
  };

  return (
    <Sheet visible={postId !== null} onClose={onClose} title="Save to playlist">
      <View style={styles.body}>
        {playlists.isPending ? (
          <Text tone="muted">Loading playlists…</Text>
        ) : playlists.isError ? (
          <Button label="Retry" variant="secondary" onPress={() => void playlists.refetch()} />
        ) : (playlists.data ?? []).length === 0 ? (
          <Text tone="muted">You have no playlists yet. Create one below.</Text>
        ) : (
          (playlists.data ?? []).map((p) => {
            const checked = postId !== null && isInPlaylist(p, postId);
            return (
              <View
                key={p.id}
                accessible
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                accessibilityLabel={`${p.name}, ${p.postIds.length} videos`}
              >
                <ListRow
                  title={p.name}
                  subtitle={`${p.postIds.length} ${p.postIds.length === 1 ? 'video' : 'videos'}`}
                  onPress={() => postId !== null && toggle.mutate({ playlistId: p.id, postId })}
                  trailing={
                    <Icon
                      name={checked ? 'check-circle' : 'plus'}
                      size={22}
                      color={checked ? colors.primary : colors.muted}
                    />
                  }
                />
              </View>
            );
          })
        )}
        <TextField
          label="New playlist"
          value={name}
          onChangeText={setName}
          maxLength={PLAYLIST_NAME_MAX}
          error={error ?? undefined}
          returnKeyType="done"
          onSubmitEditing={submit}
        />
        <Button
          label="Create and add"
          icon="plus"
          loading={create.isPending}
          onPress={submit}
          disabled={name.trim().length === 0}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ body: { paddingHorizontal: spacing.lg, gap: spacing.md } });
