import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { userMessage } from '@/api/errors';
import type { ReportReason, ReportTargetType } from '@/api/endpoints/reports';
import { reportsApi } from '@/auth/session';
import { Icon } from '@/components/icons/Icon';
import { Button } from '@/components/ui/Button';
import { ListRow } from '@/components/ui/ListRow';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import {
  REPORT_DETAILS_MAX,
  REPORT_REASON_OPTIONS,
  REPORT_TITLE,
  validateReport,
} from './reportLogic';

export type ReportTarget = { type: ReportTargetType; id: number } | null;

/** Reason picker plus optional details. Reports are recorded for review; nothing is removed automatically. */
export function ReportSheet({ target, onClose }: { target: ReportTarget; onClose: () => void }) {
  return (
    <Sheet visible={!!target} onClose={onClose} title={target ? REPORT_TITLE[target.type] : ''}>
      {target ? (
        <ReportForm key={`${target.type}:${target.id}`} target={target} onClose={onClose} />
      ) : null}
    </Sheet>
  );
}

function ReportForm({
  target,
  onClose,
}: {
  target: NonNullable<ReportTarget>;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const problem = validateReport(reason, details);

  const submit = async () => {
    if (!reason || problem) return;
    setBusy(true);
    try {
      await reportsApi.create({
        targetType: target.type,
        targetId: target.id,
        reason,
        details,
      });
      toast.show('Report sent. Thank you.', 'success');
      onClose();
    } catch (e) {
      toast.show(userMessage(e), 'error');
      setBusy(false);
    }
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <Text tone="muted">
        Why are you reporting this? Reports are reviewed by people, and nothing is removed
        automatically.
      </Text>
      <View>
        {REPORT_REASON_OPTIONS.map((o) => (
          <ListRow
            key={o.value}
            title={o.label}
            subtitle={o.description}
            trailing={o.value === reason ? <Icon name="check" color={colors.primary} /> : undefined}
            onPress={() => setReason(o.value)}
          />
        ))}
      </View>
      <TextField
        label="Details (optional)"
        value={details}
        onChangeText={setDetails}
        maxLength={REPORT_DETAILS_MAX}
        multiline
        helper={reason === 'other' ? 'Required for "Something else".' : undefined}
      />
      <Button
        label="Send report"
        fullWidth
        loading={busy}
        disabled={!!problem}
        onPress={() => void submit()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md },
});
