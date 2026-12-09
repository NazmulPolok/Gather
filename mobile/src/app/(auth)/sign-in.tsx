import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useForm } from 'react-hook-form';

import { authApi } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import type { TextFieldHandle } from '@/components/ui/TextField';
import { AuthScaffold } from '@/features/auth/AuthScaffold';
import { FormError } from '@/features/auth/FormError';
import { FormField } from '@/features/auth/FormField';
import { signInSchema, type SignInValues } from '@/features/auth/schemas';
import { applyApiError } from '@/features/auth/useFormErrors';
import { spacing } from '@/theme/tokens';

export default function SignInScreen() {
  const router = useRouter();
  const passwordRef = useRef<TextFieldHandle>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const session = await authApi.signIn(values.email, values.password);
      await useSessionStore.getState().signIn(session.accessToken, session.user);
    } catch (e) {
      setFormError(applyApiError(e, setError, ['email', 'password']));
    }
  });

  return (
    <AuthScaffold title="Welcome back" subtitle="Sign in to continue to Gather.">
      <View style={styles.form}>
        <FormError message={formError} />
        <FormField
          control={control}
          name="email"
          label="Email"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          submitBehavior="submit"
        />
        <FormField
          control={control}
          name="password"
          label="Password"
          password
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          inputRef={passwordRef}
          onSubmitEditing={() => void onSubmit()}
        />
        <Button
          label="Sign in"
          size="lg"
          fullWidth
          loading={formState.isSubmitting}
          onPress={() => void onSubmit()}
        />
        <Button
          label="Forgot password?"
          variant="ghost"
          onPress={() => router.push('/forgot-password')}
          style={styles.center}
        />
      </View>
      <View style={styles.footer}>
        <Text tone="muted">New to Gather?</Text>
        <Button
          label="Create an account"
          variant="secondary"
          fullWidth
          onPress={() => router.push('/sign-up')}
        />
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  center: { alignSelf: 'center' },
  footer: { gap: spacing.sm, alignItems: 'center' },
});
