import { useCallback, useEffect, useRef } from "react";
import { Alert, AppState } from "react-native";
import * as Notifications from "expo-notifications";
import { useGlobalSearchParams, usePathname, useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import {
  fetchUnreadNotificationCount,
  fetchUnreadNotifications,
  markNotificationAsRead,
  parsePushNotificationData,
  pushDataToNotificationItem,
  type AppNotificationItem,
} from "@/lib/notification-api";
import {
  getNotificationAlertTitle,
  isNavigableChatNotification,
  isNavigableNotification,
  navigateFromNotification,
  shouldSuppressInAppAlert,
} from "@/lib/notification-routing";
import {
  clearAppBadgeCount,
  extractNotificationFromResponse,
  isPhysicalDevice,
  registerPushWithBackend,
  setAppBadgeCount,
} from "@/lib/push-notifications";

const POLL_INTERVAL_MS = 30000;

export function useNotifications() {
  const { token, ensureAccessToken } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useGlobalSearchParams<{ roomId?: string }>();
  const activeRoomId = typeof params.roomId === "string" ? params.roomId : null;
  const handledIdsRef = useRef<Set<number>>(new Set());
  const promptingRef = useRef(false);
  const pushTokenRef = useRef<string | null>(null);
  const pollFallbackRef = useRef(false);
  const coldStartHandledRef = useRef(false);

  const syncBadgeCount = useCallback(async () => {
    const access = await ensureAccessToken();
    if (!access) {
      return;
    }
    const count = await fetchUnreadNotificationCount(access);
    await setAppBadgeCount(count);
  }, [ensureAccessToken]);

  const openNotification = useCallback(
    async (notification: AppNotificationItem, markRead = true) => {
      if (isNavigableNotification(notification)) {
        navigateFromNotification(router, notification);
      }

      if (markRead && notification.id > 0) {
        const access = await ensureAccessToken();
        if (access) {
          await markNotificationAsRead(access, notification.id);
          await syncBadgeCount();
        }
      }
    },
    [ensureAccessToken, router, syncBadgeCount],
  );

  const handleOsNotificationResponse = useCallback(
    (response: Notifications.NotificationResponse) => {
      const { body, data } = extractNotificationFromResponse(response);
      const parsed = parsePushNotificationData(data);
      if (!parsed) {
        return;
      }

      const item = pushDataToNotificationItem(parsed, body);
      if (parsed.notificationId) {
        handledIdsRef.current.add(parsed.notificationId);
      }
      void openNotification(item);
    },
    [openNotification],
  );

  const showInAppAlert = useCallback(
    async (notification: AppNotificationItem) => {
      if (promptingRef.current || handledIdsRef.current.has(notification.id)) {
        return;
      }

      if (
        shouldSuppressInAppAlert(notification, pathname, activeRoomId)
      ) {
        handledIdsRef.current.add(notification.id);
        return;
      }

      promptingRef.current = true;
      handledIdsRef.current.add(notification.id);

      const title = getNotificationAlertTitle(notification.notification_type);
      const navigable = isNavigableNotification(notification);
      const linkStatus = notification.link_info?.status;
      let actionLabel = "이동";
      if (linkStatus === "NOTICE") {
        actionLabel = "공지 보기";
      } else if (linkStatus === "INQUIRY") {
        actionLabel = "문의 보기";
      } else if (isNavigableChatNotification(notification)) {
        actionLabel = "채팅방으로 이동";
      }

      Alert.alert(
        title,
        notification.message,
        navigable
          ? [
              {
                text: actionLabel,
                onPress: () => {
                  void openNotification(notification);
                },
              },
              {
                text: "닫기",
                style: "cancel",
                onPress: () => {
                  void (async () => {
                    const access = await ensureAccessToken();
                    if (access && notification.id > 0) {
                      await markNotificationAsRead(access, notification.id);
                      await syncBadgeCount();
                    }
                  })();
                },
              },
            ]
          : [
              {
                text: "확인",
                onPress: () => {
                  void (async () => {
                    const access = await ensureAccessToken();
                    if (access && notification.id > 0) {
                      await markNotificationAsRead(access, notification.id);
                      await syncBadgeCount();
                    }
                  })();
                },
              },
            ],
        { cancelable: true },
      );

      promptingRef.current = false;
    },
    [
      activeRoomId,
      ensureAccessToken,
      openNotification,
      pathname,
      syncBadgeCount,
    ],
  );

  const pollUnreadNotifications = useCallback(async () => {
    if (!pollFallbackRef.current) {
      return;
    }

    const access = await ensureAccessToken();
    if (!access) {
      return;
    }

    const unread = await fetchUnreadNotifications(access);
    await syncBadgeCount();

    for (const notification of unread) {
      if (handledIdsRef.current.has(notification.id)) {
        continue;
      }
      await showInAppAlert(notification);
      break;
    }
  }, [ensureAccessToken, showInAppAlert, syncBadgeCount]);

  const registerPushToken = useCallback(async () => {
    const access = await ensureAccessToken();
    if (!access) {
      return false;
    }

    if (!isPhysicalDevice()) {
      pollFallbackRef.current = true;
      return false;
    }

    try {
      const registered = await registerPushWithBackend(access);
      pollFallbackRef.current = !registered;
      return registered;
    } catch (error) {
      console.warn("[push] token register failed:", error);
      pollFallbackRef.current = true;
      return false;
    }
  }, [ensureAccessToken]);

  useEffect(() => {
    if (!token) {
      handledIdsRef.current.clear();
      pushTokenRef.current = null;
      pollFallbackRef.current = false;
      coldStartHandledRef.current = false;
      void clearAppBadgeCount();
      return;
    }

    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    void registerPushToken();
    void syncBadgeCount();

    if (!coldStartHandledRef.current) {
      coldStartHandledRef.current = true;
      void Notifications.getLastNotificationResponseAsync().then((response) => {
        if (response && !cancelled) {
          handleOsNotificationResponse(response);
        }
      });
    }

    const receivedSub = Notifications.addNotificationReceivedListener(() => {
      void syncBadgeCount();
    });

    const responseSub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        handleOsNotificationResponse(response);
      },
    );

    intervalId = setInterval(() => {
      if (!cancelled) {
        void pollUnreadNotifications();
      }
    }, POLL_INTERVAL_MS);

    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active" && !cancelled) {
        void registerPushToken();
        void pollUnreadNotifications();
        void syncBadgeCount();
      }
    });

    void pollUnreadNotifications();

    return () => {
      cancelled = true;
      receivedSub.remove();
      responseSub.remove();
      appStateSub.remove();
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [
    token,
    handleOsNotificationResponse,
    openNotification,
    pollUnreadNotifications,
    registerPushToken,
    syncBadgeCount,
  ]);

  return {
    refreshBadgeCount: syncBadgeCount,
    registerPushToken,
  };
}
