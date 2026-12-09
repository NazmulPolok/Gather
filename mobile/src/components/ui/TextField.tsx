import { useState, type ComponentRef, type Ref, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, sizes, spacing } from '@/theme/tokens';

import { Text } from './Text';

/** Handle to the underlying input (call `.focus()` to chain fields). */
export type TextFieldHandle = ComponentRef<typeof TextInput>;

export type TextFieldProps = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  label: string;
  helper?: string;
  error?: string;
  /** Shows "n/max" under the field. */
  maxLength?: number;
  /** Unified input-group addons, for example a fixed "gather.app/" prefix. */
  prefix?: string;
  suffix?: ReactNode;
  clearable?: boolean;
  /** Adds a show/hide toggle; implies secureTextEntry. */
  password?: boolean;
  /** Ref to the underlying input, for `returnKeyType="next"` focus chaining. */
  inputRef?: Ref<TextFieldHandle>;
};

export function TextField({
  label,
  helper,
  error,
  maxLength,
  prefix,
  suffix,
  clearable = false,
  password = false,
  value,
  onChangeText,
  editable = true,
  inputRef,
  ...rest
}: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const length = value?.length ?? 0;
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.line;
  const message = error ?? helper;

  return (
    <View style={styles.wrap}>
      <Text variant="footnote" weight="semibold" tone="muted">
        {label}
      </Text>
      <View
        style={[
          styles.group,
          {
            backgroundColor: editable ? colors.surface : colors.neutralTint,
            borderColor,
            borderWidth: focused || error ? 1.5 : sizes.borderWidth,
          },
        ]}
      >
        {prefix ? (
          <View
            style={[
              styles.prefix,
              { backgroundColor: colors.neutralTint, borderColor: colors.line },
            ]}
          >
            <Text variant="body" tone="muted">
              {prefix}
            </Text>
          </View>
        ) : null}
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          accessibilityState={{ disabled: !editable }}
          editable={editable}
          value={value}
          onChangeText={onChangeText}
          maxLength={maxLength}
          secureTextEntry={password && !revealed}
          placeholderTextColor={colors.muted}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.input, { color: colors.ink }]}
          {...rest}
        />
        {clearable && length > 0 && editable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label}`}
            hitSlop={8}
            onPress={() => onChangeText?.('')}
            style={styles.adornment}
          >
            <Icon name="close" size={sizes.iconMd} color={colors.muted} />
          </Pressable>
        ) : null}
        {password ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            hitSlop={8}
            onPress={() => setRevealed((r) => !r)}
            style={styles.adornment}
          >
            <Icon name={revealed ? 'eye-off' : 'eye'} size={sizes.iconMd} color={colors.muted} />
          </Pressable>
        ) : null}
        {suffix ? <View style={styles.adornment}>{suffix}</View> : null}
      </View>
      {message || maxLength ? (
        <View style={styles.footer}>
          <Text
            variant="caption"
            tone={error ? 'danger' : 'muted'}
            style={styles.message}
            accessibilityLiveRegion={error ? 'polite' : 'none'}
          >
            {message}
          </Text>
          {maxLength ? (
            <Text variant="caption" tone="muted">
              {length}/{maxLength}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: sizes.inputHeight,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  prefix: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRightWidth: sizes.borderWidth,
  },
  input: { flex: 1, minHeight: sizes.inputHeight, paddingHorizontal: spacing.md, fontSize: 15 },
  adornment: {
    minWidth: spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
    paddingRight: spacing.sm,
  },
  footer: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  message: { flex: 1 },
});
