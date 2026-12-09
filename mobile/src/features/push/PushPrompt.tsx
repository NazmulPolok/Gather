import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

import {
  dismissPrompt,
  getPushState,
  promptDismissed,
  registerPushToken,
  requestPushPermission,
} from './pushToken';

/** Shown in the inbox, in context, only while permission was never asked. Never at first launch. */
export function PushPrompt() {
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);
  const [explain, setExplain] = useState(false);

  useEffect(() => {
    let live = true;
    void getPushState().then((s) => {
      if (live && s === 'undetermined' && !promptDismissed()) setVisible(true);
    });
    return () => {
      live = false;
    };
  }, []);

  if (!visible) return null;
  return (
    <>
      <View style={[styles.card, { backgroundColor: colors.tint, borderColor: colors.tintBorder }]}>
        <Icon name="bell" color={colors.activeText} />
        <View style={styles.flex}>
          <Text weight="semibold">Get notified about new messages</Text>
          <Text variant="footnote" tone="muted">
            Turn on notifications so you don&apos;t miss replies.
          </Text>
        </View>
        <Button label="Turn on" size="sm" onPress={() => setExplain(true)} />
        <Button
          label="Not now"
          size="sm"
          variant="ghost"
          onPress={() => {
            dismissPrompt();
            setVisible(false);
          }}
        />
      </View>
      <Sheet visible={explain} onClose={() => setExplain(false)} title="Allow notifications?">
        <View style={styles.sheet}>
          <Text tone="muted">
            Gather sends a notification for new messages, friend requests and group join requests.
            You can mute any chat, hide message previews, or turn notifications off in your phone&apos;s
            settings at any time.
          </Text>
          <Button
            label="Continue"
            fullWidth
            onPress={() => {
              setExplain(false);
              setVisible(false);
              void requestPushPermission().then(() => registerPushToken().catch(() => undefined));
            }}
          />
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 140 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderRadius: radii.lg,
  },
  sheet: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.lg },
});
