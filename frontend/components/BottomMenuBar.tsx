import React from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Dimensions,
  PixelRatio,
  DeviceEventEmitter,
} from "react-native";
import { useRouter, useSegments } from "expo-router";
import CreditCardIcon from "@/assets/icons/Credit_card.svg";
import HomeIcon from "@/assets/icons/Home.svg";
import SupportAgentIcon from "@/assets/icons/Support_agent.svg";
import SettingsIcon from "@/assets/icons/Settings.svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// --- [Refactoring] 반응형 유틸리티 함수 ---
const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SCALE_BASE_WIDTH = 375;

function normalize(size: number) {
  const rawScale = SCREEN_WIDTH / SCALE_BASE_WIDTH;
  const scale = Math.max(0.9, Math.min(rawScale, 1.15));
  const newSize = size * scale;
  if (Platform.OS === "ios") {
    return Math.round(PixelRatio.roundToNearestPixel(newSize));
  } else {
    return Math.round(PixelRatio.roundToNearestPixel(newSize)) - 1;
  }
}

export default function BottomMenuBar() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const segments = useSegments();

  const currentTab = segments[segments.length - 1];

  // 아이콘 크기 정규화
  const iconSize = normalize(28);

  const tabs = [
    { name: "settlement_details", Icon: CreditCardIcon },
    { name: "index", Icon: HomeIcon },
    { name: "support_agent", Icon: SupportAgentIcon },
    { name: "settings", Icon: SettingsIcon },
  ];

  const handlePress = (name: string) => {
    const isHome = name === "index";
    const isCurrentlyAtHome = currentTab === "(tabs)";

    if (isHome && isCurrentlyAtHome) {
      DeviceEventEmitter.emit("event.resetHomeView");
    }

    const path = name === "index" ? "/(tabs)" : `/${name}`;
    router.navigate(path as any);
  };

  return (
    <View
      style={[
        styles.tabBar,
        {
          height:
            Platform.OS === "ios"
              ? normalize(90) + insets.bottom
              : normalize(90),
          paddingBottom: Platform.OS === "ios" ? insets.bottom : 0,
        },
      ]}
    >
      <View style={styles.container}>
        {tabs.map((tab) => {
          const isFocused =
            currentTab === tab.name ||
            (tab.name === "index" && currentTab === "(tabs)");
          return (
            <TouchableOpacity
              key={tab.name}
              onPress={() => handlePress(tab.name)}
              style={styles.tabItem}
              activeOpacity={0.7}
            >
              <tab.Icon
                width={iconSize}
                height={iconSize}
                fill={isFocused ? "#152980" : "#8E8E93"}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: 0.5,
    borderTopColor: "#E0E0E0",
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 5,
  },
  container: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: normalize(12),
    paddingHorizontal: normalize(27),
  },
  tabItem: {
    flex: 1, // 남은 공간(전체 - 패딩)을 4등분
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
});
