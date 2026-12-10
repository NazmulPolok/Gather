import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';

import type { MerchantOrder, OrderStatus } from '@/api/types/shop';
import { ORDER_STATUSES } from '@/api/types/shop';
import { useSessionStore } from '@/auth/sessionStore';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Badge } from '@/components/ui/Badge';
import { Chip } from '@/components/ui/Chip';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { SearchBar } from '@/components/ui/SearchBar';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { useMerchantOrders, useMyShop, useSetOrderStatus } from '@/features/shop/queries';
import { OrderItemRow } from '@/features/shop/OrderParts';
import { filterMerchantOrders, formatMoney, isShopOwner, type StatusFilter } from '@/features/shop/shopLogic';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

function OrderCard({ order }: { order: MerchantOrder }) {
  const { colors } = useTheme();
  const setStatus = useSetOrderStatus();
  return (
    <View style={[styles.card, { borderColor: colors.line, backgroundColor: colors.paper }]}>
      <View style={styles.between}>
        <Text weight="bold">{order.code}</Text>
        <Badge label={order.status} />
      </View>
      <Text variant="footnote" tone="muted">
        {order.shipping.name} · {order.shipping.city} · {order.shipping.phone}
      </Text>
      {order.items.map((i) => (
        <OrderItemRow key={i.id} item={i} />
      ))}
      <View style={styles.between}>
        <Text tone="muted">Your items</Text>
        <Text weight="bold">{formatMoney(order.merchantSubtotal)}</Text>
      </View>
      <View style={styles.actions}>
        {ORDER_STATUSES.filter((s) => s.toLowerCase() !== order.status.trim().toLowerCase()).map((s) => (
          <Button
            key={s}
            size="sm"
            variant="secondary"
            label={`Mark ${s}`}
            onPress={() => setStatus.mutate({ order, status: s as OrderStatus })}
          />
        ))}
      </View>
    </View>
  );
}

export default function MerchantOrdersScreen() {
  const router = useRouter();
  const meId = useSessionStore((s) => s.user?.id);
  const shop = useMyShop();
  const owner = isShopOwner(shop.data, meId);
  const orders = useMerchantOrders(owner);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const shown = filterMerchantOrders(orders.data ?? [], { status, query });

  return (
    <Screen>
      <ScreenHeader title="Orders" onBack={() => router.back()} />
      <View style={styles.pad}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search orders" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chips}>
        <Chip label="All" selected={status === 'all'} onPress={() => setStatus('all')} />
        {ORDER_STATUSES.map((s) => (
          <Chip key={s} label={s} selected={status === s} onPress={() => setStatus(s)} />
        ))}
      </ScrollView>
      {shop.isPending || (owner && orders.isPending) ? (
        <View style={styles.pad}>
          <Skeleton height={140} />
        </View>
      ) : !owner ? (
        <EmptyState icon="shop" title="No shop" message="Open a shop to receive orders." />
      ) : orders.isError ? (
        <ErrorState onRetry={() => void orders.refetch()} />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(o) => String(o.id)}
          renderItem={({ item }) => <OrderCard order={item} />}
          contentContainerStyle={styles.pad}
          refreshing={orders.isRefetching}
          onRefresh={() => void orders.refetch()}
          ListEmptyComponent={<EmptyState icon="shop" title="No orders" message={query || status !== 'all' ? 'Nothing matches this filter.' : 'New orders appear here.'} />}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md, gap: spacing.md },
  chipScroll: { flexGrow: 0 },
  chips: { paddingHorizontal: spacing.md, gap: spacing.sm },
  card: { padding: spacing.md, borderRadius: radii.md, borderWidth: StyleSheet.hairlineWidth, gap: spacing.sm },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
