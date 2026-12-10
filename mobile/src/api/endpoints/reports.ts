import type { HttpClient } from '../http';

export type ReportTargetType = 'message' | 'comment' | 'user';
export type ReportReason =
  'spam' | 'harassment' | 'hate' | 'sexual' | 'violence' | 'scam' | 'other';

export type ReportInput = {
  targetType: ReportTargetType;
  targetId: number;
  reason: ReportReason;
  details?: string;
};

export function createReportsApi(http: HttpClient) {
  return {
    /** Records a report for review. Repeating the same report is answered as a success. */
    create: (input: ReportInput) =>
      http.request<{ status: string; message: string }>('/api/reports', {
        method: 'POST',
        body: {
          target_type: input.targetType,
          target_id: input.targetId,
          reason: input.reason,
          details: input.details?.trim() ? input.details.trim() : undefined,
        },
      }),
  };
}

export type ReportsApi = ReturnType<typeof createReportsApi>;
