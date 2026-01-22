import React, { useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  BackHandler,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import BottomMenuBar from "@/components/BottomMenuBar";

export default function FAQDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const question = params.question as string;
  const answer = params.answer as string;

  useEffect(() => {
    const backAction = () => {
      router.back();
      return true;
    };
    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction,
    );
    return () => backHandler.remove();
  }, []);

  // 텍스트 파싱 헬퍼 (Bold 처리)
  const renderStyledText = (text: string) => {
    if (!text) return null;
    const parts = text.split(/(\[.*?\])/g);

    return (
      <Text style={styles.answerText}>
        {parts.map((part, index) => {
          if (part.startsWith("[") && part.endsWith("]")) {
            return (
              <Text key={index} style={styles.boldText}>
                {part.slice(1, -1)}
              </Text>
            );
          }
          return <Text key={index}>{part}</Text>;
        })}
      </Text>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* 헤더 */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={26} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>FAQ</Text>
      </View>

      {/* 콘텐츠 영역 */}
      <View style={styles.contentWrapper}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Q 섹션 */}
          <View style={styles.sectionContainer}>
            <Text style={styles.labelQ}>Q.</Text>
            <Text style={styles.questionText}>{question}</Text>
          </View>

          {/* [추가] 구분선 (Divider) */}
          <View style={styles.divider} />

          {/* A 섹션 */}
          <View style={styles.sectionContainer}>
            <Text style={styles.labelA}>A.</Text>
            <View style={styles.answerBox}>{renderStyledText(answer)}</View>
          </View>
        </ScrollView>
      </View>
      <BottomMenuBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: Platform.OS === "android" ? "10%" : 0,
    backgroundColor: "#152980",
  },
  header: {
    height: "7%",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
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
  contentWrapper: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    marginTop: 20,
    overflow: "hidden",
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 42,
    paddingBottom: 100,
  },

  // Q & A 스타일링
  sectionContainer: {
    // marginBottom: 20, // Divider로 간격을 대신하므로 제거하거나 줄임
  },

  // [추가] 구분선 스타일
  divider: {
    width: "100%",
    height: 0.5, // 0.50px solid
    backgroundColor: "rgba(144, 144, 144, 0.5)", // rgba(144.66, ... 0.50)
    marginTop: 10,
    marginBottom: 20,
  },

  labelQ: {
    color: "#152980",
    fontSize: 30,
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
    fontWeight: "700",
    marginBottom: 15,
  },
  questionText: {
    color: "black",
    fontSize: 24,
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
    fontWeight: "600",
    marginBottom: 10,
    lineHeight: 34,
  },
  labelA: {
    color: "#152980",
    fontSize: 30,
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
    fontWeight: "700",
    marginBottom: 15,
  },
  answerBox: {
    backgroundColor: "#F3F3F5",
    borderRadius: 10,
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.08)",
    padding: 20,
    minHeight: 150,
  },
  answerText: {
    color: "black",
    fontSize: 14,
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
    fontWeight: "400",
    lineHeight: 22,
    letterSpacing: 0.7,
  },
  boldText: {
    fontWeight: "700",
  },
});
