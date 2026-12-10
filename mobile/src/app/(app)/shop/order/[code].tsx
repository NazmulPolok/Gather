import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { ErrorState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { OrderItemRow, StatusStepper, TrackingTimeline } from '@/features/shop/OrderParts';
import { useMyOrders, useTracking } from '@/features/shop/queries';
import { formatMoney, paymentLabel } from '@/features/shop/shopLogic';
import { spacing } from '@/theme/tokens';

export default function OrderScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const orders = useMyOrders();
  const tracking = useTracking(code);
  const order = orders.data?.find((o) => o.code === code);

  return (
    <Screen>
      <ScreenHeader title={`Order ${code}`} onBack={() => router.back()} />
      {orders.isPending ? (
        <View style={styles.pad}>
          <Skeleton height={80} />
          <Skeleton height={160} />
        </View>
      ) : !order ? (
        <ErrorState
          title="Order not found"
          message={orders.isError ? userMessage(orders.error) : 'This order is not in your account.'}
          onRetry={() => void orders.refetch()}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.pad}>
          <StatusStepper status={order.status} />
          <Text variant="headline" weight="bold">
            Tracking
          </Text>
          {tracking.isPending ? <Skeleton height={60} /> : <TrackingTimeline tracking={tracking.data} />}
          <Text variant="headline" weight="bold">
            Items
          </Text>
          {order.items.map((i) => (
            <OrderItemRow key={i.id} item={i} />
          ))}
          <View style={styles.sum}>
            <Text weight="bold">Total (incl. shipping)</Text>
            <Text weight="bold">{formatMoney(order.total)}</Text>
          </View>
          <Text variant="headline" weight="bold">
            Delivery
          </Text>
          <Text>{order.shipping.name}</Text>
          <Text tone="muted">
            {order.shipping.address}, {order.shipping.city}
          </Text>
          <Text tone="muted">{order.shipping.phone}</Text>
          <Text tone="muted">{paymentLabel(order.paymentMethod)}</Text>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md, gap: spacing.md },
  sum: { flexDirection: 'row', justifyContent: 'space-between' },
});
