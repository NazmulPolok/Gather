import { Stack } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/ui/OfflineBanner';
import { useOnline } from '@/hooks/useOnline';
import { CartLoader } from '@/features/shop/CartLoader';
import { PushRuntime } from '@/features/push/PushRuntime';
import { useOutboxFlush } from '@/features/chat/useOutboxFlush';
import { useUserSocket } from '@/realtime/useUserSocket';
import { useTheme } from '@/theme/ThemeProvider';

export default function AppLayout() {
  useUserSocket();
  useOutboxFlush();
  const online = useOnline();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      {!online ? (
        <View style={{ paddingTop: insets.top, backgroundColor: colors.warningTint }}>
          <OfflineBanner visible />
        </View>
      ) : null}
      <PushRuntime />
      <CartLoader />
      <Stack screenOptions={{ headerShown: false }} />
    </View>
  );
}
