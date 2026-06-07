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
import {
  supportNormalize,
  supportScreenStyles,
} from "@/constants/supportLayout";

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
  }, [router]);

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
    <SafeAreaView
      style={supportScreenStyles.container}
      edges={["top", "left", "right"]}
    >
      <View style={supportScreenStyles.header}>
        <TouchableOpacity
          style={supportScreenStyles.backButton}
          onPress={() => router.back()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={26} color="white" />
        </TouchableOpacity>
        <Text style={supportScreenStyles.headerTitle}>FAQ</Text>
      </View>

      <View style={supportScreenStyles.contentWrapper}>
        <ScrollView
          contentContainerStyle={supportScreenStyles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.sectionContainer}>
            <Text style={styles.labelQ}>Q.</Text>
            <Text style={styles.questionText}>{question}</Text>
          </View>

          <View style={styles.divider} />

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
  sectionContainer: {},
  divider: {
    width: "100%",
    height: 0.5,
    backgroundColor: "rgba(144, 144, 144, 0.5)",
    marginTop: supportNormalize(10),
    marginBottom: supportNormalize(20),
  },
  labelQ: {
    color: "#152980",
    fontSize: supportNormalize(30),
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
    fontWeight: "700",
    marginBottom: supportNormalize(15),
  },
  questionText: {
    color: "black",
    fontSize: supportNormalize(24),
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
    fontWeight: "600",
    marginBottom: supportNormalize(10),
    lineHeight: supportNormalize(34),
  },
  labelA: {
    color: "#152980",
    fontSize: supportNormalize(30),
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
    fontWeight: "700",
    marginBottom: supportNormalize(15),
  },
  answerBox: {
    backgroundColor: "#F3F3F5",
    borderRadius: supportNormalize(10),
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.08)",
    padding: supportNormalize(20),
    minHeight: supportNormalize(150),
  },
  answerText: {
    color: "black",
    fontSize: supportNormalize(14),
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
    fontWeight: "400",
    lineHeight: supportNormalize(22),
    letterSpacing: 0.7,
  },
  boldText: {
    fontWeight: "700",
  },
});
