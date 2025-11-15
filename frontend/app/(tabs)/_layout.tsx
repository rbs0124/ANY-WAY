import { Tabs } from "expo-router";
import React from "react";
import { HapticTab } from "@/components/haptic-tab";
import InfoIcon from "@/assets/icons/Info.svg";
import HomeIcon from "@/assets/icons/Home.svg";
import DatabaseIcon from "@/assets/icons/Database.svg";
import SettingsIcon from "@/assets/icons/Settings.svg";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#FFFFFF",
        tabBarInactiveTintColor: "#FFFFFF",
        headerShown: false,
        tabBarButton: HapticTab,

        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopWidth: 0,
          height: "12%",
          paddingTop: 16,
          paddingBottom: 16,

          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
        },

        tabBarShowLabel: false,
      }}
    >
      <Tabs.Screen
        name="database"
        options={{
          title: "Database",
          tabBarIcon: ({ size }) => <DatabaseIcon width={size} height={size} />,
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ size }) => <HomeIcon width={size} height={size} />,
        }}
      />
      <Tabs.Screen
        name="info"
        options={{
          title: "Info",
          tabBarIcon: ({ size }) => <InfoIcon width={size} height={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ size }) => <SettingsIcon width={size} height={size} />,
        }}
      />
    </Tabs>
  );
}
