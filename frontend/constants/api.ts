import Constants from "expo-constants";

/**
 * API 베이스 URL 정의 위치 (프로젝트 전역):
 * - 이 파일 (`constants/api.ts`): 기본값·`getLoginRequestUrl`·디버그 정보
 * - `app.json` → `expo.extra.apiBaseUrl` / `socketUrl`: 빌드별 덮어쓰기
 * - `lib/api.ts`: Axios `apiClient`의 `baseURL` (= `API_BASE_URL`)
 *
 * 기본 백엔드 호스트: `http://100.102.26.100:8000`. DRF 라우트는 `/api` 아래입니다.
 * `app.json` `expo.extra`로 덮어쓸 수 있습니다.
 */
export const DEFAULT_API_ORIGIN = "http://100.102.26.100:8000";

/** 백엔드 오리진 (기본 `http://100.102.26.100:8000`) */
export const API_ORIGIN = DEFAULT_API_ORIGIN;

const DEFAULT_API_BASE = `${DEFAULT_API_ORIGIN}/api`;
const DEFAULT_SOCKET_URL = "http://100.102.26.100:3001";

type Extra = { apiBaseUrl?: string; socketUrl?: string } | undefined;

const extra = Constants.expoConfig?.extra as Extra;

/** REST API 베이스 (슬래시 없이 끝나지 않도록 유지) */
export const API_BASE_URL = (extra?.apiBaseUrl ?? DEFAULT_API_BASE).replace(
  /\/$/,
  "",
);

/** Socket.IO 서버 (채팅 등) */
export const SOCKET_URL = extra?.socketUrl ?? DEFAULT_SOCKET_URL;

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
    appJsonOverride: extra?.apiBaseUrl ?? null,
    socketOverride: extra?.socketUrl ?? null,
  };
}
