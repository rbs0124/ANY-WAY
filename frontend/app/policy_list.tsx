import React, { useEffect } from "react";
import {
  Text,
  View,
  Pressable,
  ScrollView,
  BackHandler,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import BottomMenuBar from "@/components/BottomMenuBar";
import {
  supportNormalize,
  supportScreenStyles,
} from "@/constants/supportLayout";

export default function PolicyListScreen() {
  const router = useRouter();

  const policyButtons = [
    { title: "서비스 이용약관", type: "service" },
    { title: "개인정보 처리방침", type: "privacy" },
    { title: "청소년 보호정책", type: "youth" },
    { title: "개인정보 수집 및 이용 동의", type: "consent" },
  ];

  useEffect(() => {
    const backAction = () => {
      router.push("/(tabs)/support_agent");
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction,
    );

    return () => backHandler.remove();
  }, [router]);

  return (
    <SafeAreaView
      style={supportScreenStyles.container}
      edges={["top", "left", "right"]}
    >
      <View style={supportScreenStyles.header}>
        <Pressable
          onPress={() => router.push("/(tabs)/support_agent")}
          style={supportScreenStyles.backButton}
        >
          <Ionicons name="chevron-back" size={26} color="white" />
        </Pressable>
        <Text style={supportScreenStyles.headerTitle}>이용약관</Text>
      </View>

      <View style={supportScreenStyles.contentWrapper}>
        <ScrollView
          contentContainerStyle={supportScreenStyles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {policyButtons.map((item) => (
            <Pressable
              key={item.type}
              style={supportScreenStyles.listItem}
              onPress={() => router.push(`/terms/${item.type}` as any)}
            >
              <Text style={supportScreenStyles.listItemText}>{item.title}</Text>
              <Ionicons
                name="chevron-forward"
                size={supportNormalize(20)}
                color="#8E8E93"
              />
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <BottomMenuBar />
    </SafeAreaView>
  );
}
