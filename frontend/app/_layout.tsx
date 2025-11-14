import { Stack } from "expo-router";
import "react-native-reanimated";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { View, ActivityIndicator } from "react-native";

export default function RootLayout() {
  return (
    <AuthProvider>
      <LayoutController />
    </AuthProvider>
  );
}

function LayoutController() {
  const { token, isLoading } = useAuth();

  return <InnerLayout token={token} isLoading={isLoading} />;
}

function InnerLayout({
  token,
  isLoading,
}: {
  token: string | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (token) {
    return (
      <Stack key="authed-stack" screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="modal" />
      </Stack>
    );
  } else {
    return (
      <Stack key="guest-stack" screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="register" />
        <Stack.Screen name="registerSuccess" />
      </Stack>
    );
  }
}
