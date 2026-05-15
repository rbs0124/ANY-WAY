import axios from "axios";
import { API_BASE_URL } from "@/constants/api";

/**
 * 공통 Axios 인스턴스.
 * - `baseURL`: `http://100.102.26.100:8000/api` (기본값, `constants/api.ts`·`app.json` extra와 동기화)
 * - 상대 경로만 넘기면 됨 (예: `users/login/` 은 Auth에서 fetch 사용, 여기서는 `chat/...` 등)
 */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 90_000,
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
