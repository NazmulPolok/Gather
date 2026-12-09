import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import { isApiError, userMessage } from '@/api/errors';

/**
 * Pushes backend field errors (422) into the form. Returns a form-level message for everything that
 * is not attributable to a field (wrong password, offline, rate limited, server error).
 */
export function applyApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  knownFields: readonly Path<T>[],
): string | null {
  if (isApiError(error)) {
    let placed = 0;
    for (const [field, message] of Object.entries(error.fieldErrors)) {
      const match = knownFields.find((f) => f === field);
      if (match) {
        setError(match, { type: 'server', message });
        placed += 1;
      }
    }
    if (placed > 0) return null;
    if (error.status === 409) return error.message;
  }
  return userMessage(error);
}
