import { create } from 'zustand';

import type { ConnectionState } from './ReconnectingSocket';

// Connection status of the account-wide socket, for small "reconnecting" hints in the UI.
export const useRealtimeStore = create<{
  userSocket: ConnectionState;
  setUserSocket: (s: ConnectionState) => void;
}>((set) => ({ userSocket: 'idle', setUserSocket: (userSocket) => set({ userSocket }) }));
