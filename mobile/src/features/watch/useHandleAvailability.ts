import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { watchApi } from '@/auth/session';
import { debounce } from '@/lib/debounce';

import { HANDLE_CHECK_DELAY_MS, planHandleCheck } from './watchLogic';

export type HandleStatus =
  | { state: 'empty' }
  | { state: 'invalid'; message: string }
  | { state: 'waiting' }
  | { state: 'checking' }
  | { state: 'available' }
  | { state: 'taken' }
  | { state: 'error' };

/** Live handle availability: format is checked locally, the server is asked only after typing pauses. */
export function useHandleAvailability(raw: string): HandleStatus {
  const plan = planHandleCheck(raw);
  const handle = plan.kind === 'check' ? plan.handle : '';
  const [settled, setSettled] = useState('');
  const update = useMemo(() => debounce((h: string) => setSettled(h), HANDLE_CHECK_DELAY_MS), []);

  useEffect(() => {
    update(handle);
    return () => update.cancel();
  }, [handle, update]);

  const ready = handle !== '' && settled === handle;
  const query = useQuery({
    queryKey: ['watch-handle', settled],
    queryFn: () => watchApi.checkHandle(settled),
    enabled: ready,
    staleTime: 10_000,
    retry: 0,
  });

  if (plan.kind === 'empty') return { state: 'empty' };
  if (plan.kind === 'invalid') return { state: 'invalid', message: plan.message };
  if (!ready) return { state: 'waiting' };
  if (query.isPending) return { state: 'checking' };
  if (query.isError) return { state: 'error' };
  return { state: query.data.available ? 'available' : 'taken' };
}
