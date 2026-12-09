import { useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import type { JoinPolicy } from '@/api/types/chat';
import { uploadFile } from '@/api/upload';
import { chatApi, ensureFreshToken } from '@/auth/session';
import { useSessionStore } from '@/auth/sessionStore';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { ActionSheet } from '@/components/ui/ActionSheet';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { OptionCard } from '@/components/ui/OptionCard';
import { PickerSheet } from '@/components/ui/PickerSheet';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { env } from '@/config/env';
import {
  canApprove,
  canChangeChatSettings,
  canChangeRole,
  canEditGroup,
  canRemoveMember,
  isAdmin,
  roleLabel,
  type Member,
} from '@/features/chat/adminRules';
import { chatAvatarUri, chatTitle } from '@/features/chat/chatTitle';
import { openSettings, pickFromLibrary } from '@/features/chat/pickers';
import { useFriendStatus, useGroups, useMembers } from '@/features/chat/queries';
import { MAX_IMAGE_BYTES } from '@/features/chat/uploadRules';
import { spacing } from '@/theme/tokens';

const TIMER_OPTIONS = [
  { value: '0', label: 'Off' },
  { value: '86400', label: '24 hours' },
  { value: '259200', label: '3 days' },
  { value: '604800', label: '7 days' },
] as const;

function timerLabel(seconds: number): string {
  return (
    TIMER_OPTIONS.find((o) => o.value === String(seconds))?.label ??
    `${Math.round(seconds / 3600)} hours`
  );
}

export default function ChatInfoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const groupId = Number(id);
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const groups = useGroups();
  const group = groups.data?.find((g) => g.id === groupId);
  const direct = group?.groupType === 'direct';
  const membersQuery = useMembers(groupId);
  const friend = useFriendStatus(direct ? (group?.directPeer?.id ?? null) : null);

  const [renameOpen, setRenameOpen] = useState(false);
  const [name, setName] = useState('');
  const [policyOpen, setPolicyOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [memberMenu, setMemberMenu] = useState<Member | null>(null);
  const [removeFor, setRemoveFor] = useState<Member | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!group || !user) {
    return (
      <Screen>
        <ScreenHeader title="Chat info" onBack={() => router.back()} />
        {groups.isPending ? null : (
          <ErrorState title="Chat not found" message="It may have been removed." />
        )}
      </Screen>
    );
  }

  const members = membersQuery.data ?? [];
  const ctx = { group, selfId: user.id, members };
  const admin = isAdmin(ctx);
  const title = chatTitle(group);
  const active = members.filter((m) => m.status === 'active');
  const pending = members.filter((m) => m.status === 'pending');
  const refreshGroups = () => queryClient.invalidateQueries({ queryKey: queryKeys.groups });
  const refreshMembers = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.members(groupId) });

  const run = async (work: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try {
      await work();
      if (success) toast.show(success, 'success');
    } catch (e) {
      toast.show(userMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const changeAvatar = async () => {
    const result = await pickFromLibrary();
    if (result.status === 'denied') {
      toast.show(result.message, 'error');
      openSettings();
      return;
    }
    const file = result.status === 'picked' ? result.files[0] : undefined;
    if (!file) return;
    if (file.size !== null && file.size > MAX_IMAGE_BYTES) {
      toast.show('That photo is too large. The limit is 15 MB.', 'error');
      return;
    }
    await run(async () => {
      const handle = uploadFile({
        url: `${env.apiUrl}/api/groups/${groupId}/avatar`,
        token: await ensureFreshToken(),
        file: { uri: file.uri, name: file.name, mimeType: file.mimeType ?? 'image/jpeg' },
      });
      await handle.promise;
      await refreshGroups();
    }, 'Group photo updated');
  };

  const shareInvite = () =>
    void Share.share({
      message: `Join "${group.name}" on Gather with invite code ${group.inviteCode}`,
    });

  const leave = () =>
    void run(async () => {
      await chatApi.leave(groupId);
      await refreshGroups();
      router.dismissAll();
      router.replace('/chats');
    });

  const blocked = friend.data?.status === 'blocked';
  const peerId = group.directPeer?.id;

  return (
    <Screen>
      <ScreenHeader title={direct ? 'Contact info' : 'Group info'} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Avatar name={title} uri={chatAvatarUri(group)} size={96} />
          <Text variant="title" heading weight="bold" style={styles.center}>
            {title}
          </Text>
          {direct && group.directPeer ? (
            <Text tone="muted">@{group.directPeer.username}</Text>
          ) : (
            <Text tone="muted">{`${active.length} member${active.length === 1 ? '' : 's'}`}</Text>
          )}
          {canEditGroup(ctx) ? (
            <View style={styles.row}>
              <Button
                label="Change photo"
                size="sm"
                variant="secondary"
                disabled={busy}
                onPress={() => void changeAvatar()}
              />
              <Button
                label="Rename"
                size="sm"
                variant="secondary"
                onPress={() => {
                  setName(group.name);
                  setRenameOpen(true);
                }}
              />
            </View>
          ) : null}
        </View>

        {!direct ? (
          <>
            <ListRow
              title="Invite code"
              subtitle={group.inviteCode}
              trailing={
                <View style={styles.row}>
                  <Button
                    label="Copy"
                    size="sm"
                    variant="ghost"
                    onPress={() => {
                      void Clipboard.setStringAsync(group.inviteCode);
                      toast.show('Invite code copied', 'success');
                    }}
                  />
                  <Button label="Share" size="sm" variant="ghost" onPress={shareInvite} />
                </View>
              }
            />
            <ListRow
              title="Who can join"
              subtitle={
                group.joinPolicy === 'open' ? 'Anyone with the code' : 'Admins approve requests'
              }
              chevron={canEditGroup(ctx)}
              disabled={!canEditGroup(ctx)}
              onPress={() => setPolicyOpen(true)}
            />
          </>
        ) : null}

        <ListRow
          title="Disappearing messages"
          subtitle={
            canChangeChatSettings(ctx)
              ? timerLabel(group.disappearingTimer)
              : `${timerLabel(group.disappearingTimer)} (admins can change this)`
          }
          chevron={canChangeChatSettings(ctx)}
          disabled={!canChangeChatSettings(ctx)}
          onPress={() => setTimerOpen(true)}
        />
        <ListRow
          title={group.isMuted ? 'Unmute notifications' : 'Mute notifications'}
          onPress={() =>
            void run(async () => {
              await chatApi.toggleMute(groupId);
              await refreshGroups();
            })
          }
        />
        <ListRow
          title={group.isArchived ? 'Unarchive chat' : 'Archive chat'}
          onPress={() =>
            void run(async () => {
              await chatApi.toggleArchive(groupId);
              await refreshGroups();
            })
          }
        />

        {!direct && pending.length > 0 && canApprove(ctx) ? (
          <View style={styles.section}>
            <Text weight="semibold">{`Join requests (${pending.length})`}</Text>
            {pending.map((m) => (
              <ListRow
                key={m.userId}
                title={`${m.firstName} ${m.lastName}`.trim() || m.username}
                subtitle={`@${m.username}`}
                leading={<Avatar name={m.firstName || m.username} uri={m.avatarUrl} size={40} />}
                trailing={
                  <View style={styles.row}>
                    <Button
                      label="Decline"
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onPress={() =>
                        void run(async () => {
                          await chatApi.removeMember(groupId, m.userId);
                          await refreshMembers();
                        })
                      }
                    />
                    <Button
                      label="Approve"
                      size="sm"
                      disabled={busy}
                      onPress={() =>
                        void run(async () => {
                          await chatApi.approveMember(groupId, m.userId);
                          await refreshMembers();
                        }, 'Member approved')
                      }
                    />
                  </View>
                }
              />
            ))}
          </View>
        ) : null}

        <View style={styles.section}>
          <Text weight="semibold">Members</Text>
          {membersQuery.isError ? (
            <ErrorState
              message={userMessage(membersQuery.error)}
              onRetry={() => void membersQuery.refetch()}
            />
          ) : (
            active.map((m) => {
              const label = roleLabel(ctx, m);
              const manage = !direct && (canRemoveMember(ctx, m).allowed || canChangeRole(ctx, m));
              return (
                <ListRow
                  key={m.userId}
                  title={`${m.firstName} ${m.lastName}`.trim() || m.username}
                  subtitle={m.userId === user.id ? 'You' : `@${m.username}`}
                  leading={
                    <Avatar
                      name={m.firstName || m.username}
                      uri={m.avatarUrl}
                      size={40}
                      online={m.isOnline}
                    />
                  }
                  trailing={
                    label ? (
                      <Badge label={label} tone={label === 'Owner' ? 'brand' : 'neutral'} />
                    ) : undefined
                  }
                  chevron={manage && m.userId !== user.id}
                  onPress={manage && m.userId !== user.id ? () => setMemberMenu(m) : undefined}
                />
              );
            })
          )}
        </View>

        <View style={styles.section}>
          {direct && peerId ? (
            <ListRow
              title={blocked ? 'Unblock' : 'Block'}
              destructive={!blocked}
              onPress={() =>
                blocked
                  ? void run(async () => {
                      await chatApi.unblock(peerId);
                      await friend.refetch();
                    }, 'Unblocked')
                  : setBlockOpen(true)
              }
            />
          ) : null}
          <ListRow
            title={direct ? 'Delete chat' : 'Leave group'}
            destructive
            onPress={() => setLeaveOpen(true)}
          />
        </View>
      </ScrollView>

      <Sheet visible={renameOpen} onClose={() => setRenameOpen(false)} title="Rename group">
        <View style={styles.sheetBody}>
          <TextField label="Group name" value={name} onChangeText={setName} maxLength={100} />
          <Button
            label="Save"
            fullWidth
            loading={busy}
            disabled={name.trim().length < 1}
            onPress={() =>
              void run(async () => {
                await chatApi.updateGroup(groupId, { name: name.trim() });
                await refreshGroups();
                setRenameOpen(false);
              })
            }
          />
        </View>
      </Sheet>
      <Sheet
        visible={policyOpen && canEditGroup(ctx)}
        onClose={() => setPolicyOpen(false)}
        title="Who can join"
      >
        <View style={styles.sheetBody}>
          {(['open', 'approval'] as JoinPolicy[]).map((p) => (
            <OptionCard
              key={p}
              title={p === 'open' ? 'Open' : 'Approval required'}
              tagline={
                p === 'open'
                  ? 'Anyone with the invite code joins right away.'
                  : 'Admins approve each request.'
              }
              icon={p === 'open' ? 'globe' : 'lock'}
              selected={group.joinPolicy === p}
              onPress={() =>
                void run(async () => {
                  await chatApi.updateGroup(groupId, { joinPolicy: p });
                  await refreshGroups();
                  setPolicyOpen(false);
                })
              }
            />
          ))}
        </View>
      </Sheet>
      <PickerSheet
        visible={timerOpen && canChangeChatSettings(ctx)}
        onClose={() => setTimerOpen(false)}
        title="Disappearing messages"
        options={TIMER_OPTIONS}
        value={String(group.disappearingTimer) as (typeof TIMER_OPTIONS)[number]['value']}
        onChange={(v) =>
          void run(async () => {
            await chatApi.setDisappearing(groupId, Number(v));
            await refreshGroups();
          })
        }
      />
      <ActionSheet
        visible={!!memberMenu}
        onClose={() => setMemberMenu(null)}
        title={memberMenu ? `${memberMenu.firstName} ${memberMenu.lastName}`.trim() : undefined}
        actions={
          memberMenu
            ? [
                ...(canChangeRole(ctx, memberMenu)
                  ? [
                      {
                        key: 'role',
                        label: memberMenu.role === 'admin' ? 'Remove as admin' : 'Make admin',
                        icon: 'user' as const,
                        onPress: () =>
                          void run(async () => {
                            await chatApi.setRole(
                              groupId,
                              memberMenu.userId,
                              memberMenu.role === 'admin' ? 'member' : 'admin',
                            );
                            await refreshMembers();
                          }),
                      },
                    ]
                  : []),
                ...(canRemoveMember(ctx, memberMenu).allowed
                  ? [
                      {
                        key: 'remove',
                        label: 'Remove from group',
                        icon: 'trash' as const,
                        destructive: true,
                        onPress: () => setRemoveFor(memberMenu),
                      },
                    ]
                  : []),
              ]
            : []
        }
      />
      <ConfirmSheet
        visible={!!removeFor}
        onClose={() => setRemoveFor(null)}
        title={`Remove ${removeFor ? `${removeFor.firstName} ${removeFor.lastName}`.trim() || removeFor.username : ''}?`}
        message="They will lose access to this group and its messages. They can rejoin with the invite code."
        confirmLabel="Remove"
        destructive
        loading={busy}
        onConfirm={() => {
          const target = removeFor;
          setRemoveFor(null);
          if (target)
            void run(async () => {
              await chatApi.removeMember(groupId, target.userId);
              await refreshMembers();
            }, 'Member removed');
        }}
      />
      <ConfirmSheet
        visible={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title={direct ? 'Delete this chat?' : `Leave ${group.name}?`}
        message={
          direct
            ? 'This removes the chat from your list. The other person keeps their copy.'
            : admin
              ? 'You are an admin. Leaving hands ownership to another member.'
              : 'You will stop receiving messages from this group.'
        }
        confirmLabel={direct ? 'Delete' : 'Leave'}
        destructive
        loading={busy}
        onConfirm={() => {
          setLeaveOpen(false);
          leave();
        }}
      />
      <ConfirmSheet
        visible={blockOpen}
        onClose={() => setBlockOpen(false)}
        title={`Block ${title}?`}
        message="You will not be able to message each other until you unblock them."
        confirmLabel="Block"
        destructive
        onConfirm={() => {
          setBlockOpen(false);
          if (peerId)
            void run(async () => {
              await chatApi.block(peerId);
              await friend.refetch();
            }, 'Blocked');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.huge },
  hero: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', gap: spacing.xs, alignItems: 'center' },
  section: { paddingTop: spacing.lg, gap: spacing.xs },
  sheetBody: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
});
