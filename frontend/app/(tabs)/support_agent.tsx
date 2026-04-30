import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  ImageSourcePropType,
  Dimensions,
  PixelRatio,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";

// === PNG 파일 임포트 ===
import NoticeIcon from "../../assets/icons/notice.png";
import QuestionIcon from "../../assets/icons/question.png";
import PolicyIcon from "../../assets/icons/policy.png";

// --- [Refactoring] 반응형 유틸리티 함수 ---
const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SCALE_BASE_WIDTH = 375; // 디자인 기준 너비

function normalize(size: number) {
  const rawScale = SCREEN_WIDTH / SCALE_BASE_WIDTH;
  const scale = Math.max(0.9, Math.min(rawScale, 1.15));
  const newSize = size * scale;
  if (Platform.OS === "ios") {
    return Math.round(PixelRatio.roundToNearestPixel(newSize));
  } else {
    return Math.round(PixelRatio.roundToNearestPixel(newSize)) - 1;
  }
}

// 고객센터 전용 리스트 아이템 컴포넌트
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
    style={styles.itemContainer}
    onPress={onPress}
    activeOpacity={0.7}
  >
    <View style={styles.leftSection}>
      <View style={styles.iconWrapper}>
        <Image
          source={iconSource}
          style={styles.iconImage}
          contentFit="contain"
        />
      </View>
      <Text style={styles.itemText}>{title}</Text>
    </View>
    <Ionicons
      name="chevron-forward"
      size={normalize(20)} // 아이콘 크기 반응형
      color="#8E8E93"
    />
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
    // [통일] 상단 여백 normalize(20)
    paddingTop: normalize(20),
    backgroundColor: "#152980",
  },
  header: {
    // [통일] 헤더 높이 normalize(40)
    height: normalize(40),
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    color: "white",
    fontSize: normalize(20),
    fontWeight: "700",
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
  },
  contentWrapper: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: normalize(40),
    borderTopRightRadius: normalize(40),
    marginTop: normalize(20),
    overflow: "hidden",
  },
  scrollContent: {
    paddingHorizontal: normalize(22),
    paddingTop: normalize(42),
    paddingBottom: normalize(100), // 하단 탭바 공간
  },
  itemContainer: {
    width: "100%",
    height: normalize(76),
    backgroundColor: "white",
    borderRadius: normalize(20),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: normalize(15),
    marginBottom: normalize(16),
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
    width: normalize(36),
    height: normalize(36),
    borderRadius: normalize(10),
    justifyContent: "center",
    alignItems: "center",
    marginRight: normalize(15),
  },
  iconImage: {
    width: normalize(30),
    height: normalize(30),
  },
  itemText: {
    fontSize: normalize(16),
    fontWeight: "700",
    color: "black",
  },
});
