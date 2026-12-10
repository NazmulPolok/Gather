import type { ReportReason, ReportTargetType } from '@/api/endpoints/reports';

export const REPORT_DETAILS_MAX = 500;

export const REPORT_REASON_OPTIONS: readonly {
  value: ReportReason;
  label: string;
  description: string;
}[] = [
  { value: 'spam', label: 'Spam', description: 'Unwanted ads or repeated messages' },
  {
    value: 'harassment',
    label: 'Harassment or bullying',
    description: 'Targets or threatens a person',
  },
  { value: 'hate', label: 'Hate speech', description: 'Attacks people for who they are' },
  { value: 'sexual', label: 'Sexual or adult content', description: 'Not suitable for this app' },
  {
    value: 'violence',
    label: 'Violence or dangerous content',
    description: 'Threats, self-harm or illegal acts',
  },
  { value: 'scam', label: 'Scam or fraud', description: 'Tries to take money or personal data' },
  { value: 'other', label: 'Something else', description: 'Tell us more below' },
];

export const REPORT_TITLE: Record<ReportTargetType, string> = {
  message: 'Report message',
  comment: 'Report comment',
  user: 'Report account',
};

/** Mirrors the server rules: a reason is required; "other" needs a few words of explanation. */
export function validateReport(reason: ReportReason | null, details: string): string | null {
  if (!reason) return 'Choose a reason.';
  const text = details.trim();
  if (text.length > REPORT_DETAILS_MAX) return `Keep it under ${REPORT_DETAILS_MAX} characters.`;
  if (reason === 'other' && text.length < 5) return 'Add a few words so we know what is wrong.';
  return null;
}

/** Messages that can be reported: someone else's, saved on the server, and not a system notice. */
export function canReportMessage(m: { id: number; mine: boolean; messageType: string }): boolean {
  return m.id > 0 && !m.mine && m.messageType !== 'system';
}
