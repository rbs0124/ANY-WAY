import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  PropsWithChildren,
  useMemo,
  useCallback,
  useRef,
} from "react";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import {
  API_BASE_URL,
  API_ORIGIN,
  getApiDebugInfo,
  getLoginRequestUrl,
} from "@/constants/api";
import {
  disconnectHomeSocket,
  scheduleHomeSocketConnect,
} from "@/lib/home-socket";
import { registerApiTokenProvider } from "@/lib/api";

/**
 * 로그인 API 타임아웃(ms). Expo Go·Tailscale 등 느린 경로에서도 무한 대기 방지.
 */
const LOGIN_FETCH_TIMEOUT_MS = 30_000;
const AUTH_BOOT_FETCH_TIMEOUT_MS = 12_000;

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init?: RequestInit,
  timeoutMs = AUTH_BOOT_FETCH_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

function isAbortError(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "name" in e &&
    (e as { name: string }).name === "AbortError"
  );
}

/** Android/iOS SecureStore 값 크기 제한(약 2048바이트) 대비 — JWT는 ASCII라 문자 수 ≈ 바이트 */
const JWT_CHUNK_MAX = 1800;
const JWT_STORE_LEGACY = "sessionToken";
const JWT_STORE_META = "sessionJwt_v1_n";
const JWT_STORE_CHUNK = (i: number) => `sessionJwt_v1_${i}`;
/** SimpleJWT refresh — 별도 키(액세스와 혼동 방지) */
const REFRESH_STORE_KEY = "sessionRefreshJwt_v1";

async function secureStoreJwt(value: string): Promise<void> {
  await SecureStore.deleteItemAsync(JWT_STORE_LEGACY).catch(() => {});
  const prevMeta = await SecureStore.getItemAsync(JWT_STORE_META).catch(
    () => null,
  );
  if (prevMeta) {
    const prevN = parseInt(prevMeta, 10);
    if (Number.isFinite(prevN) && prevN >= 1 && prevN <= 32) {
      for (let i = 0; i < prevN; i++) {
        await SecureStore.deleteItemAsync(JWT_STORE_CHUNK(i)).catch(() => {});
      }
    }
    await SecureStore.deleteItemAsync(JWT_STORE_META).catch(() => {});
  }

  if (value.length <= JWT_CHUNK_MAX) {
    await SecureStore.setItemAsync(JWT_STORE_LEGACY, value);
    return;
  }

  const chunks: string[] = [];
  for (let i = 0; i < value.length; i += JWT_CHUNK_MAX) {
    chunks.push(value.slice(i, i + JWT_CHUNK_MAX));
  }
  if (chunks.length > 32) {
    throw new Error("JWT_STORE_TOO_MANY_CHUNKS");
  }
  await SecureStore.setItemAsync(JWT_STORE_META, String(chunks.length));
  for (let i = 0; i < chunks.length; i++) {
    await SecureStore.setItemAsync(JWT_STORE_CHUNK(i), chunks[i]);
  }
}

async function secureLoadJwt(): Promise<string | null> {
  const meta = await SecureStore.getItemAsync(JWT_STORE_META).catch(() => null);
  if (meta !== null) {
    const n = parseInt(meta, 10);
    if (!Number.isFinite(n) || n < 1 || n > 32) {
      return null;
    }
    const parts: string[] = [];
    for (let i = 0; i < n; i++) {
      const p = await SecureStore.getItemAsync(JWT_STORE_CHUNK(i));
      if (p === null) return null;
      parts.push(p);
    }
    return parts.join("");
  }
  const legacy = await SecureStore.getItemAsync(JWT_STORE_LEGACY).catch(
    () => null,
  );
  return legacy;
}

async function secureDeleteRefresh(): Promise<void> {
  await SecureStore.deleteItemAsync(REFRESH_STORE_KEY).catch(() => {});
}

async function secureStoreRefresh(value: string): Promise<void> {
  await SecureStore.setItemAsync(REFRESH_STORE_KEY, value);
}

async function secureLoadRefresh(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_STORE_KEY).catch(() => null);
}

async function secureDeleteJwt(): Promise<void> {
  await SecureStore.deleteItemAsync(JWT_STORE_LEGACY).catch(() => {});
  const meta = await SecureStore.getItemAsync(JWT_STORE_META).catch(() => null);
  if (meta !== null) {
    const n = parseInt(meta, 10);
    if (Number.isFinite(n) && n >= 1 && n <= 32) {
      for (let i = 0; i < n; i++) {
        await SecureStore.deleteItemAsync(JWT_STORE_CHUNK(i)).catch(() => {});
      }
    }
    await SecureStore.deleteItemAsync(JWT_STORE_META).catch(() => {});
  }
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(
    base64.length + ((4 - (base64.length % 4)) % 4),
    "=",
  );

  try {
    const decoded =
      typeof globalThis.atob === "function"
        ? globalThis.atob(padded)
        : typeof Buffer === "function"
          ? Buffer.from(padded, "base64").toString("utf8")
          : null;
    if (!decoded) return null;
    return JSON.parse(decoded) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function isRefreshToken(token: string): boolean {
  const payload = decodeJwtPayload(token);
  return !!payload && payload.token_type === "refresh";
}

/** 액세스 JWT 만료 여부 (exp 기준, skew 초만큼 일찍 만료로 간주) */
function isAccessTokenExpired(token: string, skewSec = 60): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== "number") return true;
  const now = Math.floor(Date.now() / 1000);
  return now >= payload.exp - skewSec;
}

async function requestAccessFromRefresh(
  refreshToken: string,
): Promise<string | null> {
  try {
    const res = await fetchWithTimeout(
      `${API_BASE_URL}/users/token/refresh/`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh: refreshToken }),
      },
    );
    const raw = await res.text();
    let data: Record<string, unknown> = {};
    if (raw.trim()) {
      try {
        data = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    if (!res.ok) return null;
    const access = typeof data.access === "string" ? data.access : null;
    if (!access || isRefreshToken(access)) return null;
    return access;
  } catch {
    return null;
  }
}

function extractDetail(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const det = d.detail;
  if (typeof det === "string") return det;
  if (Array.isArray(det) && det.length > 0) {
    const first = det[0];
    return typeof first === "string" ? first : String(first);
  }
  return null;
}

function parseLoginError(data: unknown, status?: number): string {
  if (status === 401 || status === 403) {
    return "아이디/비밀번호가 올바르지 않습니다.";
  }

  if (status === 400) {
    const detail = extractDetail(data);
    if (
      detail &&
      (detail.includes("@gs.anyang.ac.kr") || detail.includes("학교 이메일"))
    ) {
      return "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요.";
    }
    return detail ?? "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요.";
  }

  if (status && status >= 500) {
    return "잠시 후 다시 시도해주세요.";
  }

  const detail = extractDetail(data);
  if (detail) return detail;

  if (!data || typeof data !== "object") {
    return "아이디/비밀번호가 올바르지 않습니다.";
  }

  const d = data as Record<string, unknown>;

  if (typeof d.error === "string") return d.error;

  if (Array.isArray(d.non_field_errors) && d.non_field_errors[0]) {
    return String(d.non_field_errors[0]);
  }

  const fieldErrors = Object.values(d);
  if (fieldErrors.length > 0 && Array.isArray(fieldErrors[0])) {
    return String(fieldErrors[0][0]);
  }

  return "아이디/비밀번호가 올바르지 않습니다.";
}

function formatLoginCatchError(error: unknown): string {
  if (isAbortError(error)) {
    return "잠시 후 다시 시도해주세요.";
  }
  if (error instanceof TypeError) {
    return "잠시 후 다시 시도해주세요.";
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "잠시 후 다시 시도해주세요.";
}

export interface LoginResult {
  success: boolean;
  error?: string;
  /** 자동 로그인 저장(SecureStore)만 실패한 경우. 이번 세션 로그인은 성공. */
  persistFailed?: boolean;
  /** 로그인 직후 API 호출용 (상태 반영 전에 사용) */
  accessToken?: string;
}

interface AuthContextType {
  token: string | null;
  isLoading: boolean;
  isProcessing: boolean;
  login: (
    email: string,
    password: string,
    autoLogin: boolean,
  ) => Promise<LoginResult>;
  logout: () => Promise<void>;
  /** 만료 시 refresh로 액세스 토큰을 갱신해 반환. 불가하면 null(저장소 정리). */
  ensureAccessToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const refreshTokenRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadToken = async () => {
      try {
        let storedToken = await secureLoadJwt();
        const storedRefresh = await secureLoadRefresh();

        if (storedToken && isRefreshToken(storedToken)) {
          console.warn("Stored JWT is a refresh token and will be cleared.");
          await secureDeleteJwt();
          storedToken = null;
        }

        if (storedToken && !isAccessTokenExpired(storedToken)) {
          if (!cancelled) setToken(storedToken);
          return;
        }

        if (storedToken && isAccessTokenExpired(storedToken) && storedRefresh) {
          const newAccess = await requestAccessFromRefresh(storedRefresh);
          if (newAccess) {
            await secureStoreJwt(newAccess);
            if (!cancelled) setToken(newAccess);
            return;
          }
          await secureDeleteJwt();
          await secureDeleteRefresh();
          if (!cancelled) setToken(null);
          return;
        }

        if (storedToken && isAccessTokenExpired(storedToken)) {
          await secureDeleteJwt();
          if (!cancelled) setToken(null);
          return;
        }

        if (!storedToken && storedRefresh) {
          const newAccess = await requestAccessFromRefresh(storedRefresh);
          if (newAccess) {
            await secureStoreJwt(newAccess);
            if (!cancelled) setToken(newAccess);
          } else {
            await secureDeleteRefresh();
            if (!cancelled) setToken(null);
          }
        }
      } catch (e) {
        console.error("Failed to load token:", e);
        if (!cancelled) setToken(null);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    const bootTimeoutId = setTimeout(() => {
      if (cancelled) return;
      console.warn(
        "[Auth] 세션 로드 타임아웃 — 백엔드 연결을 확인하고 로그인 화면으로 진행합니다.",
      );
      setToken(null);
      setIsLoading(false);
    }, AUTH_BOOT_FETCH_TIMEOUT_MS + 2_000);

    void loadToken().finally(() => {
      clearTimeout(bootTimeoutId);
    });

    return () => {
      cancelled = true;
      clearTimeout(bootTimeoutId);
    };
  }, []);

  useEffect(() => {
    console.log(
      "[ANY-WAY API] resolved config:",
      getApiDebugInfo(),
      "platform:",
      Platform.OS,
    );
  }, []);

  /**
   * HTTP 로그인/세션 로드와 웹소켓 생명주기 분리: 토큰이 생긴 뒤에만 비동기로 소켓 시도.
   * 소켓 실패는 lib/home-socket에서 console.error만 하며, 라우팅·로그인 결과에는 영향 없음.
   */
  useEffect(() => {
    if (!token) {
      disconnectHomeSocket();
      return;
    }
    scheduleHomeSocketConnect();
  }, [token]);

  const login = useCallback(
    async (
      email: string,
      password: string,
      autoLogin: boolean,
    ): Promise<LoginResult> => {
      setIsProcessing(true);
      const loginUrl = getLoginRequestUrl();
      const startedAt = Date.now();

      let sessionToken: string | null = null;

      try {
        let response: Response;
        try {
          console.log("[login] request start", {
            loginUrl,
            apiBase: API_BASE_URL,
            platform: Platform.OS,
          });
          response = await fetchWithTimeout(
            loginUrl,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: email.trim(), password }),
            },
            LOGIN_FETCH_TIMEOUT_MS,
          );

          console.log("[login] HTTP response", {
            status: response.status,
            ok: response.ok,
            elapsedMs: Date.now() - startedAt,
          });
        } catch (networkErr) {
          console.error("[login] fetch 실패", networkErr, {
            loginUrl,
            platform: Platform.OS,
            elapsedMs: Date.now() - startedAt,
          });
          return {
            success: false,
            error: formatLoginCatchError(networkErr),
          };
        }

        let data: Record<string, unknown> = {};
        try {
          const raw = await response.text();
          if (raw.trim()) {
            data = JSON.parse(raw) as Record<string, unknown>;
          }
        } catch {
          data = {};
        }

        if (!response.ok) {
          const msg = parseLoginError(data, response.status);
          console.error("[login] HTTP 오류 응답", {
            status: response.status,
            message: msg,
            elapsedMs: Date.now() - startedAt,
          });
          return { success: false, error: msg };
        }

        const token =
          (typeof data.access === "string" && data.access) ||
          (typeof data.access_token === "string" && data.access_token) ||
          (typeof data.token === "string" && data.token);
        if (!token) {
          return {
            success: false,
            error: "서버 응답에 로그인 토큰이 없습니다.",
          };
        }

        if (isRefreshToken(token)) {
          return {
            success: false,
            error:
              "서버에서 잘못된 토큰 형식이 반환되었습니다. 다시 로그인해주세요.",
          };
        }

        const refreshTok =
          typeof data.refresh === "string" && data.refresh
            ? data.refresh
            : null;
        refreshTokenRef.current = refreshTok;

        sessionToken = token;
        setToken(sessionToken);
      } catch (error) {
        console.error("[login] 처리 중 예외", error, {
          loginUrl,
          elapsedMs: Date.now() - startedAt,
        });
        return {
          success: false,
          error: formatLoginCatchError(error),
        };
      } finally {
        setIsProcessing(false);
      }

      if (!sessionToken) {
        return {
          success: false,
          error: "로그인 처리 중 알 수 없는 오류가 발생했습니다.",
        };
      }

      // SecureStore는 화면 전환을 막지 않도록 백그라운드 저장
      void (async () => {
        try {
          if (autoLogin) {
            await secureStoreJwt(sessionToken!);
            if (refreshTokenRef.current) {
              await secureStoreRefresh(refreshTokenRef.current);
            } else {
              await secureDeleteRefresh();
            }
          } else {
            await secureDeleteJwt();
            await secureDeleteRefresh();
          }
        } catch (e) {
          console.error("[login] SecureStore persist failed:", e);
        }
      })();

      console.log("[login] success", { elapsedMs: Date.now() - startedAt });
      return { success: true, accessToken: sessionToken };
    },
    [],
  );

  const logout = useCallback(async () => {
    setIsProcessing(true);
    try {
      disconnectHomeSocket();
      refreshTokenRef.current = null;
      setToken(null);
      await secureDeleteJwt();
      await secureDeleteRefresh();
    } catch (e) {
      console.error("Failed to logout:", e);
    } finally {
      setIsProcessing(false);
    }
  }, []);

  const ensureAccessToken = useCallback(async (): Promise<string | null> => {
    const fromState = token;
    const fromStore =
      fromState === null ? await secureLoadJwt() : null;
    const candidate = fromState ?? fromStore;

    if (
      candidate &&
      !isRefreshToken(candidate) &&
      !isAccessTokenExpired(candidate)
    ) {
      return candidate;
    }

    const rt = refreshTokenRef.current ?? (await secureLoadRefresh());
    if (!rt) {
      if (candidate) {
        setToken(null);
        await secureDeleteJwt();
      }
      return null;
    }

    const newAccess = await requestAccessFromRefresh(rt);
    if (!newAccess) {
      refreshTokenRef.current = null;
      setToken(null);
      await secureDeleteJwt();
      await secureDeleteRefresh();
      return null;
    }

    setToken(newAccess);
    await secureStoreJwt(newAccess);
    return newAccess;
  }, [token]);

  useEffect(() => {
    registerApiTokenProvider(ensureAccessToken);
  }, [ensureAccessToken]);

  const value = useMemo(
    () => ({
      token,
      isLoading,
      isProcessing,
      login,
      logout,
      ensureAccessToken,
    }),
    [token, isLoading, isProcessing, login, logout, ensureAccessToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
