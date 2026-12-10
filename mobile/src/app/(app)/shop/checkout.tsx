import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { useCart } from '@/features/shop/cartStore';
import { usePlaceOrder } from '@/features/shop/queries';
import {
  buildCheckoutInput,
  cartSubtotal,
  estimateShipping,
  estimateTotal,
  formatMoney,
  hasErrors,
  PAYMENT_METHODS,
  validateShipping,
  type ShippingErrors,
} from '@/features/shop/shopLogic';
import { useSessionStore } from '@/auth/sessionStore';
import { spacing } from '@/theme/tokens';

export default function CheckoutScreen() {
  const router = useRouter();
  const toast = useToast();
  const user = useSessionStore((s) => s.user);
  const lines = useCart((s) => s.lines);
  const place = usePlaceOrder();
  const [name, setName] = useState(`${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim());
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [errors, setErrors] = useState<ShippingErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const subtotal = cartSubtotal(lines);

  const submit = () => {
    if (place.isPending) return;
    const shipping = { name, phone, address, city };
    const e = validateShipping(shipping);
    setErrors(e);
    if (hasErrors(e) || lines.length === 0) return;
    setFailure(null);
    place.mutate(buildCheckoutInput(shipping, lines), {
      onSuccess: (order) => {
        toast.show(`Order ${order.code} placed`, 'success');
        router.replace({ pathname: '/shop/order/[code]', params: { code: order.code } });
      },
      onError: (err) => setFailure(userMessage(err)),
    });
  };

  return (
    <Screen keyboard>
      <ScreenHeader title="Checkout" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
        <Text variant="headline" weight="bold">
          Delivery details
        </Text>
        <TextField label="Full name" value={name} onChangeText={setName} error={errors.name} autoComplete="name" maxLength={100} />
        <TextField label="Phone" value={phone} onChangeText={setPhone} error={errors.phone} keyboardType="phone-pad" autoComplete="tel" maxLength={50} />
        <TextField label="Address" value={address} onChangeText={setAddress} error={errors.address} autoComplete="street-address" maxLength={255} />
        <TextField label="City" value={city} onChangeText={setCity} error={errors.city} maxLength={100} />
        <Text variant="headline" weight="bold">
          Payment
        </Text>
        {PAYMENT_METHODS.map((m) => (
          <Text key={m.value}>{m.label}</Text>
        ))}
        <Text variant="footnote" tone="muted">
          You pay the courier when the order arrives. Online payment is not available yet.
        </Text>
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
        {failure ? <Text tone="danger">{failure}</Text> : null}
        <Button label="Place order" fullWidth loading={place.isPending} disabled={lines.length === 0} onPress={submit} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md, gap: spacing.md },
  sum: { flexDirection: 'row', justifyContent: 'space-between' },
});
