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
import Markdown from "react-native-markdown-display";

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
          contentContainerStyle={styles.scrollContent}
        >
          <Markdown style={markdownStyles}>{data.content}</Markdown>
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
    paddingTop: 20,
    paddingBottom: 100,
  },
  contentTitle: {
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 16,
    marginTop: "10%",
  },
});

const markdownStyles = StyleSheet.create({
  body: {
    fontSize: 14,
    color: "black",
    lineHeight: 24,
    textAlign: "justify", // 양쪽 정렬
  },
  // heading2 (## 제목)
  heading2: {
    fontSize: 16,
    marginTop: 5,
    marginBottom: 5,
    fontWeight: "bold",
  },
  // 볼드체 (**텍스트**)
  strong: {
    fontWeight: "bold",
  },
  // 리스트 아이템 (1. 또는 -)
  list_item: {
    marginVertical: 2,
  },
  // 인용문 (> 텍스트)
  blockquote: {
    backgroundColor: "#EFEFEF",
    padding: 10,
    borderRadius: 4,
  },
});
