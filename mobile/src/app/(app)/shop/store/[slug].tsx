import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { absoluteMediaUrl } from '@/api/media';
import { userMessage } from '@/api/errors';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { ProductCard } from '@/features/shop/ProductCard';
import { useShopProducts, useStorefront } from '@/features/shop/queries';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function StorefrontScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const shop = useStorefront(slug);
  const list = useShopProducts(shop.data?.id);
  const s = shop.data;
  const cover = absoluteMediaUrl(s?.coverUrl);

  return (
    <Screen>
      <ScreenHeader title={s?.name ?? 'Shop'} onBack={() => router.back()} />
      {shop.isPending ? (
        <View style={styles.pad}>
          <Skeleton height={120} />
        </View>
      ) : shop.isError || !s ? (
        <ErrorState title="Shop not found" message={userMessage(shop.error)} onRetry={() => void shop.refetch()} />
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
          ListHeaderComponent={
            <View style={styles.pad}>
              {cover ? <Image source={{ uri: cover }} style={[styles.cover, { backgroundColor: colors.neutralTint }]} contentFit="cover" /> : null}
              <Text variant="title" heading weight="bold">
                {s.name}
              </Text>
              {s.tagline ? <Text tone="muted">{s.tagline}</Text> : null}
              {s.description ? <Text>{s.description}</Text> : null}
              {s.city ? (
                <Text variant="footnote" tone="muted">
                  {s.city}
                </Text>
              ) : null}
              {s.returnPolicy ? (
                <Text variant="footnote" tone="muted">
                  Returns: {s.returnPolicy}
                </Text>
              ) : null}
            </View>
          }
          ListEmptyComponent={list.isPending ? <Skeleton height={200} /> : <EmptyState icon="shop" title="No products yet" />}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md, gap: spacing.sm },
  cover: { width: '100%', height: 120, borderRadius: 12 },
  grid: { paddingHorizontal: spacing.xs, paddingBottom: spacing.xl },
});
