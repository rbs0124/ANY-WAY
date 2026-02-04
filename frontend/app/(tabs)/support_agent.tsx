import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  ImageSourcePropType, // 이미지 타입 정의를 위해 추가
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image"; // expo-image 사용 (없다면 react-native의 Image로 대체 가능)

// === PNG 파일 임포트 ===
import NoticeIcon from "../../assets/icons/notice.png";
import QuestionIcon from "../../assets/icons/question.png";
import PolicyIcon from "../../assets/icons/policy.png";

// 고객센터 전용 리스트 아이템 컴포넌트
const SupportItem = ({
  title,
  iconSource, // png 파일 소스를 받음
  onPress,
}: {
  title: string;
  iconSource: ImageSourcePropType; // PNG 이미지 타입
  onPress?: () => void;
}) => (
  <TouchableOpacity style={styles.itemContainer} onPress={onPress}>
    <View style={styles.leftSection}>
      <View style={styles.iconWrapper}>
        {/* SVG 대신 Image 컴포넌트 사용 */}
        <Image
          source={iconSource}
          style={styles.iconImage}
          contentFit="contain"
        />
      </View>
      <Text style={styles.itemText}>{title}</Text>
    </View>
    <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
  </TouchableOpacity>
);

export default function CustomerSupportScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      {/* 헤더 영역 */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>고객센터</Text>
      </View>

      {/* 컨텐츠 영역 */}
      <View style={styles.contentWrapper}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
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
  headerTitle: {
    color: "white",
    fontSize: 20,
    fontWeight: "700",
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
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
  itemContainer: {
    width: "100%",
    height: 76,
    backgroundColor: "white",
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 15,
    marginBottom: 16,
    // 그림자 (iOS)
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    // 그림자 (Android)
    elevation: 4,
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  leftSection: {
    flexDirection: "row",
    alignItems: "center",
  },
  iconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  // [추가] PNG 아이콘 스타일
  iconImage: {
    width: 30,
    height: 30,
  },
  itemText: {
    fontSize: 16,
    fontWeight: "700",
    color: "black",
  },
});
