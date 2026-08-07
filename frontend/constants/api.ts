import Constants from "expo-constants";
import { Platform } from "react-native";

/**
 * API 베이스 URL 정의 위치 (프로젝트 전역):
 * - 이 파일 (`constants/api.ts`): 플랫폼별 개발 호스트·`getLoginRequestUrl`·디버그 정보
 * - `app.config.js` → `extra.apiBaseUrl` / `socketUrl` (EAS env, `.env.render` 등)
 * - `lib/api.ts`: Axios `apiClient`의 `baseURL` (= `API_BASE_URL`)
 *
 * 개발(`__DEV__`) 기본: 로컬 PC 백엔드
 * - Web / iOS 시뮬레이터: http://localhost:8000
 * - Android 에뮬레이터: http://10.0.2.2:8000
 * - 실기기(dev client): Metro 번들러 IP (debuggerHost)
 *
 * Render 연결: `npm run start:render` 또는 eas development 프로필 env
 * - extra에 https URL이 있으면 dev에서도 Render API/Socket 사용
 */
const BACKEND_PORT = 8000;
const SOCKET_PORT = 3001;

type Extra = { apiBaseUrl?: string; socketUrl?: string } | undefined;

const extra = Constants.expoConfig?.extra as Extra;

function stripTrailingSlash(url: string): string {
  return url.replace(/\/$/, "");
}

function originFromBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/api\/?$/, "");
}

/**
 * Metro/Expo Go가 광고하는 개발 머신 IP.
 * 실기기에서 localhost 대신 LAN IP를 쓰기 위함.
 */
function getDevMachineHost(): string {
  const debuggerHost =
    Constants.expoGoConfig?.debuggerHost ??
    (Constants.expoConfig?.hostUri
      ? Constants.expoConfig.hostUri.split(":")[0]
      : undefined);

  if (debuggerHost) {
    const host = debuggerHost.split(":")[0]?.trim();
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return host;
    }
  }

  if (Platform.OS === "android") {
    return "10.0.2.2";
  }

  return "localhost";
}

function getDevApiOrigin(): string {
  return `http://${getDevMachineHost()}:${BACKEND_PORT}`;
}

function getDevSocketUrl(): string {
  return `http://${getDevMachineHost()}:${SOCKET_PORT}`;
}

/** EAS/.env.render 등으로 주입된 원격(HTTPS) API인지 */
function isRemoteDevApiUrl(url: string | undefined): boolean {
  return Boolean(url && /^https:\/\//i.test(url.trim()));
}

function resolveApiBaseUrl(): string {
  const fromExtra = extra?.apiBaseUrl?.trim();
  if (fromExtra && (!__DEV__ || isRemoteDevApiUrl(fromExtra))) {
    return stripTrailingSlash(fromExtra);
  }

  if (__DEV__) {
    return `${getDevApiOrigin()}/api`;
  }

  if (fromExtra) {
    return stripTrailingSlash(fromExtra);
  }

  return `${getDevApiOrigin()}/api`;
}

function resolveSocketUrl(): string {
  const fromExtra = extra?.socketUrl?.trim();
  if (fromExtra && (!__DEV__ || isRemoteDevApiUrl(fromExtra))) {
    return stripTrailingSlash(fromExtra);
  }

  if (__DEV__) {
    return getDevSocketUrl();
  }

  return fromExtra ? stripTrailingSlash(fromExtra) : getDevSocketUrl();
}

/** 백엔드 오리진 (프로토콜·호스트·포트, `/api` 제외) */
export const API_ORIGIN = originFromBaseUrl(resolveApiBaseUrl());

/** 개발 기본 오리진 (디버그·에러 메시지용) */
export const DEFAULT_API_ORIGIN = API_ORIGIN;

/** REST API 베이스 (슬래시 없이 끝나지 않도록 유지) */
export const API_BASE_URL = resolveApiBaseUrl();

/** Socket.IO 서버 (채팅 등) */
export const SOCKET_URL = resolveSocketUrl();

/** 로그인 POST 최종 URL */
export function getLoginRequestUrl(): string {
  return `${API_BASE_URL}/users/login/`;
}

/** 브라우저·Metro 콘솔에서 주소 불일치 디버깅용 */
export function getApiDebugInfo() {
  return {
    API_ORIGIN,
    DEFAULT_API_ORIGIN,
    API_BASE_URL,
    SOCKET_URL,
    loginUrl: getLoginRequestUrl(),
    platform: Platform.OS,
    isDev: __DEV__,
    devMachineHost: getDevMachineHost(),
    appJsonOverride: extra?.apiBaseUrl ?? null,
    socketOverride: extra?.socketUrl ?? null,
    usesRemoteDevApi:
      __DEV__ && isRemoteDevApiUrl(extra?.apiBaseUrl?.trim()),
  };
}
