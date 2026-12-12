import * as Haptics from 'expo-haptics'

// Haptics are feedback, never a requirement: a phone without a vibrator just stays quiet.
const safe = (p: Promise<void>) => {
  p.catch(() => {})
}

/** Light tick for taps on buttons and choices. */
export const tap = () => safe(Haptics.selectionAsync())

/** A firmer bump: shake detected, QR code read. */
export const bump = () => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium))

export const success = () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success))

/** A token with safety or liquidity warnings was picked. */
export const warn = () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning))

export const fail = () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error))
