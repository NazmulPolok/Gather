import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { useMyOrders } from '@/features/shop/queries';
import { formatMoney } from '@/features/shop/shopLogic';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

export default function OrdersScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const orders = useMyOrders();
  return (
    <Screen>
      <ScreenHeader title="My orders" onBack={() => router.back()} />
      {orders.isPending ? (
        <View style={styles.pad}>
          <Skeleton height={80} />
          <Skeleton height={80} />
        </View>
      ) : orders.isError ? (
        <ErrorState onRetry={() => void orders.refetch()} />
      ) : (
        <FlatList
          data={orders.data}
          keyExtractor={(o) => String(o.id)}
          contentContainerStyle={styles.pad}
          refreshing={orders.isRefetching}
          onRefresh={() => void orders.refetch()}
          ListEmptyComponent={<EmptyState icon="shop" title="No orders yet" message="Orders you place will show up here." />}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Order ${item.code}, ${item.status}, ${formatMoney(item.total)}`}
              onPress={() => router.push({ pathname: '/shop/order/[code]', params: { code: item.code } })}
              style={[styles.card, { borderColor: colors.line, backgroundColor: colors.paper }]}
            >
              <View style={styles.between}>
                <Text weight="bold">{item.code}</Text>
                <Badge label={item.status} />
              </View>
              <Text variant="footnote" tone="muted">
                {new Date(item.createdAt).toLocaleDateString()} · {item.items.length} {item.items.length === 1 ? 'item' : 'items'}
              </Text>
              <Text weight="semibold">{formatMoney(item.total)}</Text>
            </Pressable>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md, gap: spacing.sm },
  card: { padding: spacing.md, borderRadius: radii.md, borderWidth: StyleSheet.hairlineWidth, gap: spacing.xs },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
