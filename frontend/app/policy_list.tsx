import React, { useEffect } from "react";
import {
  StyleSheet,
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

export default function PolicyListScreen() {
  const router = useRouter();

  // 버튼 데이터 (서비스 운영정책 제외)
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
      backAction
    );

    return () => backHandler.remove();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.push("/(tabs)/support_agent")}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={24} color="white" />
        </Pressable>
        <Text style={styles.headerTitle}>이용약관</Text>
      </View>

      <View style={styles.whiteContentArea}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {policyButtons.map((item) => (
            <Pressable
              key={item.type}
              style={styles.policyButton}
              onPress={() => router.push(`/terms/${item.type}` as any)}
            >
              <Text style={styles.buttonText}>{item.title}</Text>
              <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <BottomMenuBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: "10%",
    backgroundColor: "#152980",
  },
  header: {
    height: "7%",
    justifyContent: "center",
    alignItems: "center",
  },
  backButton: {
    position: "absolute",
    left: "5%",
    paddingTop: "1%",
    zIndex: 10,
  },
  headerTitle: {
    color: "white",
    fontSize: 20,
    fontWeight: "700",
  },
  whiteContentArea: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    marginTop: 20,
    overflow: "hidden",
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 40,
    paddingBottom: 40,
  },
  policyButton: {
    width: "100%",
    height: 50,
    backgroundColor: "white",
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 17,
    marginBottom: 16,
    // 그림자 설정 (iOS)
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    // 그림자 설정 (Android)
    elevation: 3,
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  buttonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "black",
    flex: 1,
    marginRight: 10,
  },
});
