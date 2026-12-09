import { Stack } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/ui/OfflineBanner';
import { useOnline } from '@/hooks/useOnline';
import { useUserSocket } from '@/realtime/useUserSocket';
import { useTheme } from '@/theme/ThemeProvider';

export default function AppLayout() {
  useUserSocket();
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
      <Stack screenOptions={{ headerShown: false }} />
    </View>
  );
}
