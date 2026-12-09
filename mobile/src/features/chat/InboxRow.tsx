import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { CountBadge } from '@/components/ui/Badge';
import { Text } from '@/components/ui/Text';
import { formatInboxTime } from '@/lib/time';
import { useTheme } from '@/theme/ThemeProvider';
import { sizes, spacing } from '@/theme/tokens';

import { chatAvatarUri } from './chatTitle';
import { previewLine, type InboxItem } from './inbox';

function InboxRowBase({
  item,
  onPress,
  onLongPress,
}: {
  item: InboxItem;
  onPress: (item: InboxItem) => void;
  onLongPress: (item: InboxItem) => void;
}) {
  const { colors } = useTheme();
  const unread = item.unreadCount > 0;
  const time = item.lastMessage ? formatInboxTime(item.lastMessage.createdAt) : '';
  const preview = previewLine(item);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${unread ? `${item.unreadCount} unread. ` : ''}${preview}. ${time}`}
      accessibilityHint="Opens the conversation. Long press for more actions."
      onPress={() => onPress(item)}
      onLongPress={() => onLongPress(item)}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: sizes.touch + spacing.lg,
          backgroundColor: pressed ? colors.neutralTint : 'transparent',
        },
      ]}
    >
      <Avatar name={item.title} uri={chatAvatarUri(item.group)} size={sizes.avatarMd + 4} />
      <View style={styles.body}>
        <View style={styles.line}>
          <Text weight={unread ? 'bold' : 'semibold'} numberOfLines={1} style={styles.title}>
            {item.title}
          </Text>
          <Text variant="caption" tone={unread ? 'primary' : 'muted'}>
            {time}
          </Text>
        </View>
        <View style={styles.line}>
          <Text
            variant="footnote"
            tone={unread ? 'ink' : 'muted'}
            weight={unread ? 'medium' : 'regular'}
            numberOfLines={1}
            style={styles.title}
          >
            {preview}
          </Text>
          {item.group.isMuted ? (
            <Icon name="bell-off" size={sizes.iconSm} color={colors.muted} />
          ) : null}
          {item.group.pinnedMessageId ? (
            <Icon name="pin" size={sizes.iconSm} color={colors.muted} />
          ) : null}
          <CountBadge count={item.unreadCount} />
        </View>
      </View>
    </Pressable>
  );
}

export const InboxRow = memo(InboxRowBase);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  body: { flex: 1, gap: spacing.xxs },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
});
