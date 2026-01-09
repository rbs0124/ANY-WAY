import React from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
} from "react-native";
import { useRouter, useSegments } from "expo-router";
import CreditCardIcon from "@/assets/icons/Credit_card.svg";
import HomeIcon from "@/assets/icons/Home.svg";
import SupportAgentIcon from "@/assets/icons/Support_agent.svg";
import SettingsIcon from "@/assets/icons/Settings.svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function BottomMenuBar() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const segments = useSegments();
  const { width: windowWidth } = useWindowDimensions();

  const currentTab = segments[segments.length - 1];
  const dynamicItemWidth = windowWidth * 0.225;

  const tabs = [
    { name: "settlement_details", Icon: CreditCardIcon },
    { name: "index", Icon: HomeIcon },
    { name: "support_agent", Icon: SupportAgentIcon },
    { name: "settings", Icon: SettingsIcon },
  ];

  const handlePress = (name: string) => {
    const path = name === "index" ? "/(tabs)" : `/${name}`;
    router.navigate(path as any);
  };
  return (
    <View
      style={[
        styles.tabBar,
        {
          height: Platform.OS === "ios" ? 110 + insets.bottom : 110,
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
              style={[styles.tabItem, { width: dynamicItemWidth }]}
            >
              <tab.Icon
                width={26}
                height={26}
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
    height: "13%",
    borderTopWidth: 0.5,
    borderTopColor: "#E0E0E0",
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 1000, // 최상단에 뜨도록 설정
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 5,
  },
  container: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingBottom: "6%",
  },
  tabItem: {
    justifyContent: "center",
    alignItems: "center",
    height: "100%",
  },
});
