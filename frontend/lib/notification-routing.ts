import type { Router } from "expo-router";
import type { AppNotificationItem } from "@/lib/notification-api";

export type { AppNotificationItem } from "@/lib/notification-api";
export {
  fetchNotifications,
  fetchUnreadNotifications,
  fetchUnreadNotificationCount,
  markNotificationAsRead,
  registerDevicePushToken,
  deactivateDevicePushToken,
  unregisterPushOnLogout,
  parsePushNotificationData,
  pushDataToNotificationItem,
} from "@/lib/notification-api";

export function navigateToChatFromNotification(
  router: Router,
  notification: AppNotificationItem,
) {
  const targetId =
    notification.target_id ?? notification.link_info?.target_id ?? null;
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

export function isNavigableNotification(notification: AppNotificationItem) {
  if (notification.target_id == null) {
    return false;
  }
  const status = notification.link_info?.status;
  return status == null || status === "ACTIVE";
}

export function getNotificationAlertTitle(notificationType: string) {
  switch (notificationType) {
    case "departure_reminder":
      return "출발 안내";
    case "payment":
      return "정산 알림";
    case "chat":
      return "채팅방 알림";
    default:
      return "ANY-WAY";
  }
}
