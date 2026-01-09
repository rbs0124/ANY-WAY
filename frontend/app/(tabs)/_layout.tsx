import { Tabs } from "expo-router";
import React from "react";
import { HapticTab } from "@/components/haptic-tab";
import CreditCardIcon from "@/assets/icons/Credit_card.svg";
import HomeIcon from "@/assets/icons/Home.svg";
import SupportAgentIcon from "@/assets/icons/Support_agent.svg";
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
          paddingHorizontal: "5%",
          borderTopWidth: 0,
          height: "11%",
          paddingTop: "5%",

          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
        },

        tabBarShowLabel: false,
      }}
    >
      <Tabs.Screen
        name="settlement_details"
        options={{
          title: "SettlementDetails",
          tabBarIcon: ({ size }) => (
            <CreditCardIcon width={size} height={size} />
          ),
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
        name="support_agent"
        options={{
          title: "SupportAgent",
          tabBarIcon: ({ size }) => (
            <SupportAgentIcon width={size} height={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ size }) => <SettingsIcon width={size} height={size} />,
        }}
      />
      <Tabs.Screen
        name="notification_settings"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="logout_popup"
        options={{
          href: null, // 이 설정이 있으면 하단 메뉴바에 나타나지 않습니다.
        }}
      />
      <Tabs.Screen
        name="announcement"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="questions"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="FAQ"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="write_question"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}
