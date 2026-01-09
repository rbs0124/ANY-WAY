import React from "react";
import { View, StyleSheet } from "react-native";
import {
  createMaterialTopTabNavigator,
  MaterialTopTabNavigationOptions,
  MaterialTopTabNavigationEventMap,
} from "@react-navigation/material-top-tabs";
import { withLayoutContext } from "expo-router";
import { TabNavigationState, ParamListBase } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import BottomMenuBar from "@/components/BottomMenuBar";

// 1. Expo Router와 MaterialTopTabs 연결 설정 (유지)
const { Navigator } = createMaterialTopTabNavigator();
export const MaterialTopTabs = withLayoutContext<
  MaterialTopTabNavigationOptions,
  typeof Navigator,
  TabNavigationState<ParamListBase>,
  MaterialTopTabNavigationEventMap
>(Navigator);

export default function TabLayout() {
  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <MaterialTopTabs
          tabBar={() => null}
          screenOptions={{
            // 최적화 및 기본 동작 설정
            lazy: true,
            lazyPlaceholder: () => (
              <View style={{ flex: 1, backgroundColor: "#F8F8F8" }} />
            ),
            animationEnabled: true, // 슬라이드 애니메이션 유지
          }}
        >
          {/* 탭바 관련 options(icon 등)를 모두 제거하고 name만 남김 */}
          <MaterialTopTabs.Screen name="settlement_details" />
          <MaterialTopTabs.Screen name="index" />
          <MaterialTopTabs.Screen name="support_agent" />
          <MaterialTopTabs.Screen name="settings" />
        </MaterialTopTabs>
        <BottomMenuBar />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F8F8",
  },
});
