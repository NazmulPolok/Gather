import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { absoluteMediaUrl } from '@/api/media';
import type { Product } from '@/api/types/shop';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

import { discountPercent, formatMoney } from './shopLogic';

/** Catalog tile. Ratings are not shown: the backend has no review system, only a fixed default. */
function ProductCardBase({ product }: { product: Product }) {
  const router = useRouter();
  const { colors } = useTheme();
  const image = absoluteMediaUrl(product.imageUrl);
  const off = discountPercent(product);
  return (
    <Pressable
      onPress={() =>
        router.push({ pathname: '/shop/product/[id]', params: { id: String(product.id) } })
      }
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${formatMoney(product.price)}${
        product.inStock ? '' : ', out of stock'
      }`}
      style={[styles.card, { backgroundColor: colors.paper, borderColor: colors.line }]}
    >
      <View style={[styles.imageWrap, { backgroundColor: colors.neutralTint }]}>
        {image ? (
          <Image
            source={{ uri: image }}
            style={styles.image}
            contentFit="cover"
            recyclingKey={String(product.id)}
            transition={120}
          />
        ) : null}
        {product.badge ? (
          <View style={[styles.badge, { backgroundColor: colors.primary }]}>
            <Text variant="caption" weight="semibold" tone="onPrimary" numberOfLines={1}>
              {product.badge}
            </Text>
          </View>
        ) : null}
        {!product.inStock ? (
          <View style={[styles.stock, { backgroundColor: colors.canvas }]}>
            <Text variant="caption" weight="semibold">
              Out of stock
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text weight="semibold" numberOfLines={2}>
          {product.name}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {product.shopName}
        </Text>
        <View style={styles.priceRow}>
          <Text weight="bold">{formatMoney(product.price)}</Text>
          {product.originalPrice !== null && off !== null ? (
            <>
              <Text
                variant="caption"
                tone="muted"
                style={styles.strike}
                accessibilityLabel={`was ${formatMoney(product.originalPrice)}`}
              >
                {formatMoney(product.originalPrice)}
              </Text>
              <Text variant="caption" tone="success" weight="semibold">
                -{off}%
              </Text>
            </>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export const ProductCard = memo(ProductCardBase);

const styles = StyleSheet.create({
  card: {
    flex: 1,
    margin: spacing.xs,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  imageWrap: { width: '100%', aspectRatio: 1 },
  image: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    maxWidth: '80%',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  stock: {
    position: 'absolute',
    bottom: spacing.sm,
    left: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  body: { padding: spacing.sm, gap: 2 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  strike: { textDecorationLine: 'line-through' },
});
