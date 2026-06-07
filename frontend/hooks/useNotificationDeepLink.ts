import { useEffect, useRef } from "react";
import { Alert, AppState } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import {
  fetchUnreadNotifications,
  markNotificationAsRead,
  navigateToChatFromNotification,
  type AppNotificationItem,
} from "@/lib/notification-routing";

const POLL_INTERVAL_MS = 30000;

function isNavigableDepartureReminder(notification: AppNotificationItem) {
  if (notification.notification_type !== "departure_reminder") {
    return false;
  }
  if (notification.target_id == null) {
    return false;
  }
  const status = notification.link_info?.status;
  return status == null || status === "ACTIVE";
}

export function useNotificationDeepLink() {
  const { token, ensureAccessToken } = useAuth();
  const router = useRouter();
  const handledIdsRef = useRef<Set<number>>(new Set());
  const promptingRef = useRef(false);

  useEffect(() => {
    if (!token) {
      handledIdsRef.current.clear();
      return;
    }

    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const showDepartureReminderAlert = async (
      notification: AppNotificationItem,
    ) => {
      if (promptingRef.current || handledIdsRef.current.has(notification.id)) {
        return;
      }

      promptingRef.current = true;
      handledIdsRef.current.add(notification.id);

      Alert.alert(
        "출발 안내",
        notification.message,
        [
          {
            text: "채팅방으로 이동",
            onPress: () => {
              navigateToChatFromNotification(router, notification);
              void (async () => {
                const access = await ensureAccessToken();
                if (access) {
                  await markNotificationAsRead(access, notification.id);
                }
              })();
            },
          },
          {
            text: "닫기",
            style: "cancel",
            onPress: () => {
              void (async () => {
                const access = await ensureAccessToken();
                if (access) {
                  await markNotificationAsRead(access, notification.id);
                }
              })();
            },
          },
        ],
        { cancelable: true },
      );

      promptingRef.current = false;
    };

    const pollNotifications = async () => {
      if (cancelled) {
        return;
      }

      const access = await ensureAccessToken();
      if (!access) {
        return;
      }

      const unread = await fetchUnreadNotifications(access);
      for (const notification of unread) {
        if (!isNavigableDepartureReminder(notification)) {
          continue;
        }
        await showDepartureReminderAlert(notification);
        break;
      }
    };

    void pollNotifications();
    intervalId = setInterval(() => {
      void pollNotifications();
    }, POLL_INTERVAL_MS);

    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void pollNotifications();
      }
    });

    return () => {
      cancelled = true;
      if (intervalId) {
        clearInterval(intervalId);
      }
      subscription.remove();
    };
  }, [token, ensureAccessToken, router]);
}
