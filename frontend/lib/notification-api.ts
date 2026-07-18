import { API_BASE_URL } from "@/constants/api";

export interface AppNotificationItem {
  id: number;
  message: string;
  is_read: boolean;
  created_at: string;
  notification_type: string;
  target_id: number | null;
  ride_post_id?: number | null;
  link_info?: {
    status?: string;
    message?: string;
    target_id?: number;
    ride_post_id?: number;
  } | null;
}

export interface PushNotificationData {
  notificationId?: number;
  notification_type?: string;
  target_id?: number;
  ride_post_id?: number;
}

function authHeaders(accessToken: string, withJson = false) {
  return {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/json",
    ...(withJson ? { "Content-Type": "application/json" } : {}),
  };
}

export async function fetchNotifications(
  accessToken: string,
): Promise<AppNotificationItem[]> {
  const response = await fetch(`${API_BASE_URL}/notifications/`, {
    method: "GET",
    headers: authHeaders(accessToken),
  });

  if (!response.ok) {
    return [];
  }

  const data = await response.json();
  return Array.isArray(data) ? data : data.results ?? [];
}

export async function fetchUnreadNotifications(
  accessToken: string,
): Promise<AppNotificationItem[]> {
  const items = await fetchNotifications(accessToken);
  return items.filter((item) => !item.is_read);
}

export async function fetchUnreadNotificationCount(
  accessToken: string,
): Promise<number> {
  const response = await fetch(`${API_BASE_URL}/notifications/unread-count/`, {
    method: "GET",
    headers: authHeaders(accessToken),
  });

  if (!response.ok) {
    return 0;
  }

  const data = await response.json();
  return typeof data?.unread_count === "number" ? data.unread_count : 0;
}

export async function markNotificationAsRead(
  accessToken: string,
  notificationId: number,
): Promise<void> {
  await fetch(`${API_BASE_URL}/notifications/${notificationId}/read/`, {
    method: "PATCH",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify({ is_read: true }),
  });
}

export async function registerDevicePushToken(
  accessToken: string,
  token: string,
  platform: "ios" | "android" | "web",
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/notifications/device-tokens/`, {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify({ token, platform }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(
      typeof data?.detail === "string"
        ? data.detail
        : "푸시 토큰 등록에 실패했습니다.",
    );
  }
}

export async function deactivateDevicePushToken(
  accessToken: string,
  token?: string,
): Promise<void> {
  await fetch(`${API_BASE_URL}/notifications/device-tokens/deactivate/`, {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify(token ? { token } : {}),
  }).catch(() => {});
}

export async function unregisterPushOnLogout(accessToken: string | null) {
  const { clearAppBadgeCount } = await import("@/lib/push-notifications");
  if (!accessToken) {
    await clearAppBadgeCount();
    return;
  }

  await deactivateDevicePushToken(accessToken);
  await clearAppBadgeCount();
}

export function parsePushNotificationData(
  raw: Record<string, unknown> | undefined,
): PushNotificationData | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const notificationId =
    typeof raw.notificationId === "number"
      ? raw.notificationId
      : typeof raw.notificationId === "string"
        ? parseInt(raw.notificationId, 10)
        : undefined;

  const targetId =
    typeof raw.target_id === "number"
      ? raw.target_id
      : typeof raw.target_id === "string"
        ? parseInt(raw.target_id, 10)
        : undefined;

  const ridePostId =
    typeof raw.ride_post_id === "number"
      ? raw.ride_post_id
      : typeof raw.ride_post_id === "string"
        ? parseInt(raw.ride_post_id, 10)
        : undefined;

  return {
    notificationId: Number.isFinite(notificationId) ? notificationId : undefined,
    notification_type:
      typeof raw.notification_type === "string"
        ? raw.notification_type
        : undefined,
    target_id: Number.isFinite(targetId) ? targetId : undefined,
    ride_post_id: Number.isFinite(ridePostId) ? ridePostId : undefined,
  };
}

export function pushDataToNotificationItem(
  data: PushNotificationData,
  fallbackMessage = "",
): AppNotificationItem {
  return {
    id: data.notificationId ?? 0,
    message: fallbackMessage,
    is_read: false,
    created_at: new Date().toISOString(),
    notification_type: data.notification_type ?? "system",
    target_id: data.target_id ?? null,
    ride_post_id: data.ride_post_id ?? null,
  };
}
