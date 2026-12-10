import * as Crypto from 'expo-crypto';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import type { Product } from '@/api/types/shop';
import { chatApi } from '@/auth/session';
import { Icon } from '@/components/icons/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ListRow } from '@/components/ui/ListRow';
import { Sheet } from '@/components/ui/Sheet';
import { useToast } from '@/components/ui/Toast';
import { chatAvatarUri, chatTitle } from '@/features/chat/chatTitle';
import { buildProductShare } from '@/features/chat/productMarker';
import { useGroups } from '@/features/chat/queries';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

/** Sends the web-compatible product marker as an ordinary text message to the chosen chats. */
export function ShareProductSheet({
  product,
  onClose,
}: {
  product: Product | null;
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
    if (!product || selected.length === 0) return;
    setBusy(true);
    const body = buildProductShare(product);
    let sent = 0;
    let failed = 0;
    for (const groupId of selected) {
      try {
        await chatApi.sendMessage(groupId, { clientMsgId: Crypto.randomUUID(), body });
        sent += 1;
      } catch {
        failed += 1;
      }
    }
    setBusy(false);
    if (sent > 0) {
      toast.show(
        failed > 0
          ? `Shared to ${sent} ${sent === 1 ? 'chat' : 'chats'}. ${failed} failed.`
          : `Shared to ${sent} ${sent === 1 ? 'chat' : 'chats'}`,
        failed > 0 ? 'error' : 'success',
      );
      close();
    } else {
      toast.show(userMessage(new Error('Could not share this product.')), 'error');
    }
  };

  return (
    <Sheet visible={!!product} onClose={close} title="Share to chat">
      <ScrollView style={styles.list}>
        {targets.map((g) => (
          <ListRow
            key={g.id}
            title={chatTitle(g)}
            leading={<Avatar name={chatTitle(g)} uri={chatAvatarUri(g)} size={40} />}
            trailing={
              selected.includes(g.id) ? <Icon name="check-circle" color={colors.primary} /> : undefined
            }
            onPress={() => toggle(g.id)}
          />
        ))}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={selected.length ? `Share to ${selected.length}` : 'Select chats'}
          fullWidth
          disabled={selected.length === 0}
          loading={busy}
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
