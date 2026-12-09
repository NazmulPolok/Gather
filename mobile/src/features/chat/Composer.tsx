import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import type { Message } from '@/api/types/chat';
import { IconButton } from '@/components/ui/IconButton';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, sizes, spacing } from '@/theme/tokens';

import { loadDraft, saveDraft } from './drafts';
import { VoiceRecorderButton } from './VoiceRecorder';
import { EMOJI_GROUPS } from './emoji/emojiData';

const MAX_LENGTH = 4000;
const TYPING_IDLE_MS = 3_000;

export function Composer({
  groupId,
  replyTo,
  onCancelReply,
  onSend,
  onTyping,
  onAttach,
  onVoice,
}: {
  groupId: number;
  replyTo: Message | null;
  onCancelReply: () => void;
  onSend: (text: string) => void;
  onTyping: (typing: boolean) => void;
  onAttach: () => void;
  onVoice: (file: { uri: string; durationSeconds: number }) => void;
}) {
  const { colors } = useTheme();
  const [text, setText] = useState(() => loadDraft(groupId));
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTyping = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
      if (saveTimer.current) clearTimeout(saveTimer.current);
    },
    [],
  );

  const change = (next: string) => {
    setText(next);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveDraft(groupId, next), 400);
    if (!isTyping.current && next) {
      isTyping.current = true;
      onTyping(true);
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      isTyping.current = false;
      onTyping(false);
    }, TYPING_IDLE_MS);
  };

  const send = () => {
    const body = text.trim();
    if (!body) return;
    onSend(body);
    setText('');
    saveDraft(groupId, '');
    if (isTyping.current) {
      isTyping.current = false;
      onTyping(false);
    }
  };

  const canSend = text.trim().length > 0;
  return (
    <View style={[styles.wrap, { backgroundColor: colors.paper, borderTopColor: colors.line }]}>
      {replyTo ? (
        <View style={[styles.replyBar, { backgroundColor: colors.neutralTint }]}>
          <View style={styles.flex}>
            <Text variant="caption" tone="primary" weight="semibold" numberOfLines={1}>
              {`Replying to ${replyTo.mine ? 'yourself' : replyTo.senderName}`}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {replyTo.body ?? 'Attachment'}
            </Text>
          </View>
          <IconButton icon="close" label="Cancel reply" onPress={onCancelReply} />
        </View>
      ) : null}
      <View style={styles.row}>
        {recording ? null : (
          <>
            <IconButton icon="plus" label="Attach" onPress={onAttach} />
            <IconButton icon="smile" label="Emoji" onPress={() => setEmojiOpen(true)} />
            <TextInput
              value={text}
              onChangeText={change}
              placeholder="Message"
              placeholderTextColor={colors.muted}
              multiline
              maxLength={MAX_LENGTH}
              accessibilityLabel="Message"
              style={[
                styles.input,
                { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            />
          </>
        )}
        {canSend && !recording ? (
          <IconButton icon="send" label="Send message" tone="primary" onPress={send} />
        ) : (
          <VoiceRecorderButton onActiveChange={setRecording} onRecorded={(f) => onVoice(f)} />
        )}
      </View>
      <Sheet visible={emojiOpen} onClose={() => setEmojiOpen(false)} title="Emoji">
        <View style={styles.emojiBody}>
          {EMOJI_GROUPS.map((g) => (
            <View key={g.title} style={styles.emojiGroup}>
              <Text variant="caption" tone="muted" weight="semibold">
                {g.title}
              </Text>
              <View style={styles.emojiGrid}>
                {g.emoji.map((e) => (
                  <Pressable
                    key={e}
                    accessibilityRole="button"
                    accessibilityLabel={`Insert ${e}`}
                    onPress={() => change(text + e)}
                    style={styles.emojiCell}
                  >
                    <Text variant="title">{e}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { borderTopWidth: 1 },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
  },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs, padding: spacing.xs },
  input: {
    flex: 1,
    maxHeight: 140,
    minHeight: sizes.touch - 4,
    borderWidth: 1,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    fontSize: 15,
  },
  emojiBody: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  emojiGroup: { gap: spacing.xs },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  emojiCell: {
    width: sizes.touch,
    height: sizes.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
