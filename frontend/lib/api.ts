import axios from "axios";
import { API_BASE_URL } from "@/constants/api";

type TokenProvider = () => Promise<string | null>;

let tokenProvider: TokenProvider | null = null;

/** AuthContext에서 등록 — 만료 시 refresh 포함 */
export function registerApiTokenProvider(provider: TokenProvider): void {
  tokenProvider = provider;
}

export async function getApiAccessToken(): Promise<string | null> {
  if (!tokenProvider) return null;
  return tokenProvider();
}

/**
 * 공통 Axios 인스턴스.
 * - `baseURL`: `constants/api.ts`의 `API_BASE_URL` (개발 시 플랫폼별 localhost/10.0.2.2)
 * - Authorization 헤더는 인터셉터가 자동 부착 (ensureAccessToken)
 */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 90_000,
});

apiClient.interceptors.request.use(async (config) => {
  if (!config.headers.Authorization && tokenProvider) {
    const access = await tokenProvider();
    if (access) {
      config.headers.Authorization = `Bearer ${access}`;
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      console.error("[apiClient] 요청 실패", {
        message: error.message,
        code: error.code,
        method: error.config?.method,
        baseURL: error.config?.baseURL,
        path: error.config?.url,
        status: error.response?.status,
        responseData: error.response?.data,
      });
    } else {
      console.error("[apiClient] 요청 실패 (비-Axios)", error);
    }
    return Promise.reject(error);
  },
);
