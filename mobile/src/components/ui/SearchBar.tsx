import { StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, sizes, spacing } from '@/theme/tokens';

import { IconButton } from './IconButton';

export function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search',
  autoFocus = false,
}: {
  value: string;
  onChangeText: (next: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.bar, { backgroundColor: colors.neutralTint, borderColor: colors.line }]}>
      <Icon name="search" size={sizes.iconMd} color={colors.muted} />
      <TextInput
        accessibilityLabel={placeholder}
        autoFocus={autoFocus}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        style={[styles.input, { color: colors.ink }]}
      />
      {value.length > 0 ? (
        <IconButton icon="close" label="Clear search" onPress={() => onChangeText('')} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: sizes.inputHeight,
    paddingLeft: spacing.md,
    borderRadius: radii.pill,
    borderWidth: sizes.borderWidth,
  },
  input: { flex: 1, minHeight: sizes.inputHeight, fontSize: 15 },
});
