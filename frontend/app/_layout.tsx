import { Stack, useRouter, useSegments } from "expo-router";
import "react-native-gesture-handler";
import "react-native-reanimated";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { useRedirectToActiveDepartureRoom } from "@/hooks/useRedirectToActiveDepartureRoom";
import { useNotifications } from "@/hooks/useNotifications";
import { View, ActivityIndicator, useColorScheme } from "react-native";
import { useEffect } from "react";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import * as SplashScreen from "expo-splash-screen";
import { setupGlobalTypography } from "@/lib/setup-global-typography";
import { configurePushNotificationHandler } from "@/lib/push-notifications";

setupGlobalTypography();
configurePushNotificationHandler();

SplashScreen.preventAutoHideAsync();

// 1. 실제 로직을 담당하는 컴포넌트
const InitialLayout = () => {
  const { token, isLoading } = useAuth(); // 이제 상위에 Provider가 있어 에러가 나지 않습니다.
  const segments = useSegments();
  const router = useRouter();
  const colorScheme = useColorScheme();
  useRedirectToActiveDepartureRoom();
  useNotifications();

  useEffect(() => {
    async function prepare() {
      try {
        // 여기에 폰트 로딩, API 호출 등이 들어갑니다.

        // 2. 테스트를 위해 강제로 3초(3000ms) 대기합니다.
        // 이 시간 동안 app.json에 설정된 splash.png가 보입니다.
        await new Promise((resolve) => setTimeout(resolve, 500));
      } catch (e) {
        console.warn(e);
      } finally {
        // 3. 3초가 지나면 스플래시 화면을 숨깁니다.
        await SplashScreen.hideAsync();
      }
    }

    prepare();
  }, []);

  useEffect(() => {
    if (isLoading) return;

    // 현재 경로가 로그인/회원가입/인덱스 등 인증이 필요 없는 페이지인지 확인
    const inAuthGroup =
      segments[0] === "login" ||
      segments[0] === "register" ||
      segments[0] === "agreement";
    const inSignupFlow =
      segments[0] === "account" || segments[0] === "registerSuccess";
    const inTabsGroup = segments[0] === "(tabs)";

    if (token) {
      // 토큰이 있는데 로그인/회원가입 페이지에 있다면 메인으로 이동
      // (회원가입 중 계좌·완료 화면은 제외)
      if ((inAuthGroup || segments[0] === undefined) && !inSignupFlow) {
        router.replace("/(tabs)");
      }
    } else {
      // 토큰이 없는데 메인 탭 그룹에 들어가려고 하면 로그인으로 이동
      if (inTabsGroup) {
        router.replace("/login");
      }
    }
  }, [token, isLoading, segments]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "fade",
            animationDuration: 300,
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="agreement" />
          <Stack.Screen name="register" />
          <Stack.Screen name="registerSuccess" />
          <Stack.Screen
            name="password"
            options={{
              headerShown: false,
              presentation: "card",
            }}
          />
          <Stack.Screen
            name="account"
            options={{
              headerShown: false,
              presentation: "card",
            }}
          />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="chat" />
          <Stack.Screen
            name="modal"
            options={{
              presentation: "modal",
              title: "Modal",
              headerShown: true,
            }}
          />
          <Stack.Screen name="notification_settings" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="announcement" />
          <Stack.Screen name="questions" />
          <Stack.Screen name="FAQ" />
          <Stack.Screen name="write_question" />
          <Stack.Screen name="logout_popup" />
        </Stack>
      </ThemeProvider>
    </SafeAreaProvider>
  );
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <InitialLayout />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
