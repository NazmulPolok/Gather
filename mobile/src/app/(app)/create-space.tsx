import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { isApiError, userMessage } from '@/api/errors';
import { feedApi } from '@/auth/session';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { OptionCard } from '@/components/ui/OptionCard';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { env } from '@/config/env';
import { normalizeSlug, slugFromName, validateSlug } from '@/features/feed/feedLogic';
import { spacing } from '@/theme/tokens';

const NAME_MAX = 64;
const DESC_MAX = 1000;

export default function CreateSpaceScreen() {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const [privacy, setPrivacy] = useState<'public' | 'private'>('public');
  const [joinRule, setJoinRule] = useState<'open' | 'approval'>('open');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | undefined>();

  const effectiveSlug = slugTouched ? slug : slugFromName(name);
  const slugError = effectiveSlug ? validateSlug(effectiveSlug) : null;
  const ready = name.trim().length >= 2 && effectiveSlug.length > 0 && !slugError;
  const host = env.apiUrl.replace(/^https?:\/\//, '');

  const submit = async () => {
    setBusy(true);
    setServerError(undefined);
    try {
      const created = await feedApi.createCommunity({
        name: name.trim(),
        slug: effectiveSlug,
        description: description.trim() || null,
        privacy,
        joinRule: privacy === 'private' ? joinRule : 'open',
      });
      void qc.invalidateQueries({ queryKey: ['communities'] });
      toast.show('Space created', 'success');
      router.replace({ pathname: '/space/[slug]', params: { slug: created.slug } });
    } catch (e) {
      setServerError(
        isApiError(e) && e.status === 409 ? 'That address is already taken.' : userMessage(e),
      );
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']} keyboard>
      <ScreenHeader title="Create a space" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text weight="semibold">Type</Text>
        <OptionCard
          title="Public page"
          tagline="Anyone can find it and read its posts."
          icon="globe"
          selected={privacy === 'public'}
          onPress={() => setPrivacy('public')}
        />
        <OptionCard
          title="Private community"
          tagline="Members only, with optional approval."
          icon="lock"
          selected={privacy === 'private'}
          onPress={() => setPrivacy('private')}
        />

        {privacy === 'private' ? (
          <>
            <Text weight="semibold">Who can join</Text>
            <OptionCard
              title="Anyone can join"
              tagline="Joining is instant."
              icon="users"
              selected={joinRule === 'open'}
              onPress={() => setJoinRule('open')}
            />
            <OptionCard
              title="Admin approval"
              tagline="People request to join; you approve them."
              icon="check"
              selected={joinRule === 'approval'}
              onPress={() => setJoinRule('approval')}
            />
          </>
        ) : null}

        <TextField
          label="Name"
          value={name}
          onChangeText={setName}
          maxLength={NAME_MAX}
          helper={`${name.length}/${NAME_MAX}`}
        />
        <TextField
          label="Address"
          value={slugTouched ? slug : effectiveSlug}
          onChangeText={(v) => {
            setSlugTouched(true);
            setSlug(normalizeSlug(v));
          }}
          autoCapitalize="none"
          autoCorrect={false}
          prefix={`${host}/`}
          error={slugError && effectiveSlug ? slugError : serverError}
          helper="2 to 32 characters: lowercase letters, numbers and underscores."
        />
        <TextField
          label="Description (optional)"
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={DESC_MAX}
          helper={`${description.length}/${DESC_MAX}`}
        />

        <Text weight="semibold">Preview</Text>
        <Card>
          <View style={styles.preview}>
            <Avatar name={name || 'Space'} size={48} />
            <View style={styles.flex}>
              <Text weight="semibold">{name.trim() || 'Your space'}</Text>
              <Text variant="caption" tone="muted">
                {privacy === 'private' ? 'Private community' : 'Public page'} · 1 member
              </Text>
              {description.trim() ? <Text numberOfLines={2}>{description.trim()}</Text> : null}
            </View>
          </View>
        </Card>
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label="Create space"
          fullWidth
          loading={busy}
          disabled={!ready}
          onPress={() => void submit()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  preview: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  footer: { padding: spacing.md },
});
