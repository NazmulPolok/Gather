import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/theme/tokens';

/** Shared chrome for the auth screens: keyboard-safe, scrollable, with a back button when given. */
export function AuthScaffold({
  title,
  subtitle,
  onBack,
  children,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  children: ReactNode;
}) {
  return (
    <Screen keyboard>
      {onBack ? <ScreenHeader title="" onBack={onBack} /> : null}
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.heading}>
          <Text variant="headline" heading weight="bold" accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text tone="muted">{subtitle}</Text> : null}
        </View>
        {children}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xxl, gap: spacing.xl, flexGrow: 1 },
  heading: { gap: spacing.sm, paddingTop: spacing.lg },
});
