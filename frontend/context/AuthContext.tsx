import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  PropsWithChildren,
  useMemo,
  useCallback,
} from "react";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";

const API_BASE_URL =
  Constants.expoConfig?.extra?.apiBaseUrl || "http://localhost:8000/api";

/** Android/iOS SecureStore 값 크기 제한(약 2048바이트) 대비 — JWT는 ASCII라 문자 수 ≈ 바이트 */
const JWT_CHUNK_MAX = 1800;
const JWT_STORE_LEGACY = "sessionToken";
const JWT_STORE_META = "sessionJwt_v1_n";
const JWT_STORE_CHUNK = (i: number) => `sessionJwt_v1_${i}`;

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

function parseLoginError(data: unknown, status?: number): string {
  // 1. 인증 실패 (가장 흔한 케이스)
  if (status === 401) {
    return "이메일 또는 비밀번호가 일치하지 않습니다.";
  }

  // 2. 서버 내부 오류
  if (status && status >= 500) {
    return "서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
  }

  if (!data || typeof data !== "object") {
    return "로그인 정보를 확인해주세요.";
  }

  const d = data as Record<string, any>;

  // 3. Django/DRF에서 흔히 사용하는 에러 키값들 파싱
  if (typeof d.detail === "string") return d.detail;
  if (typeof d.error === "string") return d.error;

  // non_field_errors (로그인 실패 시 전체 에러)
  if (Array.isArray(d.non_field_errors) && d.non_field_errors[0]) {
    return d.non_field_errors[0];
  }

  // 필드별 에러 (email, password 등)가 있다면 첫 번째 에러 메시지 반환
  const fieldErrors = Object.values(d);
  if (fieldErrors.length > 0 && Array.isArray(fieldErrors[0])) {
    return fieldErrors[0][0];
  }

  return "로그인 중 알 수 없는 오류가 발생했습니다.";
}

export interface LoginResult {
  success: boolean;
  error?: string;
  /** 자동 로그인 저장(SecureStore)만 실패한 경우. 이번 세션 로그인은 성공. */
  persistFailed?: boolean;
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

  useEffect(() => {
    const loadToken = async () => {
      try {
        const storedToken = await secureLoadJwt();
        if (storedToken && !isRefreshToken(storedToken)) {
          setToken(storedToken);
        } else if (storedToken) {
          console.warn("Stored JWT is a refresh token and will be cleared.");
          await secureDeleteJwt();
        }
      } catch (e) {
        console.error("Failed to load token:", e);
      } finally {
        setIsLoading(false);
      }
    };
    loadToken();
  }, []);

  const login = useCallback(
    async (
      email: string,
      password: string,
      autoLogin: boolean,
    ): Promise<LoginResult> => {
      setIsProcessing(true);
      try {
        const response = await fetch(`${API_BASE_URL}/users/login/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), password }),
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          // 에러 발생 시 상태 코드(response.status)를 함께 전달
          throw new Error(parseLoginError(data, response.status));
        }

        const sessionToken =
          (typeof data.access === "string" && data.access) ||
          (typeof data.access_token === "string" && data.access_token) ||
          (typeof data.token === "string" && data.token);
        if (!sessionToken) {
          throw new Error("서버 응답에 토큰이 없습니다.");
        }

        if (isRefreshToken(sessionToken)) {
          throw new Error(
            "서버에서 잘못된 토큰 형식이 반환되었습니다. 다시 로그인해주세요.",
          );
        }

        setToken(sessionToken);

        let persistFailed = false;
        if (autoLogin) {
          try {
            await secureStoreJwt(sessionToken);
          } catch (e) {
            console.error("SecureStore setItem failed (auto login):", e);
            persistFailed = true;
          }
        } else {
          try {
            await secureDeleteJwt();
          } catch {
            /* no stored session */
          }
        }
        return persistFailed
          ? { success: true, persistFailed: true }
          : { success: true };
      } catch (error) {
        console.error("Login failed:", error);
        return { success: false, error: (error as Error).message };
      } finally {
        setIsProcessing(false);
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    setIsProcessing(true);
    try {
      setToken(null);
      await secureDeleteJwt();
    } catch (e) {
      console.error("Failed to logout:", e);
    } finally {
      setIsProcessing(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      token,
      isLoading,
      isProcessing,
      login,
      logout,
    }),
    [token, isLoading, isProcessing, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
