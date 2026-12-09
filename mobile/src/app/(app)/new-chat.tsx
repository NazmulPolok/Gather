import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import type { JoinPolicy } from '@/api/types/chat';
import { chatApi } from '@/auth/session';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { OptionCard } from '@/components/ui/OptionCard';
import { SearchBar } from '@/components/ui/SearchBar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { isInviteCode, normalizeInviteCode } from '@/features/chat/inbox';
import { spacing } from '@/theme/tokens';

type Mode = 'direct' | 'group' | 'join';
const MODES = [
  { value: 'direct', label: 'Direct' },
  { value: 'group', label: 'New group' },
  { value: 'join', label: 'Join' },
] as const;

const GROUP_NAME_MAX = 60;

function useDebounced(value: string, ms: number): string {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function NewChatScreen() {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>('direct');
  const [busy, setBusy] = useState(false);

  const openChat = (groupId: number) => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.groups });
    router.replace({ pathname: '/chat/[id]', params: { id: String(groupId) } });
  };

  // Direct
  const [people, setPeople] = useState('');
  const term = useDebounced(people.trim(), 300);
  const results = useQuery({
    queryKey: ['user-search', term],
    queryFn: () => chatApi.searchUsers(term),
    enabled: term.length >= 2,
  });
  const startDirect = async (peerId: number) => {
    setBusy(true);
    try {
      openChat((await chatApi.openDirect(peerId)).id);
    } catch (e) {
      toast.show(userMessage(e), 'error');
      setBusy(false);
    }
  };

  // Group
  const [name, setName] = useState('');
  const [policy, setPolicy] = useState<JoinPolicy>('open');
  const createGroup = async () => {
    setBusy(true);
    try {
      openChat((await chatApi.createGroup(name.trim(), policy)).id);
    } catch (e) {
      toast.show(userMessage(e), 'error');
      setBusy(false);
    }
  };

  // Join
  const [code, setCode] = useState('');
  const [suggestion, setSuggestion] = useState<string | null>(null);
  useEffect(() => {
    if (mode !== 'join') return;
    void Clipboard.getStringAsync()
      .then((text) => {
        const candidate = normalizeInviteCode(text);
        setSuggestion(isInviteCode(candidate) && text.trim().length <= 16 ? candidate : null);
      })
      .catch(() => setSuggestion(null));
  }, [mode]);
  const join = async () => {
    setBusy(true);
    try {
      const { status } = await chatApi.joinByCode(code);
      void queryClient.invalidateQueries({ queryKey: queryKeys.groups });
      if (status === 'pending') {
        toast.show('Request sent. An admin needs to approve it.', 'success');
        router.back();
      } else {
        toast.show('You joined the group.', 'success');
        router.back();
      }
    } catch (e) {
      toast.show(userMessage(e), 'error');
      setBusy(false);
    }
  };

  return (
    <Screen keyboard>
      <ScreenHeader title="New chat" onBack={() => router.back()} />
      <View style={styles.pad}>
        <SegmentedControl segments={MODES} value={mode} onChange={setMode} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {mode === 'direct' ? (
          <>
            <SearchBar
              value={people}
              onChangeText={setPeople}
              placeholder="Search people by name or username"
              autoFocus
            />
            {term.length < 2 ? (
              <Text tone="muted">Type at least 2 characters.</Text>
            ) : results.isPending ? (
              <Text tone="muted">Searching...</Text>
            ) : results.isError ? (
              <Text tone="danger">{userMessage(results.error)}</Text>
            ) : results.data.length === 0 ? (
              <EmptyState
                icon="users"
                title="No people found"
                message="Check the spelling and try again."
              />
            ) : (
              results.data.map((u) => (
                <ListRow
                  key={u.id}
                  title={`${u.firstName} ${u.lastName}`.trim() || u.username}
                  subtitle={`@${u.username}`}
                  leading={<Avatar name={u.firstName || u.username} uri={u.avatarUrl} />}
                  disabled={busy}
                  onPress={() => void startDirect(u.id)}
                />
              ))
            )}
          </>
        ) : null}
        {mode === 'group' ? (
          <>
            <TextField
              label="Group name"
              value={name}
              onChangeText={setName}
              maxLength={GROUP_NAME_MAX}
              autoCapitalize="words"
              returnKeyType="done"
            />
            <Text weight="semibold">Who can join</Text>
            <OptionCard
              title="Open"
              tagline="Anyone with the invite code joins right away."
              icon="globe"
              selected={policy === 'open'}
              onPress={() => setPolicy('open')}
            />
            <OptionCard
              title="Approval required"
              tagline="Admins approve each request to join."
              icon="lock"
              selected={policy === 'approval'}
              onPress={() => setPolicy('approval')}
            />
            <Button
              label="Create group"
              fullWidth
              loading={busy}
              disabled={name.trim().length < 2}
              onPress={() => void createGroup()}
            />
          </>
        ) : null}
        {mode === 'join' ? (
          <>
            <TextField
              label="Invite code"
              helper="8 letters or numbers"
              value={code}
              onChangeText={(t) => setCode(normalizeInviteCode(t))}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={8}
              returnKeyType="go"
              onSubmitEditing={() => isInviteCode(code) && void join()}
            />
            {suggestion && suggestion !== code ? (
              <Button
                label={`Paste ${suggestion}`}
                variant="secondary"
                icon="copy"
                onPress={() => setCode(suggestion)}
              />
            ) : null}
            <Button
              label="Join group"
              fullWidth
              loading={busy}
              disabled={!isInviteCode(code)}
              onPress={() => void join()}
            />
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  content: { padding: spacing.lg, gap: spacing.lg },
});
