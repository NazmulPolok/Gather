import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { absoluteMediaUrl } from '@/api/media';
import type { Product } from '@/api/types/shop';
import { useSessionStore } from '@/auth/sessionStore';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { useDeleteProduct, useMyShop, useShopProducts, useToggleStock } from '@/features/shop/queries';
import { formatMoney, isShopOwner } from '@/features/shop/shopLogic';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

export default function MerchantProductsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const meId = useSessionStore((s) => s.user?.id);
  const shop = useMyShop();
  const owner = isShopOwner(shop.data, meId);
  const list = useShopProducts(owner ? shop.data?.id : undefined);
  const toggle = useToggleStock();
  const del = useDeleteProduct();
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);

  return (
    <Screen>
      <ScreenHeader
        title="Products"
        onBack={() => router.back()}
        trailing={<IconButton icon="plus" label="Add product" onPress={() => router.push({ pathname: '/shop/merchant/product-edit/[id]', params: { id: 'new' } })} />}
      />
      {shop.isPending || (owner && list.isPending) ? (
        <View style={styles.pad}>
          <Skeleton height={80} />
        </View>
      ) : !owner ? (
        <EmptyState icon="shop" title="No shop" message="Open a shop to add products." />
      ) : list.isError ? (
        <ErrorState onRetry={() => void list.refetch()} />
      ) : (
        <FlatList
          data={list.products}
          keyExtractor={(p) => String(p.id)}
          contentContainerStyle={styles.pad}
          onEndReached={() => {
            if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
          }}
          refreshing={list.isRefetching && !list.isFetchingNextPage}
          onRefresh={() => void list.refetch()}
          ListEmptyComponent={<EmptyState icon="shop" title="No products yet" message="Add your first product." actionLabel="Add product" onAction={() => router.push({ pathname: '/shop/merchant/product-edit/[id]', params: { id: 'new' } })} />}
          renderItem={({ item }) => (
            <View style={[styles.row, { borderColor: colors.line, backgroundColor: colors.paper }]}>
              <View style={[styles.thumb, { backgroundColor: colors.neutralTint }]}>
                <Image source={{ uri: absoluteMediaUrl(item.imageUrl) ?? undefined }} style={styles.img} contentFit="cover" />
              </View>
              <View style={styles.flex}>
                <Text weight="semibold" numberOfLines={1}>
                  {item.name}
                </Text>
                <Text variant="footnote" tone="muted">
                  {formatMoney(item.price)} · {item.inStock ? 'In stock' : 'Out of stock'}
                </Text>
                <View style={styles.actions}>
                  <Button size="sm" variant="secondary" label="Edit" onPress={() => router.push({ pathname: '/shop/merchant/product-edit/[id]', params: { id: String(item.id) } })} />
                  <Button size="sm" variant="secondary" label={item.inStock ? 'Mark out of stock' : 'Mark in stock'} onPress={() => toggle.mutate(item)} />
                  <IconButton icon="trash" label={`Delete ${item.name}`} onPress={() => setPendingDelete(item)} />
                </View>
              </View>
            </View>
          )}
        />
      )}
      <ConfirmSheet
        visible={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        title="Delete product?"
        message={`"${pendingDelete?.name ?? ''}" will be removed from your shop. Past orders keep their record.`}
        confirmLabel="Delete"
        destructive
        loading={del.isPending}
        onConfirm={() => {
          if (pendingDelete) del.mutate(pendingDelete, { onSettled: () => setPendingDelete(null) });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  pad: { padding: spacing.md, gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm, padding: spacing.sm, borderRadius: radii.md, borderWidth: StyleSheet.hairlineWidth },
  thumb: { width: 72, height: 72, borderRadius: radii.sm, overflow: 'hidden' },
  img: { width: '100%', height: '100%' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center', marginTop: spacing.xs },
});
