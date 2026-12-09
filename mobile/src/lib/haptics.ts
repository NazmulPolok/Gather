import * as Haptics from 'expo-haptics';

// Fire-and-forget: a missing haptic engine must never break an interaction.
function safe(run: () => Promise<void>): void {
  run().catch(() => undefined);
}

export const haptics = {
  tap: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  select: () => safe(() => Haptics.selectionAsync()),
  success: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  error: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
