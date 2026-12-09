import { Image } from 'expo-image';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fixedColors, spacing } from '@/theme/tokens';

import { IconButton } from './IconButton';

/** Full-screen image viewer shell. Pinch zoom, double tap and swipe-to-dismiss arrive in Phase 5. */
export function Lightbox({
  uri,
  visible,
  onClose,
}: {
  uri: string;
  visible: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <Image
          source={{ uri }}
          contentFit="contain"
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Image"
        />
        <View style={[styles.close, { top: insets.top + spacing.sm }]}>
          <IconButton icon="close" label="Close image" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: fixedColors.mediaBackdrop },
  close: { position: 'absolute', right: spacing.sm },
});
