import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme/tokens';

import { Button } from './Button';
import { Sheet } from './Sheet';
import { Text } from './Text';
import { TextField } from './TextField';

/** True when the typed text equals the required phrase (trimmed, case-sensitive). */
export function confirmationMatches(input: string, required: string): boolean {
  return input.trim() === required;
}

/** Confirm sheet for destructive actions. `typedConfirmation` adds a "type X to confirm" gate. */
export function ConfirmSheet({
  visible,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
  loading = false,
  typedConfirmation,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  typedConfirmation?: string;
}) {
  const [typed, setTyped] = useState('');
  const allowed = typedConfirmation === undefined || confirmationMatches(typed, typedConfirmation);

  const close = () => {
    setTyped('');
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={close} title={title}>
      <View style={styles.body}>
        <Text tone="muted">{message}</Text>
        {typedConfirmation !== undefined ? (
          <TextField
            label={`Type "${typedConfirmation}" to confirm`}
            value={typed}
            onChangeText={setTyped}
            autoCapitalize="none"
            autoCorrect={false}
          />
        ) : null}
        <View style={styles.actions}>
          <Button label="Cancel" variant="ghost" onPress={close} />
          <Button
            label={confirmLabel}
            variant={destructive ? 'destructive' : 'primary'}
            disabled={!allowed}
            loading={loading}
            onPress={onConfirm}
          />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.lg, gap: spacing.lg },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
});
