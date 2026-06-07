import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ImageSourcePropType,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { tabScreenHeaderTitleStyle } from "../../constants/tabScreenLayout";
import {
  supportNormalize,
  supportScreenStyles,
} from "../../constants/supportLayout";

import NoticeIcon from "../../assets/icons/notice.png";
import QuestionIcon from "../../assets/icons/question.png";
import PolicyIcon from "../../assets/icons/policy.png";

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

export default function CustomerSupportScreen() {
  const router = useRouter();

  return (
    <SafeAreaView
      style={supportScreenStyles.container}
      edges={["top", "left", "right"]}
    >
      <View style={supportScreenStyles.header}>
        <Text style={tabScreenHeaderTitleStyle.title}>고객센터</Text>
      </View>

      <View style={supportScreenStyles.contentWrapper}>
        <ScrollView
          contentContainerStyle={supportScreenStyles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <SupportItem
            title="공지사항"
            iconSource={NoticeIcon}
            onPress={() => router.push("/announcement")}
          />
          <SupportItem
            title="문의사항"
            iconSource={QuestionIcon}
            onPress={() => router.push("/questions")}
          />
          <SupportItem
            title="이용약관 및 정책"
            iconSource={PolicyIcon}
            onPress={() => router.push("/policy_list")}
          />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
