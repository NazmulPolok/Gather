import { msg } from './chatFixtures';
import { canEditMessage, EDIT_WINDOW_MINUTES, validateEdit } from '@/features/chat/editRules';
import { buildProductShare } from '@/features/chat/productMarker';
import {
  canReportMessage,
  REPORT_DETAILS_MAX,
  REPORT_REASON_OPTIONS,
  validateReport,
} from '@/features/report/reportLogic';

const NOW = new Date('2026-12-10T12:00:00Z');
const minutesAgo = (m: number) => new Date(NOW.getTime() - m * 60_000).toISOString();

describe('canEditMessage', () => {
  const own = (over: Parameters<typeof msg>[0]) =>
    msg({ mine: true, createdAt: minutesAgo(1), ...over });

  it('allows an own, saved text message inside the window', () => {
    expect(canEditMessage(own({ id: 5 }), NOW)).toBe(true);
    expect(canEditMessage(own({ id: 5, createdAt: minutesAgo(EDIT_WINDOW_MINUTES) }), NOW)).toBe(
      true,
    );
  });

  it('closes after the window', () => {
    expect(
      canEditMessage(own({ id: 5, createdAt: minutesAgo(EDIT_WINDOW_MINUTES + 1) }), NOW),
    ).toBe(false);
  });

  it('refuses other people, unsaved, queued, non-text and empty messages', () => {
    expect(canEditMessage(msg({ id: 5, mine: false, createdAt: minutesAgo(1) }), NOW)).toBe(false);
    expect(canEditMessage(own({ id: -3 }), NOW)).toBe(false);
    expect(canEditMessage(own({ id: 5, queued: true }), NOW)).toBe(false);
    expect(canEditMessage(own({ id: 5, messageType: 'image' }), NOW)).toBe(false);
    expect(canEditMessage(own({ id: 5, body: null }), NOW)).toBe(false);
  });

  it('refuses shared products, whose body is a structured marker', () => {
    const body = buildProductShare({
      name: 'Mug',
      price: 10,
      imageUrl: '/uploads/mug.png',
    } as never);
    expect(canEditMessage(own({ id: 5, body }), NOW)).toBe(false);
  });
});

describe('validateEdit', () => {
  it('requires a real change', () => {
    expect(validateEdit('hello', '   ')).toMatch(/empty/);
    expect(validateEdit('hello', ' hello ')).toMatch(/Change/);
    expect(validateEdit('hello', 'x'.repeat(20_001))).toMatch(/too long/);
    expect(validateEdit('hello', 'hello there')).toBeNull();
  });
});

describe('reports', () => {
  it('offers the exact reasons the server accepts', () => {
    expect(REPORT_REASON_OPTIONS.map((o) => o.value)).toEqual([
      'spam',
      'harassment',
      'hate',
      'sexual',
      'violence',
      'scam',
      'other',
    ]);
  });

  it('validates reason and details', () => {
    expect(validateReport(null, '')).toMatch(/reason/);
    expect(validateReport('spam', '')).toBeNull();
    expect(validateReport('other', 'no')).toMatch(/few words/);
    expect(validateReport('other', 'clearly abusive')).toBeNull();
    expect(validateReport('spam', 'x'.repeat(REPORT_DETAILS_MAX + 1))).toMatch(/under/);
  });

  it('only lets you report other people saved, non-system messages', () => {
    expect(canReportMessage({ id: 4, mine: false, messageType: 'text' })).toBe(true);
    expect(canReportMessage({ id: 4, mine: true, messageType: 'text' })).toBe(false);
    expect(canReportMessage({ id: -1, mine: false, messageType: 'text' })).toBe(false);
    expect(canReportMessage({ id: 4, mine: false, messageType: 'system' })).toBe(false);
  });
});
