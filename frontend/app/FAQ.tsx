import React, { useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  BackHandler,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import BottomMenuBar from "@/components/BottomMenuBar";
import { FAQ_DATA } from "@/constants/FAQData";
import {
  supportNormalize,
  supportScreenStyles,
} from "@/constants/supportLayout";

const NoticeItem = ({
  title,
  onPress,
}: {
  title: string;
  onPress?: () => void;
}) => (
  <TouchableOpacity
    style={supportScreenStyles.listItem}
    onPress={onPress}
    activeOpacity={0.7}
  >
    <Text style={supportScreenStyles.listItemText} numberOfLines={1}>
      {title}
    </Text>
    <Ionicons
      name="chevron-forward"
      size={supportNormalize(18)}
      color="#8E8E93"
    />
  </TouchableOpacity>
);

export default function FAQScreen() {
  const router = useRouter();

  useEffect(() => {
    const backAction = () => {
      router.push("/questions");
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
          onPress={() => router.push("/questions")}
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
          {FAQ_DATA.map((item) => (
            <NoticeItem
              key={item.id}
              title={item.question}
              onPress={() => {
                router.push({
                  pathname: "/faq_detail",
                  params: {
                    question: item.question,
                    answer: item.answer,
                  },
                });
              }}
            />
          ))}
        </ScrollView>
      </View>
      <BottomMenuBar />
    </SafeAreaView>
  );
}
