import { useReducedMotion } from 'react-native-reanimated';

/** Entering/exiting animations are skipped when the OS asks for reduced motion. */
export function useMotionEnabled(): boolean {
  return !useReducedMotion();
}
