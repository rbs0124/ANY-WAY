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

/*
const API_BASE_URL = Constants.expoConfig?.extra?.apiBaseUrl as string;

if (!API_BASE_URL) {
  throw new Error("apiBaseUrl is not set in app.json");
}
*/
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
    () => null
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
    () => null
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

function parseLoginError(data: unknown): string {
  if (!data || typeof data !== "object") {
    return "로그인 정보가 올바르지 않습니다.";
  }
  const d = data as Record<string, unknown>;
  if (typeof d.detail === "string") return d.detail;
  if (typeof d.error === "string") return d.error;
  const nonField = d.non_field_errors;
  if (Array.isArray(nonField) && typeof nonField[0] === "string") {
    return nonField[0];
  }
  return "로그인 정보가 올바르지 않습니다.";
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
    autoLogin: boolean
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
        if (storedToken) {
          setToken(storedToken);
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
      autoLogin: boolean
    ): Promise<LoginResult> => {
      setIsProcessing(true);
      try {
        const response = await fetch(`${API_BASE_URL}/users/login/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), password }),
        });

        let data: Record<string, unknown> = {};
        try {
          data = (await response.json()) as Record<string, unknown>;
        } catch {
          data = {};
        }

        if (!response.ok) {
          throw new Error(parseLoginError(data));
        }

        const sessionToken =
          (typeof data.access === "string" && data.access) ||
          (typeof data.access_token === "string" && data.access_token) ||
          (typeof data.token === "string" && data.token);
        if (!sessionToken) {
          throw new Error("서버 응답에 토큰이 없습니다.");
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
    []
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
    [token, isLoading, isProcessing, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
