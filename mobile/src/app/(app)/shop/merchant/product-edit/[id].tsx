import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';

import { absoluteMediaUrl } from '@/api/media';
import { userMessage } from '@/api/errors';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { openSettings } from '@/features/chat/pickers';
import { pickCroppedImage } from '@/features/watch/pickers';
import { useMyShop, useProduct, useSaveProduct } from '@/features/shop/queries';
import {
  emptyProductForm,
  hasErrors,
  productToForm,
  SHOP_CATEGORIES,
  toProductInput,
  validateProductForm,
  type ProductFormErrors,
  type ProductFormState,
} from '@/features/shop/shopLogic';
import { uploadShopImage } from '@/features/shop/uploadShopImage';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

function Form({ id, initial }: { id: number | null; initial: ProductFormState }) {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const save = useSaveProduct();
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [uploading, setUploading] = useState(false);
  const set = <K extends keyof ProductFormState>(k: K, v: ProductFormState[K]) => setF((s) => ({ ...s, [k]: v }));

  const pickPhoto = async () => {
    const r = await pickCroppedImage([1, 1]);
    if (r.status === 'denied') {
      toast.show(r.message, 'error');
      void openSettings();
      return;
    }
    if (r.status !== 'picked') return;
    setUploading(true);
    try {
      set('imageUrl', await uploadShopImage(r.file));
    } catch (e) {
      toast.show(userMessage(e), 'error');
    } finally {
      setUploading(false);
    }
  };

  const submit = () => {
    const e = validateProductForm(f);
    setErrors(e);
    if (hasErrors(e) || save.isPending) return;
    save.mutate(
      { id, input: toProductInput(f) },
      {
        onSuccess: () => {
          toast.show(id === null ? 'Product added' : 'Product saved', 'success');
          router.back();
        },
        onError: (err) => toast.show(userMessage(err), 'error'),
      },
    );
  };

  const image = absoluteMediaUrl(f.imageUrl);
  return (
    <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
      <View style={[styles.photo, { backgroundColor: colors.neutralTint }]}>
        {image ? <Image source={{ uri: image }} style={styles.img} contentFit="cover" /> : null}
      </View>
      <Button label={f.imageUrl ? 'Change photo' : 'Add photo'} variant="secondary" icon="image" loading={uploading} onPress={() => void pickPhoto()} />
      {errors.imageUrl ? <Text tone="danger">{errors.imageUrl}</Text> : null}
      <TextField label="Name" value={f.name} onChangeText={(v) => set('name', v)} error={errors.name} maxLength={255} />
      <Text variant="footnote" weight="semibold" tone="muted">
        Category
      </Text>
      <View style={styles.chips}>
        {SHOP_CATEGORIES.map((c) => (
          <Chip key={c} label={c} selected={f.category === c} onPress={() => set('category', c)} />
        ))}
      </View>
      <TextField label="Price ($)" value={f.price} onChangeText={(v) => set('price', v)} error={errors.price} keyboardType="decimal-pad" />
      <TextField label="Original price ($, optional)" value={f.originalPrice} onChangeText={(v) => set('originalPrice', v)} error={errors.originalPrice} keyboardType="decimal-pad" helper="Shows a discount when higher than the price." />
      <TextField label="Badge (optional)" value={f.badge} onChangeText={(v) => set('badge', v)} maxLength={50} />
      <TextField label="Description (optional)" value={f.description} onChangeText={(v) => set('description', v)} multiline />
      <View style={styles.switch}>
        <Text weight="semibold">In stock</Text>
        <Switch value={f.inStock} onValueChange={(v) => set('inStock', v)} accessibilityLabel="In stock" />
      </View>
      <Button label={id === null ? 'Add product' : 'Save changes'} fullWidth loading={save.isPending} disabled={uploading} onPress={submit} />
    </ScrollView>
  );
}

export default function ProductEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const shop = useMyShop();
  const isNew = id === 'new';
  const product = useProduct(Number(id), !isNew);
  const mine = !isNew && !!product.data && product.data.shopId === shop.data?.id;

  return (
    <Screen keyboard>
      <ScreenHeader title={isNew ? 'New product' : 'Edit product'} onBack={() => router.back()} />
      {isNew ? (
        <Form id={null} initial={emptyProductForm()} />
      ) : product.data && mine ? (
        <Form key={product.data.id} id={product.data.id} initial={productToForm(product.data)} />
      ) : (
        <View style={styles.pad}>
          <Text tone="muted">{product.isPending || shop.isPending ? 'Loading…' : 'This product is not in your shop.'}</Text>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md, gap: spacing.md },
  photo: { width: '100%', aspectRatio: 1, borderRadius: radii.lg, overflow: 'hidden' },
  img: { width: '100%', height: '100%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  switch: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
