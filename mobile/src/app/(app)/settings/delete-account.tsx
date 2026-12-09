import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { isApiError, userMessage } from '@/api/errors';
import { signOutAndClear, socialApi } from '@/auth/session';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { confirmationMatches } from '@/components/ui/ConfirmSheet';
import { spacing } from '@/theme/tokens';

const PHRASE = 'DELETE';

export default function DeleteAccountScreen() {
  const router = useRouter();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const ready = password.length > 0 && confirmationMatches(typed, PHRASE);

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await socialApi.deleteAccount(password);
      toast.show('Your account was deleted.', 'success');
      await signOutAndClear();
    } catch (e) {
      setError(
        isApiError(e) && e.status === 403 ? 'That password is not correct.' : userMessage(e),
      );
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top']} keyboard>
      <ScreenHeader title="Delete account" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text weight="semibold">This permanently deletes your account.</Text>
        <Text tone="muted">
          Your profile, friends, group memberships, notifications and settings are removed and you
          will be signed out everywhere. Groups you own go to another member, or are deleted if you
          are the only one in them. Messages and posts you wrote stay for other people, shown as
          &ldquo;Deleted user&rdquo;. This cannot be undone.
        </Text>
        <TextField
          label="Your password"
          value={password}
          onChangeText={setPassword}
          password
          autoComplete="current-password"
          error={error}
        />
        <TextField
          label={`Type ${PHRASE} to confirm`}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <Button
          label="Delete my account"
          variant="destructive"
          fullWidth
          loading={busy}
          disabled={!ready}
          onPress={() => void submit()}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { padding: spacing.lg, gap: spacing.lg } });
