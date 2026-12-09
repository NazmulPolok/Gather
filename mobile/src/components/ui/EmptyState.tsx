import { StyleSheet, View } from 'react-native';

import { IconTile } from '@/components/icons/IconTile';
import type { IconName } from '@/components/icons/Icon';
import { spacing } from '@/theme/tokens';

import { Button } from './Button';
import { Text } from './Text';

const TILE_SIZE = 64;

export function EmptyState({
  icon,
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.wrap}>
      <IconTile name={icon} size={TILE_SIZE} />
      <Text variant="title" heading weight="bold" style={styles.center}>
        {title}
      </Text>
      {message ? (
        <Text tone="muted" style={styles.center}>
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message = 'Check your connection and try again.',
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.wrap}>
      <IconTile name="alert" tone="danger" size={TILE_SIZE} />
      <Text variant="title" heading weight="bold" style={styles.center}>
        {title}
      </Text>
      <Text tone="muted" style={styles.center}>
        {message}
      </Text>
      {onRetry ? <Button label="Try again" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.md, padding: spacing.xxxl },
  center: { textAlign: 'center' },
});
