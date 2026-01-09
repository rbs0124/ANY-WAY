import { Stack, useRouter, useSegments } from "expo-router";
import "react-native-reanimated";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { View, ActivityIndicator, useColorScheme } from "react-native";
import { useEffect } from "react";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";

// 1. 실제 로직을 담당하는 컴포넌트
const InitialLayout = () => {
  const { token, isLoading } = useAuth(); // 이제 상위에 Provider가 있어 에러가 나지 않습니다.
  const segments = useSegments();
  const router = useRouter();
  const colorScheme = useColorScheme();

  useEffect(() => {
    if (isLoading) return;

    /* 백엔드 연동 전까지 이 가드 로직을 주석 처리합니다.
    const inTabsGroup = segments[0] === "(tabs)";

    if (token && !inTabsGroup) {
      router.replace("/(tabs)");
    } else if (!token && inTabsGroup) {
      router.replace("/login");
    }
    */
  }, [token, isLoading, segments, router]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="registerSuccess" />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="chat" />
        <Stack.Screen
          name="modal"
          options={{ presentation: "modal", title: "Modal", headerShown: true }}
        />
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
};

// 2. 최상위에서 Provider를 주입하는 RootLayout (반드시 export default)
export default function RootLayout() {
  return (
    <AuthProvider>
      <InitialLayout />
    </AuthProvider>
  );
}
