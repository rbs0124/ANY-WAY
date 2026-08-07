import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { registerDevicePushToken } from "@/lib/notification-api";

let handlerConfigured = false;

export function configurePushNotificationHandler() {
  if (handlerConfigured) {
    return;
  }

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

  handlerConfigured = true;
}

async function ensureAndroidNotificationChannel() {
  if (Platform.OS !== "android") {
    return;
  }

  await Notifications.setNotificationChannelAsync("default", {
    name: "기본 알림",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#152980",
    sound: "default",
    enableVibrate: true,
    showBadge: true,
  });
}

export function getPushPlatform(): "ios" | "android" | "web" {
  if (Platform.OS === "ios") {
    return "ios";
  }
  if (Platform.OS === "android") {
    return "android";
  }
  return "web";
}

export function isPhysicalDevice(): boolean {
  return Device.isDevice;
}

export async function requestPushPermissions(): Promise<boolean> {
  configurePushNotificationHandler();
  await ensureAndroidNotificationChannel();

  if (!Device.isDevice) {
    return false;
  }

  const current = await Notifications.getPermissionsAsync();
  let finalStatus = current.status;

  if (current.status !== "granted") {
    const requested = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
    finalStatus = requested.status;
  }

  return finalStatus === "granted";
}

export async function getExpoPushToken(): Promise<string | null> {
  configurePushNotificationHandler();
  await ensureAndroidNotificationChannel();

  if (!Device.isDevice) {
    console.warn("[push] 실기기가 아니면 OS 푸시 토큰을 발급할 수 없습니다.");
    return null;
  }

  const granted = await requestPushPermissions();
  if (!granted) {
    console.warn("[push] 알림 권한이 없어 OS 푸시를 사용할 수 없습니다.");
    return null;
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) {
    console.warn("[push] EAS projectId가 없어 Expo Push Token을 발급할 수 없습니다.");
    return null;
  }

  try {
    const tokenResult = await Notifications.getExpoPushTokenAsync({ projectId });
    return tokenResult.data ?? null;
  } catch (error) {
    console.warn("[push] Expo Push Token 발급 실패:", error);
    return null;
  }
}

/** Expo Push Token 발급 후 백엔드에 등록합니다. 성공 시 true. */
export async function registerPushWithBackend(
  accessToken: string,
): Promise<boolean> {
  const expoToken = await getExpoPushToken();
  if (!expoToken) {
    return false;
  }

  await registerDevicePushToken(accessToken, expoToken, getPushPlatform());
  return true;
}

export async function setAppBadgeCount(count: number) {
  try {
    await Notifications.setBadgeCountAsync(count);
  } catch {
    // ignore unsupported platforms
  }
}

export async function clearAppBadgeCount() {
  await setAppBadgeCount(0);
}

export type NotificationResponsePayload = Notifications.NotificationResponse;

export function extractNotificationFromResponse(
  response: NotificationResponsePayload,
) {
  const content = response.notification.request.content;
  return {
    title: content.title ?? "",
    body: content.body ?? "",
    data: (content.data ?? {}) as Record<string, unknown>,
  };
}
