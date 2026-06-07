import React, { useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  BackHandler,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import { TERMS_DATA, TermsType } from "@/constants/TermsData";
import BottomMenuBar from "@/components/BottomMenuBar";
import Markdown from "react-native-markdown-display";
import {
  supportNormalize,
  supportScreenStyles,
} from "@/constants/supportLayout";

export default function DynamicTermsScreen() {
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type: TermsType }>();

  const data = TERMS_DATA[type || "service"];

  useEffect(() => {
    const backAction = () => {
      router.push("/policy_list");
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
          onPress={() => router.push("/policy_list")}
          style={supportScreenStyles.backButton}
        >
          <Ionicons name="chevron-back" size={26} color="white" />
        </Pressable>
        <Text style={supportScreenStyles.headerTitle}>이용약관</Text>
      </View>

      <View style={supportScreenStyles.contentWrapper}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={supportScreenStyles.scrollContent}
        >
          <Text style={styles.contentTitle}>{data.title}</Text>
          <Markdown style={markdownStyles}>{data.content}</Markdown>
        </ScrollView>
      </View>

      <BottomMenuBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  contentTitle: {
    fontSize: supportNormalize(20),
    fontWeight: "700",
    textAlign: "center",
    marginBottom: supportNormalize(16),
    color: "black",
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
  },
});

const markdownStyles = StyleSheet.create({
  body: {
    fontSize: supportNormalize(14),
    color: "black",
    lineHeight: supportNormalize(24),
    textAlign: "justify",
  },
  heading2: {
    fontSize: supportNormalize(16),
    marginTop: supportNormalize(5),
    marginBottom: supportNormalize(5),
    fontWeight: "bold",
  },
  strong: {
    fontWeight: "bold",
  },
  list_item: {
    marginVertical: supportNormalize(2),
  },
  blockquote: {
    backgroundColor: "#EFEFEF",
    padding: supportNormalize(10),
    borderRadius: supportNormalize(4),
  },
});
