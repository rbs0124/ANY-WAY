import React, { useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  BackHandler,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import BottomMenuBar from "@/components/BottomMenuBar";
import {
  supportNormalize,
  supportScreenStyles,
} from "@/constants/supportLayout";

export default function NoticeScreen() {
  const router = useRouter();

  useEffect(() => {
    const backAction = () => {
      router.push("/support_agent");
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
        <TouchableOpacity
          style={supportScreenStyles.backButton}
          onPress={() => router.push("/support_agent")}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={26} color="white" />
        </TouchableOpacity>
        <Text style={supportScreenStyles.headerTitle}>공지사항</Text>
      </View>

      <View style={supportScreenStyles.contentWrapper}>
        <ScrollView
          contentContainerStyle={[
            supportScreenStyles.scrollContent,
            styles.scrollContentCentered,
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.emptyContainer}>
            <Ionicons name="megaphone-outline" size={60} color="#D0D0D0" />
            <Text style={styles.emptyText}>등록된 공지사항이 없습니다.</Text>
          </View>
        </ScrollView>
      </View>
      <BottomMenuBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scrollContentCentered: {
    flexGrow: 1,
    justifyContent: "center",
  },
  emptyContainer: {
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: supportNormalize(40),
  },
  emptyText: {
    marginTop: supportNormalize(16),
    fontSize: supportNormalize(16),
    color: "#8E8E93",
    fontWeight: "500",
  },
});
