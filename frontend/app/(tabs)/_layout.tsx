import React, { useState, useEffect } from "react";
import { View, StyleSheet, BackHandler } from "react-native";
import {
  createMaterialTopTabNavigator,
  MaterialTopTabNavigationOptions,
  MaterialTopTabNavigationEventMap,
} from "@react-navigation/material-top-tabs";
import { withLayoutContext } from "expo-router";
import { TabNavigationState, ParamListBase } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import BottomMenuBar from "@/components/BottomMenuBar";
import ExitPopup from "@/components/ExitPopup"; // [추가] 팝업 컴포넌트
import { useRedirectToActiveDepartureRoom } from "@/hooks/useRedirectToActiveDepartureRoom";

const { Navigator } = createMaterialTopTabNavigator();
export const MaterialTopTabs = withLayoutContext<
  MaterialTopTabNavigationOptions,
  typeof Navigator,
  TabNavigationState<ParamListBase>,
  MaterialTopTabNavigationEventMap
>(Navigator);

export default function TabLayout() {
  // [추가] 팝업 상태 관리
  const [exitModalVisible, setExitModalVisible] = useState(false);
  useRedirectToActiveDepartureRoom();

  // [추가] 탭 레이아웃 레벨의 뒤로가기 핸들러
  useEffect(() => {
    const backAction = () => {
      // 자식 화면(각 탭 내부)에서 true를 반환하지 않았다면
      // 여기까지 이벤트가 전파되어 앱 종료 팝업을 띄움
      setExitModalVisible(true);
      return true; // 시스템 뒤로가기(앱 바로 꺼짐) 방지
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction
    );

    return () => backHandler.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <MaterialTopTabs
          tabBar={() => null}
          screenOptions={{
            lazy: true,
            lazyPlaceholder: () => (
              <View style={{ flex: 1, backgroundColor: "#F8F8F8" }} />
            ),
            animationEnabled: true,
          }}
        >
          <MaterialTopTabs.Screen name="settlement_details" />
          <MaterialTopTabs.Screen name="index" />
          <MaterialTopTabs.Screen name="support_agent" />
          <MaterialTopTabs.Screen name="settings" />
        </MaterialTopTabs>

        <BottomMenuBar />

        {/* [추가] 팝업 컴포넌트 배치 (최상위) */}
        <ExitPopup
          visible={exitModalVisible}
          onClose={() => setExitModalVisible(false)}
          onConfirm={() => BackHandler.exitApp()}
        />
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
