/**
 * Google-News-style web push for 180NEWS: registers the service worker,
 * drives the browser's permission pop-up from the in-app prompt, and stores
 * the subscription in the newsroom through the staff-safe
 * newsroom_push_subscribe RPC (the push table itself is not readable or
 * writable from the browser). The VAPID public key is public by design —
 * the private key lives only in the push-notify edge function's secrets.
 */
import { ANON_KEY, REST } from './newsroom'

const VAPID_PUBLIC_KEY =
  'BKN66lQ9mOSOWV9HfI1o_TqbRzTnMpwvyYa4u7JWDOcZxZqBqDcgX3H7rMzBrCYsSPX6zQ-5CMKmRlOobabA1BA'
const DISMISS_KEY = 'tg_push_dismissed_at'
const DISMISS_DAYS = 30

export function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  )
}

/** 'unsupported' outside secure contexts / old browsers. */
export function pushPermission(): NotificationPermission | 'unsupported' {
  if (!pushSupported()) return 'unsupported'
  return Notification.permission
}

/** "Not now" hides the card for a month (browsers forbid instant re-prompts). */
export function pushDismissed(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) || '0')
    if (!at) return false
    return Date.now() - at < DISMISS_DAYS * 86_400_000
  } catch {
    return false
  }
}

export function markPushDismissed(): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
  } catch {
    /* private mode: fall back to the browser's own remembered choice */
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const output = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i)
  return output
}

async function saveSubscription(subscription: PushSubscription): Promise<boolean> {
  const json = subscription.toJSON()
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return false
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 9_000)
  try {
    const res = await fetch(`${REST}/rpc/newsroom_push_subscribe`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
      },
      body: JSON.stringify({
        p_endpoint: json.endpoint,
        p_p256dh: json.keys.p256dh,
        p_auth: json.keys.auth,
        p_ua: navigator.userAgent.slice(0, 300),
      }),
      signal: controller.signal,
    })
    if (!res.ok) return false
    return (await res.json().catch(() => null)) === true
  } finally {
    window.clearTimeout(timer)
  }
}

/**
 * Ask for permission (the native pop-up), subscribe this device, and record
 * the subscription. Returns the resulting permission state, or 'error' when
 * the browser granted but the newsroom could not be reached (the reader can
 * retry — nothing is marked dismissed on failure).
 */
export async function enablePushNotifications(): Promise<
  NotificationPermission | 'unsupported' | 'error'
> {
  if (!pushSupported()) return 'unsupported'
  try {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') return permission
    const registration = await navigator.serviceWorker.register('/sw.js')
    await navigator.serviceWorker.ready
    let subscription = await registration.pushManager.getSubscription()
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
      })
    }
    const saved = await saveSubscription(subscription)
    return saved ? 'granted' : 'error'
  } catch {
    return 'error'
  }
}

/**
 * Silent heal for readers who already granted: make sure the worker is
 * registered and the newsroom knows the subscription (the upsert refreshes
 * last_seen). Never shows any UI.
 */
export async function ensurePushSubscription(): Promise<void> {
  if (!pushSupported() || Notification.permission !== 'granted') return
  try {
    const registration = await navigator.serviceWorker.register('/sw.js')
    let subscription = await registration.pushManager.getSubscription()
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
      })
    }
    await saveSubscription(subscription)
  } catch {
    /* best effort: the next page load retries */
  }
}
