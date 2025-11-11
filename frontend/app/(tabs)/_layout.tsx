import { Tabs } from "expo-router";
import React from "react";
import { HapticTab } from "@/components/haptic-tab";
import InfoIcon from "@/assets/icons/Info.svg";
import GridIcon from "@/assets/icons/Grid.svg";
import HomeIcon from "@/assets/icons/Home.svg";
import CalendarIcon from "@/assets/icons/Calendar.svg";

const SvgIcon = ({
  Svg,
  color,
  size,
}: {
  Svg: React.ElementType;
  color: string;
  size: number;
}) => {
  return <Svg width={size} height={size} fill={color} />;
};

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "white",
        tabBarInactiveTintColor: "rgba(255, 255, 255, 0.6)",
        headerShown: false,
        tabBarButton: HapticTab,

        tabBarStyle: {
          backgroundColor: "#152980",
          borderTopWidth: 0,
          height: 100,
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
        name="Info"
        options={{
          title: "Info",
          tabBarIcon: ({ color, size }) => (
            <SvgIcon Svg={InfoIcon} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="Grid"
        options={{
          title: "Grid",
          tabBarIcon: ({ color, size }) => (
            <SvgIcon Svg={GridIcon} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => (
            <SvgIcon Svg={HomeIcon} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="Calendar"
        options={{
          title: "Calendar",
          tabBarIcon: ({ color, size }) => (
            <SvgIcon Svg={CalendarIcon} size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
