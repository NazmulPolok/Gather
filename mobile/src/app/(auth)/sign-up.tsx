import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useForm, useWatch } from 'react-hook-form';

import { authApi } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import type { TextFieldHandle } from '@/components/ui/TextField';
import { AuthScaffold } from '@/features/auth/AuthScaffold';
import { FormError } from '@/features/auth/FormError';
import { FormField } from '@/features/auth/FormField';
import {
  NAME_MAX,
  passwordStrength,
  signUpSchema,
  USERNAME_MAX,
  type SignUpValues,
} from '@/features/auth/schemas';
import { applyApiError } from '@/features/auth/useFormErrors';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

const FIELDS = ['firstName', 'lastName', 'username', 'email', 'password'] as const;
const STRENGTH_SEGMENTS = [1, 2, 3] as const;

export default function SignUpScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const lastRef = useRef<TextFieldHandle>(null);
  const userRef = useRef<TextFieldHandle>(null);
  const emailRef = useRef<TextFieldHandle>(null);
  const passRef = useRef<TextFieldHandle>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { firstName: '', lastName: '', username: '', email: '', password: '' },
  });
  const password = useWatch({ control, name: 'password' });
  const strength = passwordStrength(password);
  const strengthColor = [colors.line, colors.danger, colors.warning, colors.success][
    strength.score
  ];

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const session = await authApi.signUp(values);
      await useSessionStore.getState().signIn(session.accessToken, session.user);
    } catch (e) {
      setFormError(applyApiError(e, setError, FIELDS));
    }
  });

  return (
    <AuthScaffold
      title="Create your account"
      subtitle="Join Gather to chat, share and shop."
      onBack={() => router.back()}
    >
      <View style={styles.form}>
        <FormError message={formError} />
        <FormField
          control={control}
          name="firstName"
          label="First name"
          maxLength={NAME_MAX}
          autoComplete="given-name"
          textContentType="givenName"
          returnKeyType="next"
          onSubmitEditing={() => lastRef.current?.focus()}
          submitBehavior="submit"
        />
        <FormField
          control={control}
          name="lastName"
          label="Last name"
          maxLength={NAME_MAX}
          autoComplete="family-name"
          textContentType="familyName"
          returnKeyType="next"
          inputRef={lastRef}
          onSubmitEditing={() => userRef.current?.focus()}
          submitBehavior="submit"
        />
        <FormField
          control={control}
          name="username"
          label="Username"
          helper="Letters, numbers and underscores"
          maxLength={USERNAME_MAX}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          textContentType="username"
          returnKeyType="next"
          inputRef={userRef}
          onSubmitEditing={() => emailRef.current?.focus()}
          submitBehavior="submit"
        />
        <FormField
          control={control}
          name="email"
          label="Email"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="next"
          inputRef={emailRef}
          onSubmitEditing={() => passRef.current?.focus()}
          submitBehavior="submit"
        />
        <View style={styles.passwordBlock}>
          <FormField
            control={control}
            name="password"
            label="Password"
            password
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            inputRef={passRef}
            onSubmitEditing={() => void onSubmit()}
          />
          {strength.label ? (
            <View
              accessible
              accessibilityLabel={`Password strength: ${strength.label}`}
              style={styles.strength}
            >
              <View style={styles.bars}>
                {STRENGTH_SEGMENTS.map((n) => (
                  <View
                    key={n}
                    style={[
                      styles.bar,
                      { backgroundColor: n <= strength.score ? strengthColor : colors.line },
                    ]}
                  />
                ))}
              </View>
              <Text variant="caption" tone="muted">
                {strength.label}
              </Text>
            </View>
          ) : null}
        </View>
        <Text variant="caption" tone="muted">
          By creating an account you agree to the Terms of Service and Privacy Policy.
        </Text>
        <Button
          label="Create account"
          size="lg"
          fullWidth
          loading={formState.isSubmitting}
          onPress={() => void onSubmit()}
        />
        <Button
          label="I already have an account"
          variant="ghost"
          onPress={() => router.back()}
          style={styles.center}
        />
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  passwordBlock: { gap: spacing.sm },
  strength: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bars: { flexDirection: 'row', gap: spacing.xs, flex: 1 },
  bar: { flex: 1, height: 4, borderRadius: radii.pill },
  center: { alignSelf: 'center' },
});
