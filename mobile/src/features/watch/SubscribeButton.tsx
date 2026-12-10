import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Community } from '@/api/types/feed';
import type { BellLevel } from '@/api/types/watch';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { PickerSheet } from '@/components/ui/PickerSheet';
import { spacing } from '@/theme/tokens';

import { useSetBell, useSubscription, useToggleSubscribe } from './queries';

const BELL_OPTIONS = [
  { value: 'all', label: 'All', description: 'Notify me about every new video' },
  { value: 'personalized', label: 'Personalized', description: 'Only some notifications' },
  { value: 'none', label: 'None', description: 'No notifications' },
] as const;

/** Subscribe with a bell. Hidden for channels the user manages (they cannot meaningfully subscribe to their own). */
export function SubscribeButton({ community }: { community: Community }) {
  const sub = useSubscription(community.slug);
  const toggle = useToggleSubscribe();
  const bell = useSetBell();
  const [picker, setPicker] = useState(false);

  if (community.isAdmin) return null;
  const subscribed = !!sub;

  return (
    <View style={styles.row}>
      <Button
        label={subscribed ? 'Subscribed' : 'Subscribe'}
        size="sm"
        variant={subscribed ? 'secondary' : 'primary'}
        onPress={() => toggle.mutate(community.slug)}
        disabled={toggle.isPending}
      />
      {subscribed ? (
        <IconButton
          icon={sub?.level === 'none' ? 'bell-off' : 'bell'}
          label={`Notifications: ${sub?.level ?? 'all'}. Change`}
          onPress={() => setPicker(true)}
        />
      ) : null}
      <PickerSheet<BellLevel>
        visible={picker}
        onClose={() => setPicker(false)}
        title="Notifications"
        options={BELL_OPTIONS}
        value={sub?.level ?? 'all'}
        onChange={(level) => bell.mutate({ slug: community.slug, level })}
      />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs } });
