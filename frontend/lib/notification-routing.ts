import type { Router } from "expo-router";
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

export function navigateToChatFromNotification(
  router: Router,
  notification: AppNotificationItem,
) {
  const targetId =
    notification.target_id ??
    notification.link_info?.target_id ??
    null;
  if (targetId == null) {
    return;
  }

  const ridePostId =
    notification.ride_post_id ??
    notification.link_info?.ride_post_id ??
    undefined;

  router.push({
    pathname: "/chat",
    params: {
      roomId: String(targetId),
      postId: ridePostId != null ? String(ridePostId) : undefined,
    },
  });
}

export async function fetchUnreadNotifications(
  accessToken: string,
): Promise<AppNotificationItem[]> {
  const response = await fetch(`${API_BASE_URL}/notifications/`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    return [];
  }

  const data = await response.json();
  const items = Array.isArray(data) ? data : data.results ?? [];
  return (items as AppNotificationItem[]).filter((item) => !item.is_read);
}

export async function markNotificationAsRead(
  accessToken: string,
  notificationId: number,
): Promise<void> {
  await fetch(`${API_BASE_URL}/notifications/${notificationId}/read/`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ is_read: true }),
  });
}
