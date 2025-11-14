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

const API_BASE_URL = Constants.expoConfig?.extra?.apiBaseUrl as string;

if (!API_BASE_URL) {
  throw new Error("apiBaseUrl is not set in app.json");
}

interface AuthContextType {
  token: string | null;
  isLoading: boolean;
  isProcessing: boolean;
  login: (
    email: string,
    password: string,
    autoLogin: boolean
  ) => Promise<{ success: boolean; error?: string }>;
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
        const storedToken = await SecureStore.getItemAsync("sessionToken");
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
    ): Promise<{ success: boolean; error?: string }> => {
      if (isProcessing) return { success: false, error: "Processing" };
      setIsProcessing(true);
      try {
        const response = await fetch(`${API_BASE_URL}/users/login/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.detail || data.error || "로그인 정보가 올바르지 않습니다."
          );
        }

        const sessionToken = data.token || data.access_token;
        if (!sessionToken) {
          throw new Error("서버 응답에 토큰이 없습니다.");
        }

        setToken(sessionToken);

        if (autoLogin) {
          await SecureStore.setItemAsync("sessionToken", sessionToken);
        }
        setIsProcessing(false);
        return { success: true };
      } catch (error) {
        console.error("Login failed:", error);
        setIsProcessing(false);
        return { success: false, error: (error as Error).message };
      }
    },
    [isProcessing]
  );

  const logout = useCallback(async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setToken(null);
    await SecureStore.deleteItemAsync("sessionToken");
    setIsProcessing(false);
  }, [isProcessing]);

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
