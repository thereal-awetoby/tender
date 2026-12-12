import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

export const PAYMENTS_CHANNEL = 'payments'

// Show alerts while the app is open too: a payment landing is the moment people wait for.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

export async function setupNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return
  await Notifications.setNotificationChannelAsync(PAYMENTS_CHANNEL, {
    name: 'Payments',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 180, 120, 180],
    lightColor: '#fdbc44',
  }).catch(() => null)
}

export async function notificationsAllowed(): Promise<boolean> {
  try {
    return (await Notifications.getPermissionsAsync()).granted
  } catch {
    return false
  }
}

/** Asks once; Android 13 and later show the system prompt. */
export async function askForNotifications(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync()
    if (current.granted) return true
    if (!current.canAskAgain) return false
    return (await Notifications.requestPermissionsAsync()).granted
  } catch {
    return false
  }
}

/** Shows a notification now. `url` is a tender:// link opened when it is tapped. */
export async function notifyNow(title: string, body: string, url?: string): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data: url ? { url } : {} },
    trigger: Platform.OS === 'android' ? { channelId: PAYMENTS_CHANNEL } : null,
  }).catch(() => null)
}

/** Schedules a reminder in `seconds`. Returns its id, so it can be cancelled. */
export async function notifyLater(seconds: number, title: string, body: string, url?: string): Promise<string | null> {
  if (seconds < 1) return null
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title, body, data: url ? { url } : {} },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.round(seconds),
        channelId: PAYMENTS_CHANNEL,
      },
    })
  } catch {
    return null
  }
}

export async function cancelNotification(id: string | null): Promise<void> {
  if (id) await Notifications.cancelScheduledNotificationAsync(id).catch(() => null)
}

/**
 * The Expo push token for this phone, or null. Needs the EAS project id and, on Android, Firebase
 * credentials in the Expo project; without them the app falls back to alerts it raises itself.
 */
export async function getPushToken(): Promise<string | null> {
  try {
    const projectId =
      (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) ?? Constants.easConfig?.projectId
    if (!projectId || !/^[0-9a-f-]{36}$/i.test(projectId)) return null
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId })
    return data
  } catch {
    return null
  }
}
