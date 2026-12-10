import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { userMessage } from '@/api/errors';
import type { Shop } from '@/api/types/shop';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { openSettings } from '@/features/chat/pickers';
import { useCreateShop, useMyShop, useUpdateShop } from '@/features/shop/queries';
import { hasErrors, validateShopForm, type ShopFormErrors } from '@/features/shop/shopLogic';
import { uploadShopImage } from '@/features/shop/uploadShopImage';
import { pickCroppedImage } from '@/features/watch/pickers';
import { spacing } from '@/theme/tokens';

function Form({ shop }: { shop: Shop | null }) {
  const router = useRouter();
  const toast = useToast();
  const create = useCreateShop();
  const update = useUpdateShop();
  const [name, setName] = useState(shop?.name ?? '');
  const [tagline, setTagline] = useState(shop?.tagline ?? '');
  const [description, setDescription] = useState(shop?.description ?? '');
  const [email, setEmail] = useState(shop?.email ?? '');
  const [phone, setPhone] = useState(shop?.phone ?? '');
  const [city, setCity] = useState(shop?.city ?? '');
  const [returnPolicy, setReturnPolicy] = useState(shop?.returnPolicy ?? '');
  const [logoUrl, setLogoUrl] = useState(shop?.logoUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<ShopFormErrors>({});
  const busy = create.isPending || update.isPending;

  const pickLogo = async () => {
    const r = await pickCroppedImage([1, 1]);
    if (r.status === 'denied') {
      toast.show(r.message, 'error');
      void openSettings();
      return;
    }
    if (r.status !== 'picked') return;
    setUploading(true);
    try {
      setLogoUrl(await uploadShopImage(r.file));
    } catch (e) {
      toast.show(userMessage(e), 'error');
    } finally {
      setUploading(false);
    }
  };

  const submit = () => {
    const e = validateShopForm({ name, email, phone });
    setErrors(e);
    if (hasErrors(e) || busy) return;
    const input = {
      name: name.trim(),
      tagline: tagline.trim() || null,
      description: description.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      city: city.trim() || null,
      returnPolicy: returnPolicy.trim() || null,
      logoUrl,
    };
    if (shop) {
      update.mutate(input, { onSuccess: () => router.back() });
    } else {
      create.mutate(input, {
        onSuccess: () => {
          toast.show('Your shop is open', 'success');
          router.replace('/shop/merchant');
        },
        onError: (err) => toast.show(userMessage(err), 'error'),
      });
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
      <Button label={logoUrl ? 'Change logo' : 'Add logo'} variant="secondary" icon="image" loading={uploading} onPress={() => void pickLogo()} />
      <TextField label="Shop name" value={name} onChangeText={setName} error={errors.name} maxLength={100} />
      <TextField label="Tagline" value={tagline} onChangeText={setTagline} maxLength={160} />
      <TextField label="About" value={description} onChangeText={setDescription} multiline />
      <TextField label="Contact email" value={email} onChangeText={setEmail} error={errors.email} keyboardType="email-address" autoCapitalize="none" />
      <TextField label="Contact phone" value={phone} onChangeText={setPhone} error={errors.phone} keyboardType="phone-pad" />
      <TextField label="City" value={city} onChangeText={setCity} />
      <TextField label="Return policy" value={returnPolicy} onChangeText={setReturnPolicy} multiline />
      <Button label={shop ? 'Save changes' : 'Open shop'} fullWidth loading={busy} disabled={uploading} onPress={submit} />
    </ScrollView>
  );
}

export default function ShopSettingsScreen() {
  const router = useRouter();
  const shop = useMyShop();
  return (
    <Screen keyboard>
      <ScreenHeader title={shop.data ? 'Shop settings' : 'Open your shop'} onBack={() => router.back()} />
      {shop.isPending ? <Skeleton height={200} /> : <Form key={shop.data?.id ?? 'new'} shop={shop.data ?? null} />}
    </Screen>
  );
}

const styles = StyleSheet.create({ pad: { padding: spacing.md, gap: spacing.md } });
