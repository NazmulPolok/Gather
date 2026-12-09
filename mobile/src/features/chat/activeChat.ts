import { create } from 'zustand';

// Which conversation is open on screen, so a foreground push for it is not shown.
export const useActiveChat = create<{ groupId: number | null; set: (id: number | null) => void }>(
  (set) => ({
    groupId: null,
    set: (groupId) => set({ groupId }),
  }),
);
