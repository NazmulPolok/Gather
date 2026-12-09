import { View } from 'react-native';

import type { IconName } from '@/components/icons/Icon';
import { IconTile } from '@/components/icons/IconTile';

import { ListRow } from './ListRow';
import { Sheet } from './Sheet';

export type SheetAction = {
  key: string;
  label: string;
  icon: IconName;
  destructive?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

export function ActionSheet({
  visible,
  onClose,
  title,
  actions,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  actions: readonly SheetAction[];
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View>
        {actions.map((a) => (
          <ListRow
            key={a.key}
            title={a.label}
            destructive={a.destructive}
            disabled={a.disabled}
            leading={<IconTile name={a.icon} tone={a.destructive ? 'danger' : 'brand'} size={36} />}
            onPress={() => {
              onClose();
              a.onPress();
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}
