import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import { uploadFile } from '@/api/upload';
import { authApi, ensureFreshToken, socialApi } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { env } from '@/config/env';
import { AVATAR_PRESETS } from '@/features/chat/emoji/avatarPresets';
import { openSettings, pickFromLibrary } from '@/features/chat/pickers';
import { MAX_IMAGE_BYTES } from '@/features/chat/uploadRules';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

const NICKNAME_MAX = 64;

export default function EditProfileScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const [nickname, setNickname] = useState(user?.nickname ?? '');
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  const name = `${user.firstName} ${user.lastName}`.trim();

  const refreshMe = async () => {
    useSessionStore.getState().setUser(await authApi.me());
    void queryClient.invalidateQueries({ queryKey: queryKeys.profile(user.username) });
  };

  const run = async (work: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await work();
      await refreshMe();
      if (done) toast.show(done, 'success');
    } catch (e) {
      toast.show(userMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const upload = async () => {
    const result = await pickFromLibrary();
    if (result.status === 'denied') {
      toast.show(result.message, 'error');
      openSettings();
      return;
    }
    const file = result.status === 'picked' ? result.files[0] : undefined;
    if (!file) return;
    if (file.size !== null && file.size > MAX_IMAGE_BYTES) {
      toast.show('That photo is too large. The limit is 15 MB.', 'error');
      return;
    }
    await run(async () => {
      const handle = uploadFile({
        url: `${env.apiUrl}/api/auth/avatar`,
        token: await ensureFreshToken(),
        file: { uri: file.uri, name: file.name, mimeType: file.mimeType ?? 'image/jpeg' },
      });
      await handle.promise;
    }, 'Profile photo updated');
  };

  return (
    <Screen edges={['top']} keyboard>
      <ScreenHeader title="Edit profile" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.center}>
          <Avatar name={name} uri={user.avatarUrl} size={96} />
          <View style={styles.row}>
            <Button
              label="Upload photo"
              size="sm"
              variant="secondary"
              disabled={busy}
              onPress={() => void upload()}
            />
            <Button
              label="Remove"
              size="sm"
              variant="ghost"
              disabled={busy || !user.avatarUrl}
              onPress={() => void run(() => socialApi.removeAvatar(), 'Photo removed')}
            />
          </View>
        </View>

        <Text weight="semibold">Or pick an avatar</Text>
        <View style={styles.grid}>
          {AVATAR_PRESETS.map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={`${p.label} avatar`}
              accessibilityState={{ selected: user.avatarUrl === p.id }}
              disabled={busy}
              onPress={() =>
                void run(() => socialApi.updateProfile({ avatarUrl: p.id }), 'Avatar updated')
              }
              style={[
                styles.preset,
                { borderColor: user.avatarUrl === p.id ? colors.primary : colors.line },
              ]}
            >
              <Avatar name={p.label} uri={p.id} size={48} />
            </Pressable>
          ))}
        </View>

        <TextField
          label="Nickname"
          helper="Shown next to your name. Your name and username can't be changed here yet."
          value={nickname}
          onChangeText={setNickname}
          maxLength={NICKNAME_MAX}
        />
        <Button
          label="Save"
          fullWidth
          loading={busy}
          disabled={nickname.trim() === (user.nickname ?? '')}
          onPress={() =>
            void run(
              () => socialApi.updateProfile({ nickname: nickname.trim() || null }),
              'Profile saved',
            )
          }
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg },
  center: { alignItems: 'center', gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  preset: { borderWidth: 2, borderRadius: radii.pill, padding: 2 },
});
