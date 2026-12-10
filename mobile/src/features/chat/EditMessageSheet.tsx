import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Message } from '@/api/types/chat';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { spacing } from '@/theme/tokens';

import { EDIT_BODY_MAX, EDIT_WINDOW_MINUTES, validateEdit } from './editRules';

/** Edit the text of one of your own messages. `onSave` resolves when the server accepted the change. */
export function EditMessageSheet({
  message,
  onClose,
  onSave,
}: {
  message: Message | null;
  onClose: () => void;
  onSave: (message: Message, body: string) => Promise<boolean>;
}) {
  return (
    <Sheet visible={!!message} onClose={onClose} title="Edit message">
      {message ? (
        <EditForm key={message.id} message={message} onClose={onClose} onSave={onSave} />
      ) : null}
    </Sheet>
  );
}

function EditForm({
  message,
  onClose,
  onSave,
}: {
  message: Message;
  onClose: () => void;
  onSave: (message: Message, body: string) => Promise<boolean>;
}) {
  const original = message.body ?? '';
  const [text, setText] = useState(original);
  const [busy, setBusy] = useState(false);
  const problem = validateEdit(original, text);

  const save = async () => {
    if (problem) return;
    setBusy(true);
    const ok = await onSave(message, text.trim());
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <View style={styles.content}>
      <TextField
        label="Message"
        value={text}
        onChangeText={setText}
        multiline
        autoFocus
        maxLength={EDIT_BODY_MAX}
        helper={`You can edit a message for ${EDIT_WINDOW_MINUTES} minutes after sending it.`}
      />
      <Button
        label="Save"
        fullWidth
        loading={busy}
        disabled={!!problem}
        onPress={() => void save()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md },
});
