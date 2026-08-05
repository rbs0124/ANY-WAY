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

<<<<<<< Updated upstream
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
=======
export function navigateFromNotification(
  router: Router,
  notification: AppNotificationItem,
) {
  const linkStatus = notification.link_info?.status;

  if (linkStatus === "NOTICE") {
    router.push("/announcement");
    return;
  }

  if (linkStatus === "INQUIRY") {
    router.push("/questions");
    return;
  }

  if (isNavigableChatNotification(notification)) {
    navigateToChatFromNotification(router, notification);
  }
}

export function isNavigableChatNotification(notification: AppNotificationItem) {
  if (notification.target_id == null) {
    return false;
  }
  const status = notification.link_info?.status;
  if (status === "NOTICE" || status === "INQUIRY" || status === "NOT_FOUND") {
    return false;
  }
  return status == null || status === "ACTIVE";
}

/** @deprecated use isNavigableChatNotification or navigateFromNotification */
export function isNavigableNotification(notification: AppNotificationItem) {
  const linkStatus = notification.link_info?.status;
  if (linkStatus === "NOTICE" || linkStatus === "INQUIRY") {
    return true;
  }
  return isNavigableChatNotification(notification);
}

export function getNotificationAlertTitle(notificationType: string) {
  switch (notificationType) {
    case "departure_reminder":
    case "departure_confirmed":
      return "출발 안내";
    case "payment":
    case "settlement_complete":
    case "deposit_confirmed":
      return "정산 알림";
    case "chat":
      return "채팅방 알림";
    case "room_closed":
      return "채팅방 종료";
    case "inquiry":
      return "문의 답변";
    case "system":
      return "공지사항";
    default:
      return "ANY-WAY";
  }
>>>>>>> Stashed changes
}

export function shouldSuppressInAppAlert(
  notification: AppNotificationItem,
  currentPathname: string | null,
  activeRoomId: string | null,
) {
  if (!currentPathname?.includes("chat") || activeRoomId == null) {
    return false;
  }
  if (notification.notification_type !== "chat") {
    return false;
  }
  const targetId =
    notification.target_id ?? notification.link_info?.target_id ?? null;
  return targetId != null && String(targetId) === activeRoomId;
}
