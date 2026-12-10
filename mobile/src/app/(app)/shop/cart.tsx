import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { absoluteMediaUrl } from '@/api/media';
import { Image } from 'expo-image';
import { Icon } from '@/components/icons/Icon';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Text } from '@/components/ui/Text';
import { useCart } from '@/features/shop/cartStore';
import {
  cartSubtotal,
  estimateShipping,
  estimateTotal,
  formatMoney,
  MAX_QUANTITY,
  MIN_QUANTITY,
  type CartLine,
} from '@/features/shop/shopLogic';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

function Line({ line }: { line: CartLine }) {
  const { colors } = useTheme();
  const setQuantity = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);
  const image = absoluteMediaUrl(line.imageUrl);
  return (
    <View style={styles.line}>
      <View style={[styles.thumb, { backgroundColor: colors.neutralTint }]}>
        {image ? <Image source={{ uri: image }} style={styles.img} contentFit="cover" /> : null}
      </View>
      <View style={styles.flex}>
        <Text weight="semibold" numberOfLines={2}>
          {line.name}
        </Text>
        <Text variant="caption" tone="muted">
          {line.shopName}
        </Text>
        <Text weight="bold">{formatMoney(line.price)}</Text>
        <View style={styles.stepper}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Decrease quantity of ${line.name}`}
            disabled={line.quantity <= MIN_QUANTITY}
            onPress={() => setQuantity(line.productId, line.quantity - 1)}
            style={[styles.qtyBtn, { borderColor: colors.line, opacity: line.quantity <= MIN_QUANTITY ? 0.4 : 1 }]}
          >
            <Text weight="bold">−</Text>
          </Pressable>
          <Text weight="semibold" accessibilityLabel={`Quantity ${line.quantity}`}>
            {line.quantity}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Increase quantity of ${line.name}`}
            disabled={line.quantity >= MAX_QUANTITY}
            onPress={() => setQuantity(line.productId, line.quantity + 1)}
            style={[styles.qtyBtn, { borderColor: colors.line, opacity: line.quantity >= MAX_QUANTITY ? 0.4 : 1 }]}
          >
            <Text weight="bold">+</Text>
          </Pressable>
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${line.name}`} onPress={() => remove(line.productId)} hitSlop={8}>
        <Icon name="trash" color={colors.muted} />
      </Pressable>
    </View>
  );
}

export default function CartScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const lines = useCart((s) => s.lines);
  const subtotal = cartSubtotal(lines);

  return (
    <Screen>
      <ScreenHeader title="Cart" onBack={() => router.back()} />
      {lines.length === 0 ? (
        <EmptyState icon="shop" title="Your cart is empty" message="Add products from the shop." actionLabel="Browse products" onAction={() => router.back()} />
      ) : (
        <>
          <FlatList data={lines} keyExtractor={(l) => String(l.productId)} renderItem={({ item }) => <Line line={item} />} contentContainerStyle={styles.list} />
          <View style={[styles.summary, { borderColor: colors.line, backgroundColor: colors.canvas }]}>
            <View style={styles.sum}>
              <Text tone="muted">Subtotal</Text>
              <Text>{formatMoney(subtotal)}</Text>
            </View>
            <View style={styles.sum}>
              <Text tone="muted">Shipping (estimate)</Text>
              <Text>{estimateShipping(subtotal) === 0 ? 'Free' : formatMoney(estimateShipping(subtotal))}</Text>
            </View>
            <View style={styles.sum}>
              <Text weight="bold">Estimated total</Text>
              <Text weight="bold">{formatMoney(estimateTotal(lines))}</Text>
            </View>
            <Text variant="caption" tone="muted">
              The final price is confirmed by the shop when you place the order.
            </Text>
            <Button label="Checkout" fullWidth onPress={() => router.push('/shop/checkout')} />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  list: { padding: spacing.md, gap: spacing.md },
  line: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  thumb: { width: 80, height: 80, borderRadius: radii.md, overflow: 'hidden' },
  img: { width: '100%', height: '100%' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  qtyBtn: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  summary: { padding: spacing.md, gap: spacing.xs, borderTopWidth: StyleSheet.hairlineWidth },
  sum: { flexDirection: 'row', justifyContent: 'space-between' },
});
