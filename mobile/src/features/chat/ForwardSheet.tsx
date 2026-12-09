import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import type { Message } from '@/api/types/chat';
import { chatApi } from '@/auth/session';
import { Icon } from '@/components/icons/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ListRow } from '@/components/ui/ListRow';
import { Sheet } from '@/components/ui/Sheet';
import { useToast } from '@/components/ui/Toast';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { chatAvatarUri, chatTitle } from './chatTitle';
import { forwardSummary } from './forward';
import { useGroups } from './queries';

/** Multi-select forward. Reports exactly how many chats received the message and how many were skipped. */
export function ForwardSheet({
  message,
  onClose,
}: {
  message: Message | null;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const groups = useGroups();
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const targets = (groups.data ?? []).filter((g) => !g.isArchived);

  const toggle = (id: number) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const close = () => {
    setSelected([]);
    onClose();
  };

  const send = async () => {
    if (!message || selected.length === 0) return;
    setBusy(true);
    try {
      const result = await chatApi.forward(message.groupId, message.id, selected);
      toast.show(
        forwardSummary(result, selected.length),
        result.forwardedCount > 0 ? 'success' : 'error',
      );
      close();
    } catch (e) {
      toast.show(userMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={!!message} onClose={close} title="Forward to">
      <ScrollView style={styles.list}>
        {targets.map((g) => (
          <ListRow
            key={g.id}
            title={chatTitle(g)}
            leading={<Avatar name={chatTitle(g)} uri={chatAvatarUri(g)} size={40} />}
            trailing={
              selected.includes(g.id) ? (
                <Icon name="check-circle" color={colors.primary} />
              ) : undefined
            }
            onPress={() => toggle(g.id)}
          />
        ))}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={selected.length ? `Forward to ${selected.length}` : 'Select chats'}
          fullWidth
          loading={busy}
          disabled={selected.length === 0}
          onPress={() => void send()}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: 360 },
  footer: { padding: spacing.lg },
});
