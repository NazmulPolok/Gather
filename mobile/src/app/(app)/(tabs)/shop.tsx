import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';

import type { ProductSort } from '@/api/types/shop';
import { useSessionStore } from '@/auth/sessionStore';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { CountBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { SearchBar } from '@/components/ui/SearchBar';
import { Skeleton } from '@/components/ui/Skeleton';
import { useCart } from '@/features/shop/cartStore';
import { ProductCard } from '@/features/shop/ProductCard';
import { useMyShop, useProducts } from '@/features/shop/queries';
import { cartCount, isShopOwner, SHOP_CATEGORIES } from '@/features/shop/shopLogic';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { spacing } from '@/theme/tokens';

const SORTS: { value: ProductSort; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-low', label: 'Price: low' },
  { value: 'price-high', label: 'Price: high' },
];

export default function ShopScreen() {
  const router = useRouter();
  const meId = useSessionStore((s) => s.user?.id);
  const count = useCart((s) => cartCount(s.lines));
  const myShop = useMyShop();
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState<ProductSort>('featured');
  const [text, setText] = useState('');
  const query = useDebouncedValue(text, 300);
  const list = useProducts({ category, query, sort });
  const owner = isShopOwner(myShop.data, meId);

  return (
    <Screen edges={['top']}>
      <ScreenHeader
        title="Shop"
        large
        trailing={
          <View style={styles.row}>
            <IconButton icon="file" label="My orders" onPress={() => router.push('/shop/orders')} />
            <View>
              <IconButton
                icon="shop"
                label={count > 0 ? `Cart, ${count} items` : 'Cart'}
                onPress={() => router.push('/shop/cart')}
              />
              {count > 0 ? (
                <View style={styles.badge} pointerEvents="none">
                  <CountBadge count={count} tone="danger" />
                </View>
              ) : null}
            </View>
          </View>
        }
      />
      <View style={styles.pad}>
        <SearchBar value={text} onChangeText={setText} placeholder="Search products" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
        <Chip label="All" selected={category === 'all'} onPress={() => setCategory('all')} />
        {SHOP_CATEGORIES.map((c) => (
          <Chip key={c} label={c} selected={category === c} onPress={() => setCategory(c)} />
        ))}
        <View style={styles.sep} />
        {SORTS.map((s) => (
          <Chip key={s.value} label={s.label} selected={sort === s.value} onPress={() => setSort(s.value)} />
        ))}
      </ScrollView>
      <View style={styles.pad}>
        {owner ? (
          <Button label="Manage my shop" variant="secondary" icon="settings" onPress={() => router.push('/shop/merchant')} />
        ) : myShop.isSuccess && myShop.data === null ? (
          <Button label="Open your shop" variant="secondary" icon="plus" onPress={() => router.push('/shop/merchant/settings')} />
        ) : null}
      </View>
      {list.isPending ? (
        <View style={styles.pad}>
          <Skeleton height={220} />
          <Skeleton height={220} />
        </View>
      ) : list.isError ? (
        <ErrorState onRetry={() => void list.refetch()} />
      ) : (
        <FlatList
          data={list.products}
          numColumns={2}
          keyExtractor={(p) => String(p.id)}
          renderItem={({ item }) => <ProductCard product={item} />}
          contentContainerStyle={styles.grid}
          onEndReached={() => {
            if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
          }}
          onEndReachedThreshold={0.6}
          refreshing={list.isRefetching && !list.isFetchingNextPage}
          onRefresh={() => void list.refetch()}
          ListEmptyComponent={
            <EmptyState
              icon="shop"
              title={query ? 'No matches' : 'No products yet'}
              message={query ? 'Try a different search or category.' : 'Check back soon, or open your own shop.'}
            />
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  badge: { position: 'absolute', top: 2, right: 2 },
  pad: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  chipScroll: { flexGrow: 0 },
  chips: { paddingHorizontal: spacing.md, gap: spacing.sm, alignItems: 'center', paddingVertical: spacing.xs },
  sep: { width: spacing.sm },
  grid: { paddingHorizontal: spacing.xs, paddingBottom: spacing.xl },
});
