import { Stack, useRouter, useSegments } from "expo-router";
import "react-native-reanimated";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { View, ActivityIndicator } from "react-native";
import { useEffect } from "react";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { useColorScheme } from "react-native";
import { StatusBar } from "expo-status-bar";

const InitialLayout = () => {
  const { token, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const colorScheme = useColorScheme();

  useEffect(() => {
    if (isLoading) return;

    const inTabsGroup = segments[0] === "(tabs)";

    if (token && !inTabsGroup) {
      router.replace("/(tabs)");
    } else if (!token && inTabsGroup) {
      router.replace("/login");
    }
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
        {/* 수신 버전: 인증 관련 화면들 */}
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="registerSuccess" />

        {/* 수신 버전: 메인 탭 구조 (내부의 index.tsx가 "/" 경로를 담당하게 됨) */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

        {/* 현재 버전(HEAD)에서 유지해야 할 화면 */}
        <Stack.Screen name="chat" />

        {/* 공통 모달 설정 */}
        <Stack.Screen
          name="modal"
          options={{ presentation: "modal", title: "Modal", headerShown: true }}
        />
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
};
