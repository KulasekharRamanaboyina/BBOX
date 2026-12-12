export type VibrationKind = 'message' | 'mention' | 'urgent';

const PATTERNS: Record<VibrationKind, number[]> = {
  message: [40],
  mention: [40, 60, 40],
  urgent: [80, 50, 80],
};

/**
 * Triggers restrained device vibration only when supported and enabled.
 * Fails gracefully on iOS Safari and desktop browsers without Vibration API.
 */
export function triggerBboxVibration(kind: VibrationKind, enabled = true): boolean {
  if (!enabled) return false;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  try {
    return navigator.vibrate(PATTERNS[kind]);
  } catch {
    return false;
  }
}
