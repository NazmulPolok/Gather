// Design gallery: every component, state and theme. Reachable only in development builds.
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';

import { Icon, ICONS, type IconName } from '@/components/icons/Icon';
import { IconTile, type Tone } from '@/components/icons/IconTile';
import { ReactionBadge } from '@/components/icons/ReactionBadge';
import { ActionSheet } from '@/components/ui/ActionSheet';
import { Avatar, AvatarStack } from '@/components/ui/Avatar';
import { Badge, CountBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { Divider } from '@/components/ui/Divider';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Lightbox } from '@/components/ui/Lightbox';
import { ListRow } from '@/components/ui/ListRow';
import { OfflineBanner } from '@/components/ui/OfflineBanner';
import { OptionCard } from '@/components/ui/OptionCard';
import { PickerSheet } from '@/components/ui/PickerSheet';
import { SearchBar } from '@/components/ui/SearchBar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { TabBar } from '@/components/layout/TabBar';
import { useTheme, useThemePreference, type ThemePreference } from '@/theme/ThemeProvider';
import { reactionColors, spacing, type ReactionType } from '@/theme/tokens';

const THEME_SEGMENTS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const;

const TONES: readonly Tone[] = ['brand', 'danger', 'success', 'warning', 'neutral'];
const REACTIONS = Object.keys(reactionColors) as ReactionType[];
const TABS = [
  { key: 'feed', label: 'Feed', icon: 'news' },
  { key: 'chats', label: 'Chats', icon: 'message', badge: 3 },
  { key: 'watch', label: 'Watch', icon: 'play' },
  { key: 'shop', label: 'Shop', icon: 'shop' },
  { key: 'profile', label: 'Profile', icon: 'user' },
] as const;
const PICKER = [
  { value: 'open', label: 'Open', description: 'Anyone with the code can join' },
  { value: 'approval', label: 'Approval', description: 'Admins approve each request' },
] as const;
const SAMPLE_IMAGE = 'https://picsum.photos/seed/gather/800/600';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="title" heading weight="bold">
        {title}
      </Text>
      {children}
    </View>
  );
}

export default function Gallery() {
  const router = useRouter();
  const toast = useToast();
  const { scheme } = useTheme();
  const { preference, setPreference } = useThemePreference();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('my_page');
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('feed');
  const [segment, setSegment] = useState<'all' | 'groups'>('all');
  const [option, setOption] = useState<'open' | 'approval'>('open');
  const [chip, setChip] = useState(true);
  const [actions, setActions] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [picker, setPicker] = useState(false);
  const [lightbox, setLightbox] = useState(false);

  if (!__DEV__) return <Redirect href="/" />;

  return (
    <Screen edges={['top']}>
      <ScreenHeader
        title="Design gallery"
        large
        scrollY={scrollY}
        onBack={() => router.back()}
        trailing={
          <IconButton
            icon="bell"
            label="Notifications"
            onPress={() => toast.show('Bell pressed')}
          />
        }
      />
      <Animated.ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={onScroll}
      >
        <Section title={`Theme (${scheme})`}>
          <SegmentedControl
            segments={THEME_SEGMENTS}
            value={preference}
            onChange={(v: ThemePreference) => setPreference(v)}
          />
        </Section>

        <Section title="Typography">
          <Text variant="display" heading weight="bold">
            Display
          </Text>
          <Text variant="headline" heading weight="bold">
            Headline
          </Text>
          <Text variant="title" heading weight="semibold">
            Title
          </Text>
          <Text variant="bodyLarge">Body large</Text>
          <Text>Body text in the system font.</Text>
          <Text variant="footnote" tone="muted">
            Footnote, muted
          </Text>
          <Text variant="caption" tone="muted">
            Caption, muted
          </Text>
        </Section>

        <Section title="Buttons">
          <View style={styles.row}>
            <Button label="Primary" onPress={() => toast.show('Saved', 'success')} />
            <Button label="Secondary" variant="secondary" icon="plus" onPress={() => undefined} />
            <Button label="Ghost" variant="ghost" onPress={() => undefined} />
          </View>
          <View style={styles.row}>
            <Button
              label="Delete"
              variant="destructive"
              icon="trash"
              onPress={() => toast.show('Failed', 'error')}
            />
            <Button label="Loading" loading onPress={() => undefined} />
            <Button label="Disabled" disabled onPress={() => undefined} />
          </View>
          <View style={styles.row}>
            <Button label="Small" size="sm" onPress={() => undefined} />
            <Button label="Large" size="lg" onPress={() => undefined} />
          </View>
          <Button label="Full width" fullWidth onPress={() => undefined} />
        </Section>

        <Section title="Icons and tiles">
          <View style={styles.row}>
            {(Object.keys(ICONS) as IconName[]).map((n) => (
              <Icon key={n} name={n} />
            ))}
          </View>
          <View style={styles.row}>
            {TONES.map((t) => (
              <IconTile key={t} name="info" tone={t} />
            ))}
            <IconTile name="user" shape="circle" />
          </View>
          <View style={styles.row}>
            {REACTIONS.map((r) => (
              <ReactionBadge key={r} type={r} />
            ))}
          </View>
        </Section>

        <Section title="Inputs">
          <TextField
            label="Display name"
            value={name}
            onChangeText={setName}
            maxLength={40}
            clearable
            helper="Shown on your profile"
          />
          <TextField
            label="Page address"
            prefix="gather.app/c/"
            value={slug}
            onChangeText={setSlug}
            autoCapitalize="none"
            helper="Lowercase letters, numbers, underscores"
          />
          <TextField label="Password" password value="secret" onChangeText={() => undefined} />
          <TextField
            label="With error"
            value="ab"
            onChangeText={() => undefined}
            error="Must be at least 3 characters"
          />
          <TextField
            label="Disabled"
            value="Read only"
            editable={false}
            onChangeText={() => undefined}
          />
          <SearchBar value={query} onChangeText={setQuery} placeholder="Search people" />
        </Section>

        <Section title="Selection">
          <SegmentedControl
            segments={[
              { value: 'all', label: 'All' },
              { value: 'groups', label: 'Groups' },
            ]}
            value={segment}
            onChange={setSegment}
          />
          <View style={styles.row}>
            <Chip label="Recent" selected={chip} onPress={() => setChip(true)} />
            <Chip label="Top" selected={!chip} onPress={() => setChip(false)} />
          </View>
          <OptionCard
            title="Open"
            tagline="Anyone with the code can join"
            icon="globe"
            selected={option === 'open'}
            onPress={() => setOption('open')}
          />
          <OptionCard
            title="Approval"
            tagline="Admins approve each request"
            icon="lock"
            selected={option === 'approval'}
            onPress={() => setOption('approval')}
          />
        </Section>

        <Section title="People and rows">
          <View style={styles.row}>
            <Avatar name="Ada Lovelace" />
            <Avatar name="Grace Hopper" online />
            <Avatar name="Single" size={64} />
            <AvatarStack
              people={[{ name: 'Ada Lovelace' }, { name: 'Grace Hopper' }, { name: 'Alan Turing' }]}
            />
          </View>
          <View style={styles.row}>
            <Badge label="Owner" />
            <Badge label="Admin" tone="success" />
            <Badge label="Pending" tone="warning" />
            <CountBadge count={4} />
            <CountBadge count={120} tone="danger" />
          </View>
          <Card padded={false}>
            <ListRow
              title="Notifications"
              subtitle="Push and in-app"
              leading={<IconTile name="bell" size={36} />}
              chevron
              onPress={() => undefined}
            />
            <Divider inset={64} />
            <ListRow
              title="Sign out"
              destructive
              leading={<IconTile name="log-out" tone="danger" size={36} />}
              onPress={() => setConfirm(true)}
            />
          </Card>
        </Section>

        <Section title="Feedback states">
          <OfflineBanner visible />
          <Card>
            <View style={styles.skeletons}>
              <Skeleton width={160} height={14} />
              <Skeleton height={12} />
              <Skeleton width="70%" height={12} />
            </View>
          </Card>
          <Card>
            <EmptyState
              icon="message"
              title="No chats yet"
              message="Start a conversation with a friend."
              actionLabel="New chat"
              onAction={() => undefined}
            />
          </Card>
          <Card>
            <ErrorState onRetry={() => toast.show('Retrying')} />
          </Card>
        </Section>

        <Section title="Sheets and overlays">
          <View style={styles.row}>
            <Button label="Action sheet" variant="secondary" onPress={() => setActions(true)} />
            <Button label="Picker" variant="secondary" onPress={() => setPicker(true)} />
            <Button label="Typed confirm" variant="secondary" onPress={() => setConfirm(true)} />
            <Button label="Lightbox" variant="secondary" onPress={() => setLightbox(true)} />
          </View>
        </Section>

        <Section title="Tab bar">
          <Card padded={false}>
            <TabBar items={TABS} activeKey={tab} onSelect={setTab} />
          </Card>
        </Section>
      </Animated.ScrollView>

      <ActionSheet
        visible={actions}
        onClose={() => setActions(false)}
        title="Message"
        actions={[
          { key: 'reply', label: 'Reply', icon: 'reply', onPress: () => toast.show('Reply') },
          {
            key: 'copy',
            label: 'Copy',
            icon: 'copy',
            onPress: () => toast.show('Copied', 'success'),
          },
          {
            key: 'delete',
            label: 'Delete',
            icon: 'trash',
            destructive: true,
            onPress: () => toast.show('Deleted', 'error'),
          },
        ]}
      />
      <PickerSheet
        visible={picker}
        onClose={() => setPicker(false)}
        title="Join policy"
        options={PICKER}
        value={option}
        onChange={setOption}
      />
      <ConfirmSheet
        visible={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          toast.show('Confirmed', 'success');
        }}
        title="Delete page?"
        message="This cannot be undone."
        confirmLabel="Delete"
        destructive
        typedConfirmation="my_page"
      />
      <Lightbox uri={SAMPLE_IMAGE} visible={lightbox} onClose={() => setLightbox(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xxl, paddingBottom: spacing.huge },
  section: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  skeletons: { gap: spacing.sm },
});
