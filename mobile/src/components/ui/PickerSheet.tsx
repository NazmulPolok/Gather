import { Icon } from '@/components/icons/Icon';
import { useTheme } from '@/theme/ThemeProvider';

import { ListRow } from './ListRow';
import { Sheet } from './Sheet';

export type PickerOption<T extends string> = { value: T; label: string; description?: string };

/** Replaces native `<select>` / platform pickers. */
export function PickerSheet<T extends string>({
  visible,
  onClose,
  title,
  options,
  value,
  onChange,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  options: readonly PickerOption<T>[];
  value: T;
  onChange: (next: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {options.map((o) => (
        <ListRow
          key={o.value}
          title={o.label}
          subtitle={o.description}
          trailing={o.value === value ? <Icon name="check" color={colors.primary} /> : undefined}
          onPress={() => {
            onChange(o.value);
            onClose();
          }}
        />
      ))}
    </Sheet>
  );
}
