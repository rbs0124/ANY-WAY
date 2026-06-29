import React, { useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  BackHandler,
  ImageSourcePropType,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import BottomMenuBar from "@/components/BottomMenuBar";
import {
  supportNormalize,
  supportScreenStyles,
} from "@/constants/supportLayout";

import NoticeIcon from "../assets/icons/write.png";
import FAQIcon from "../assets/icons/FAQ.png";

const SupportItem = ({
  title,
  iconSource,
  onPress,
}: {
  title: string;
  iconSource: ImageSourcePropType;
  onPress?: () => void;
}) => (
  <TouchableOpacity
    style={supportScreenStyles.listItem}
    onPress={onPress}
    activeOpacity={0.7}
  >
    <View style={supportScreenStyles.leftSection}>
      <View style={supportScreenStyles.iconWrapper}>
        <Image
          source={iconSource}
          style={supportScreenStyles.iconImage}
          contentFit="contain"
        />
      </View>
      <Text style={supportScreenStyles.listItemText}>{title}</Text>
    </View>
    <Ionicons
      name="chevron-forward"
      size={supportNormalize(20)}
      color="#8E8E93"
    />
  </TouchableOpacity>
);

export default function QuestionsScreen() {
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
        <Text style={supportScreenStyles.headerTitle}>문의사항</Text>
      </View>

      <View style={supportScreenStyles.contentWrapper}>
        <ScrollView
          contentContainerStyle={supportScreenStyles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <SupportItem
            title="문의사항 작성"
            iconSource={NoticeIcon}
            onPress={() => router.push("/write_question")}
          />
          <SupportItem
            title="자주 묻는 질문 (FAQ)"
            iconSource={FAQIcon}
            onPress={() => router.push("/FAQ")}
          />
        </ScrollView>
      </View>
      <BottomMenuBar />
    </SafeAreaView>
  );
}
