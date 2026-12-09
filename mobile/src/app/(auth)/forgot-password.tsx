import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useForm } from 'react-hook-form';

import { userMessage } from '@/api/errors';
import { authApi } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { AuthScaffold } from '@/features/auth/AuthScaffold';
import { FormError } from '@/features/auth/FormError';
import { FormField } from '@/features/auth/FormField';
import {
  OTP_LENGTH,
  PASSWORD_MAX,
  resetRequestSchema,
  resetSchema,
  type ResetRequestValues,
  type ResetValues,
} from '@/features/auth/schemas';
import { applyApiError } from '@/features/auth/useFormErrors';
import { spacing } from '@/theme/tokens';

const RESEND_COOLDOWN_S = 60;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const toast = useToast();
  const [identifier, setIdentifier] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);

  const request = useForm<ResetRequestValues>({
    resolver: zodResolver(resetRequestSchema),
    defaultValues: { identifier: '' },
  });
  const reset = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { code: '', newPassword: '' },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function sendCode(target: string) {
    setFormError(null);
    try {
      await authApi.requestResetCode(target);
      setIdentifier(target);
      setCooldown(RESEND_COOLDOWN_S);
    } catch (e) {
      setFormError(userMessage(e));
    }
  }

  const onRequest = request.handleSubmit((v) => sendCode(v.identifier));

  const onReset = reset.handleSubmit(async (values) => {
    if (!identifier) return;
    setFormError(null);
    try {
      const session = await authApi.resetPassword(identifier, values.code, values.newPassword);
      toast.show('Password updated', 'success');
      await useSessionStore.getState().signIn(session.accessToken, session.user);
    } catch (e) {
      // Wrong code / expired code come back as a plain 400 message with no field attached.
      setFormError(applyApiError(e, reset.setError, ['code', 'newPassword']));
    }
  });

  if (identifier === null) {
    return (
      <AuthScaffold
        title="Reset your password"
        subtitle="Enter your email or username and we will email you a 6-digit code."
        onBack={() => router.back()}
      >
        <View style={styles.form}>
          <FormError message={formError} />
          <FormField
            control={request.control}
            name="identifier"
            label="Email or username"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            returnKeyType="send"
            onSubmitEditing={() => void onRequest()}
          />
          <Button
            label="Send code"
            size="lg"
            fullWidth
            loading={request.formState.isSubmitting}
            onPress={() => void onRequest()}
          />
        </View>
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold
      title="Enter your code"
      subtitle="If an account matches, a code was emailed. It expires in 10 minutes and allows 5 attempts."
      onBack={() => setIdentifier(null)}
    >
      <View style={styles.form}>
        <FormError message={formError} />
        <FormField
          control={reset.control}
          name="code"
          label="6-digit code"
          keyboardType="number-pad"
          maxLength={OTP_LENGTH}
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          returnKeyType="next"
        />
        <FormField
          control={reset.control}
          name="newPassword"
          label="New password"
          password
          maxLength={PASSWORD_MAX}
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={() => void onReset()}
        />
        <Button
          label="Update password"
          size="lg"
          fullWidth
          loading={reset.formState.isSubmitting}
          onPress={() => void onReset()}
        />
        <Button
          label={cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          variant="ghost"
          disabled={cooldown > 0}
          onPress={() => void sendCode(identifier)}
          style={styles.center}
        />
        <Text variant="caption" tone="muted" style={styles.centerText}>
          A new code can be requested once every 60 seconds.
        </Text>
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  center: { alignSelf: 'center' },
  centerText: { textAlign: 'center' },
});
