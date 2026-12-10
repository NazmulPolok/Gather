import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { absoluteMediaUrl } from '@/api/media';
import type { OrderItem, Tracking } from '@/api/types/shop';
import { Icon } from '@/components/icons/Icon';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

import { formatMoney, statusSteps, trackingSummary } from './shopLogic';

/** Read-only progress for buyers. The status only ever changes on the server, by the merchant. */
export function StatusStepper({ status }: { status: string }) {
  const { colors } = useTheme();
  const steps = statusSteps(status);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Order status: ${status}`}
      style={styles.stepper}
    >
      {steps.map((s, i) => {
        const reached = s.state !== 'upcoming';
        return (
          <View key={s.label} style={styles.step}>
            <View style={styles.stepTop}>
              <View style={[styles.line, { backgroundColor: i === 0 ? 'transparent' : reached ? colors.primary : colors.line }]} />
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: reached ? colors.primary : colors.paper,
                    borderColor: reached ? colors.primary : colors.line,
                  },
                ]}
              >
                {s.state === 'done' ? <Icon name="check" size={12} color={colors.onPrimary} /> : null}
              </View>
              <View
                style={[
                  styles.line,
                  {
                    backgroundColor:
                      i === steps.length - 1 ? 'transparent' : s.state === 'done' ? colors.primary : colors.line,
                  },
                ]}
              />
            </View>
            <Text
              variant="caption"
              weight={s.state === 'current' ? 'bold' : 'regular'}
              tone={reached ? 'ink' : 'muted'}
              style={styles.stepLabel}
            >
              {s.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** Courier and checkpoints exactly as the server reports them. */
export function TrackingTimeline({ tracking }: { tracking: Tracking | undefined }) {
  const { colors } = useTheme();
  const t = trackingSummary(tracking);
  return (
    <View style={styles.tracking}>
      <View style={styles.kv}>
        <Text variant="footnote" tone="muted">
          Courier
        </Text>
        <Text variant="footnote" weight="semibold">
          {t.courier}
        </Text>
      </View>
      <View style={styles.kv}>
        <Text variant="footnote" tone="muted">
          Tracking number
        </Text>
        <Text variant="footnote" weight="semibold">
          {t.trackingId}
        </Text>
      </View>
      {t.emptyMessage ? (
        <Text variant="footnote" tone="muted">
          {t.emptyMessage}
        </Text>
      ) : (
        t.events.map((e, i) => (
          <View key={`${e.title}-${i}`} style={styles.event}>
            <View style={[styles.eventDot, { backgroundColor: e.done ? colors.primary : colors.line }]} />
            <View style={styles.flex}>
              <Text weight="semibold">{e.title}</Text>
              {e.desc ? (
                <Text variant="footnote" tone="muted">
                  {e.desc}
                </Text>
              ) : null}
              {e.time ? (
                <Text variant="caption" tone="muted">
                  {e.time}
                </Text>
              ) : null}
            </View>
          </View>
        ))
      )}
    </View>
  );
}

export function OrderItemRow({ item }: { item: OrderItem }) {
  const { colors } = useTheme();
  const image = absoluteMediaUrl(item.imageUrl);
  return (
    <View style={styles.itemRow}>
      <View style={[styles.thumb, { backgroundColor: colors.neutralTint }]}>
        {image ? <Image source={{ uri: image }} style={styles.thumbImg} contentFit="cover" /> : null}
      </View>
      <View style={styles.flex}>
        <Text weight="semibold" numberOfLines={2}>
          {item.productName}
        </Text>
        <Text variant="caption" tone="muted">
          {item.quantity} x {formatMoney(item.price)}
        </Text>
      </View>
      <Text weight="semibold">{formatMoney(item.price * item.quantity)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stepper: { flexDirection: 'row', paddingVertical: spacing.sm },
  step: { flex: 1, alignItems: 'center', gap: spacing.xs },
  stepTop: { flexDirection: 'row', alignItems: 'center', width: '100%' },
  line: { flex: 1, height: 2 },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: { textAlign: 'center' },
  tracking: { gap: spacing.sm },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  event: { flexDirection: 'row', gap: spacing.sm },
  eventDot: { width: 10, height: 10, borderRadius: 5, marginTop: 6 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  thumb: { width: 56, height: 56, borderRadius: radii.sm, overflow: 'hidden' },
  thumbImg: { width: '100%', height: '100%' },
});
