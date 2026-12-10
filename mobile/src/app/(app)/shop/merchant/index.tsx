import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useSessionStore } from '@/auth/sessionStore';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { useMerchantAnalytics, useMyShop } from '@/features/shop/queries';
import { formatMoney, isShopOwner } from '@/features/shop/shopLogic';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

function Stat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.paper, borderColor: colors.line }]}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant="title" weight="bold">
        {value}
      </Text>
    </View>
  );
}

/** Merchant dashboard. Every figure comes from the server; nothing here is estimated. */
export default function MerchantHome() {
  const router = useRouter();
  const meId = useSessionStore((s) => s.user?.id);
  const shop = useMyShop();
  const owner = isShopOwner(shop.data, meId);
  const analytics = useMerchantAnalytics(owner);
  const a = analytics.data;

  return (
    <Screen>
      <ScreenHeader title="My shop" onBack={() => router.back()} />
      {shop.isPending ? (
        <View style={styles.pad}>
          <Skeleton height={100} />
        </View>
      ) : shop.isError ? (
        <ErrorState onRetry={() => void shop.refetch()} />
      ) : !owner || !shop.data ? (
        <EmptyState icon="shop" title="You have no shop yet" message="Open a shop to sell products." actionLabel="Open your shop" onAction={() => router.replace('/shop/merchant/settings')} />
      ) : (
        <ScrollView contentContainerStyle={styles.pad}>
          <Text variant="title" heading weight="bold">
            {shop.data.name}
          </Text>
          {analytics.isPending ? (
            <Skeleton height={120} />
          ) : analytics.isError || !a ? (
            <ErrorState onRetry={() => void analytics.refetch()} />
          ) : (
            <View style={styles.grid}>
              <Stat label="Orders" value={String(a.totalOrders)} />
              <Stat label="Revenue" value={formatMoney(a.totalRevenue)} />
              <Stat label="Processing" value={String(a.processingCount)} />
              <Stat label="On the way" value={String(a.onTheWayCount)} />
              <Stat label="Delivered" value={String(a.deliveredCount)} />
              <Stat label="Products" value={String(a.totalProducts)} />
            </View>
          )}
          <ListRow title="Orders" subtitle="Update status as you ship" chevron onPress={() => router.push('/shop/merchant/orders')} />
          <ListRow title="Products" subtitle="Stock, prices and photos" chevron onPress={() => router.push('/shop/merchant/products')} />
          <ListRow title="Shop settings" chevron onPress={() => router.push('/shop/merchant/settings')} />
          <ListRow title="View storefront" chevron onPress={() => router.push({ pathname: '/shop/store/[slug]', params: { slug: shop.data!.slug } })} />
          <Text variant="footnote" tone="muted">
            Revenue counts the value of your items on every order. Payouts are not handled in the app: customers pay cash on delivery.
          </Text>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md, gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stat: { width: '48%', padding: spacing.md, borderRadius: radii.md, borderWidth: StyleSheet.hairlineWidth },
});
