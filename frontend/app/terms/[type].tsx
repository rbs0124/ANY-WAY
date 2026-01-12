import React, { useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  BackHandler,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import { TERMS_DATA, TermsType } from "@/constants/TermsData";
import BottomMenuBar from "@/components/BottomMenuBar";

export default function DynamicTermsScreen() {
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type: TermsType }>(); // 파라미터 추출

  // 데이터가 없으면 기본값으로 서비스 약관 표시
  const data = TERMS_DATA[type || "service"];

  useEffect(() => {
    const backAction = () => {
      router.push("/policy_list");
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
          onPress={() => router.push("/policy_list")}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={24} color="white" />
        </Pressable>
        <Text style={styles.headerTitle}>이용약관</Text>
      </View>

      <View style={styles.whiteContentArea}>
        <Text style={styles.contentTitle}>{data.title}</Text>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 100 }}
        >
          <Text style={styles.termsText}>{data.content}</Text>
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
  contentTitle: {
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 16,
    marginTop: "10%",
  },
  termsText: {
    width: "88%",
    fontSize: 14,
    color: "black",
    lineHeight: 22,
    marginLeft: "6%",
    marginRight: "6%",
    textAlign: "justify",
  },
});
