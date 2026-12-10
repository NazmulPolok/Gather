import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import { socialApi } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ListRow } from '@/components/ui/ListRow';
import { PickerSheet } from '@/components/ui/PickerSheet';
import { Text } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import {
  getPushState,
  registerPushToken,
  requestPushPermission,
  type PushState,
} from '@/features/push/pushToken';
import { signOutUser } from '@/features/push/signOut';
import { legal } from '@/config/legal';
import { useSettings } from '@/features/social/queries';
import { useThemePreference, type ThemePreference } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

const THEMES = [
  { value: 'system', label: 'System default' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

const PUSH_COPY: Record<PushState, string> = {
  unsupported: 'Not available on this device (needs a real phone)',
  'not-configured': 'Not set up yet (build is missing its push project id)',
  undetermined: 'Off. Tap to turn on',
  denied: 'Blocked in system settings. Tap to open Settings',
  granted: 'On',
};

function Section({ title }: { title: string }) {
  return (
    <Text variant="caption" tone="muted" weight="semibold" style={styles.section}>
      {title.toUpperCase()}
    </Text>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const { preference, setPreference } = useThemePreference();
  const settings = useSettings();
  const [themeOpen, setThemeOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [othersOpen, setOthersOpen] = useState(false);
  const [push, setPush] = useState<PushState>('unsupported');

  useEffect(() => {
    void getPushState().then(setPush);
  }, []);

  const save = async (patch: Parameters<typeof socialApi.updateSettings>[0]) => {
    try {
      const next = await socialApi.updateSettings(patch);
      queryClient.setQueryData(queryKeys.settings, next);
    } catch (e) {
      toast.show(userMessage(e), 'error');
    }
  };

  const pushPress = async () => {
    if (push === 'denied') return void Linking.openSettings();
    if (push === 'undetermined') {
      const state = await requestPushPermission();
      setPush(state);
      if (state === 'granted') await registerPushToken().catch(() => undefined);
    }
  };

  const signOutOthers = async () => {
    setOthersOpen(false);
    try {
      const fresh = await socialApi.logoutOthers();
      await useSessionStore.getState().replaceToken(fresh.accessToken);
      toast.show('Signed out of all other devices', 'success');
    } catch (e) {
      toast.show(userMessage(e), 'error');
    }
  };

  const s = settings.data;
  return (
    <Screen edges={['top']}>
      <ScreenHeader title="Settings" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Section title="Appearance" />
        <ListRow
          title="Theme"
          subtitle={THEMES.find((t) => t.value === preference)?.label}
          chevron
          onPress={() => setThemeOpen(true)}
        />

        <Section title="Notifications" />
        <ListRow
          title="Push notifications"
          subtitle={PUSH_COPY[push]}
          chevron={push === 'denied' || push === 'undetermined'}
          onPress={() => void pushPress()}
        />
        <ListRow
          title="Show message previews"
          subtitle="When off, notifications only say there is a new message"
          trailing={
            <Switch
              value={s?.notificationPreviews ?? true}
              disabled={!s}
              onValueChange={(v) => void save({ notificationPreviews: v })}
              accessibilityLabel="Show message previews in notifications"
            />
          }
        />
        <ListRow
          title="Notification sounds"
          trailing={
            <Switch
              value={s?.soundEnabled ?? true}
              disabled={!s}
              onValueChange={(v) => void save({ soundEnabled: v })}
              accessibilityLabel="Notification sounds"
            />
          }
        />

        <Section title="Security" />
        <ListRow title="This device" subtitle="Signed in as this device" />
        <ListRow
          title="Sign out of all other devices"
          subtitle="Keeps you signed in here"
          chevron
          onPress={() => setOthersOpen(true)}
        />
        <ListRow title="Two-factor authentication" subtitle="Not available yet" disabled />
        <ListRow title="Blocked users" chevron onPress={() => router.push('/settings/blocked')} />

        <Section title="About" />
        <ListRow title="Version" subtitle={Constants.expoConfig?.version ?? '1.0.0'} />
        {legal.privacyUrl || legal.termsUrl || legal.supportEmail ? (
          <>
            {legal.privacyUrl ? (
              <ListRow
                title="Privacy Policy"
                chevron
                onPress={() => void Linking.openURL(legal.privacyUrl!)}
              />
            ) : null}
            {legal.termsUrl ? (
              <ListRow
                title="Terms of Service"
                chevron
                onPress={() => void Linking.openURL(legal.termsUrl!)}
              />
            ) : null}
            {legal.supportEmail ? (
              <ListRow
                title="Contact support"
                subtitle={legal.supportEmail}
                chevron
                onPress={() => void Linking.openURL(`mailto:${legal.supportEmail}`)}
              />
            ) : null}
          </>
        ) : (
          <ListRow title="Terms and Privacy" subtitle="Links are added before release" disabled />
        )}

        <Section title="Account" />
        <ListRow title={`Signed in as @${user?.username ?? ''}`} />
        <ListRow title="Sign out" onPress={() => setSignOutOpen(true)} />
        <ListRow
          title="Delete account"
          destructive
          chevron
          onPress={() => router.push('/settings/delete-account')}
        />
        <View style={styles.pad} />
      </ScrollView>

      <PickerSheet
        visible={themeOpen}
        onClose={() => setThemeOpen(false)}
        title="Theme"
        options={THEMES}
        value={preference}
        onChange={(v) => setPreference(v as ThemePreference)}
      />
      <ConfirmSheet
        visible={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        title="Sign out?"
        message="You will need to sign in again to use Gather on this device."
        confirmLabel="Sign out"
        destructive
        onConfirm={() => {
          setSignOutOpen(false);
          void signOutUser();
        }}
      />
      <ConfirmSheet
        visible={othersOpen}
        onClose={() => setOthersOpen(false)}
        title="Sign out of other devices?"
        message="Every other phone and browser signed in to your account will need to sign in again."
        confirmLabel="Sign out others"
        destructive
        onConfirm={() => void signOutOthers()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.huge },
  section: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xs },
  pad: { height: spacing.xl },
});
