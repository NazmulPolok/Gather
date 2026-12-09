import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { sizes } from '@/theme/tokens';

/** Safe areas, theme background, keyboard avoidance and a max-width column so tablets do not break. */
export function Screen({
  children,
  edges = ['top', 'bottom'],
  keyboard = false,
  style,
}: {
  children: ReactNode;
  edges?: readonly Edge[];
  keyboard?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const padding = {
    paddingTop: edges.includes('top') ? insets.top : 0,
    paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
    paddingLeft: edges.includes('left') ? insets.left : 0,
    paddingRight: edges.includes('right') ? insets.right : 0,
  };
  const content = <View style={[styles.column, style]}>{children}</View>;
  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }, padding]}>
      {keyboard ? (
        <KeyboardAvoidingView behavior="padding" style={styles.root}>
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: sizes.maxContentWidth, alignSelf: 'center' },
});
