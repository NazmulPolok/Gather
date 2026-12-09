import { View } from 'react-native';

import type { Message } from '@/api/types/chat';
import { Avatar } from '@/components/ui/Avatar';
import { ListRow } from '@/components/ui/ListRow';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';

import { useMembers } from './queries';

/** Who reacted with what. Names come from the member list; unknown users show as "Member". */
export function ReactionsSheet({
  message,
  onClose,
}: {
  message: Message | null;
  onClose: () => void;
}) {
  const members = useMembers(message?.groupId ?? 0, !!message);
  const names = new Map(
    (members.data ?? []).map((m) => [
      String(m.userId),
      `${m.firstName} ${m.lastName}`.trim() || m.username,
    ]),
  );
  const rows = Object.entries(message?.reactions ?? {});
  return (
    <Sheet visible={!!message} onClose={onClose} title="Reactions">
      <View>
        {rows.length === 0 ? (
          <Text tone="muted" style={{ padding: 16 }}>
            No reactions yet.
          </Text>
        ) : (
          rows.map(([userId, emoji]) => {
            const name = names.get(userId) ?? 'Member';
            return (
              <ListRow
                key={userId}
                title={name}
                leading={<Avatar name={name} size={36} />}
                trailing={<Text variant="title">{emoji}</Text>}
              />
            );
          })
        )}
      </View>
    </Sheet>
  );
}
