import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { absoluteMediaUrl } from '@/api/media';
import { userMessage } from '@/api/errors';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { useCart } from '@/features/shop/cartStore';
import { useMyShop, useProduct } from '@/features/shop/queries';
import { ShareProductSheet } from '@/features/shop/ShareProductSheet';
import { canBuy, discountPercent, formatMoney, ownsProduct } from '@/features/shop/shopLogic';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const product = useProduct(Number(id));
  const myShop = useMyShop();
  const add = useCart((s) => s.add);
  const [sharing, setSharing] = useState(false);
  const p = product.data;

  return (
    <Screen>
      <ScreenHeader
        title={p?.name ?? 'Product'}
        onBack={() => router.back()}
        trailing={
          p ? <IconButton icon="share" label="Share to chat" onPress={() => setSharing(true)} /> : undefined
        }
      />
      {product.isPending ? (
        <View style={styles.pad}>
          <Skeleton height={320} />
          <Skeleton height={24} width="70%" />
        </View>
      ) : product.isError || !p ? (
        <ErrorState title="Product unavailable" message={userMessage(product.error)} onRetry={() => void product.refetch()} />
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.pad}>
            <View style={[styles.hero, { backgroundColor: colors.neutralTint }]}>
              <Image source={{ uri: absoluteMediaUrl(p.imageUrl) ?? undefined }} style={styles.heroImg} contentFit="cover" />
            </View>
            <Text variant="title" heading weight="bold">
              {p.name}
            </Text>
            <View style={styles.priceRow}>
              <Text variant="title" weight="bold">
                {formatMoney(p.price)}
              </Text>
              {discountPercent(p) !== null && p.originalPrice !== null ? (
                <>
                  <Text tone="muted" style={styles.strike}>
                    {formatMoney(p.originalPrice)}
                  </Text>
                  <Text tone="success" weight="semibold">
                    -{discountPercent(p)}%
                  </Text>
                </>
              ) : null}
            </View>
            <Text tone={p.inStock ? 'success' : 'danger'} weight="semibold">
              {p.inStock ? 'In stock' : 'Out of stock'}
            </Text>
            <Text tone="muted">
              Sold by{' '}
              <Text
                weight="semibold"
                onPress={p.shopId ? () => router.push({ pathname: '/shop/store/[slug]', params: { slug: String(p.shopId) } }) : undefined}
              >
                {p.shopName}
              </Text>
            </Text>
            {p.description ? <Text>{p.description}</Text> : null}
            <Text variant="footnote" tone="muted">
              Pay with cash on delivery. Shipping is free for orders over $50, otherwise $9.99.
            </Text>
          </ScrollView>
          <View style={[styles.bar, { borderColor: colors.line, backgroundColor: colors.canvas }]}>
            {ownsProduct(p, myShop.data) ? (
              <Button
                label="Edit product"
                variant="secondary"
                fullWidth
                onPress={() => router.push({ pathname: '/shop/merchant/product-edit/[id]', params: { id: String(p.id) } })}
              />
            ) : (
              <Button
                label={canBuy(p) ? 'Add to cart' : 'Out of stock'}
                icon="shop"
                fullWidth
                disabled={!canBuy(p)}
                onPress={() => {
                  add(p);
                  toast.show('Added to cart', 'success');
                }}
              />
            )}
          </View>
        </>
      )}
      <ShareProductSheet product={sharing ? (p ?? null) : null} onClose={() => setSharing(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md, gap: spacing.sm },
  hero: { width: '100%', aspectRatio: 1, borderRadius: radii.lg, overflow: 'hidden' },
  heroImg: { width: '100%', height: '100%' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  strike: { textDecorationLine: 'line-through' },
  bar: { padding: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
