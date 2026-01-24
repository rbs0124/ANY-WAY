import React, { useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  BackHandler,
  Platform, // 이전 에러 해결을 위해 추가 확인
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SvgProps } from "react-native-svg";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import BottomMenuBar from "@/components/BottomMenuBar";

// === SVG 파일 임포트 (경로를 실제 위치에 맞게 수정해주세요) ===
// 예: assets 폴더 안에 icons 폴더를 만들고 그 안에 svg 파일들을 넣은 경우
import NoticeIcon from "../assets/icons/notice.svg";
import FAQIcon from "../assets/icons/FAQ.svg";

// 고객센터 전용 리스트 아이템 컴포넌트
// iconName 대신 SvgComponent를 props로 받도록 변경
const SupportItem = ({
  title,
  SvgComponent,
  onPress,
}: {
  title: string;
  SvgComponent: React.FC<SvgProps>; // SVG 컴포넌트 타입 정의
  onPress?: () => void;
}) => (
  <TouchableOpacity style={styles.itemContainer} onPress={onPress}>
    <View style={styles.leftSection}>
      <View style={styles.iconWrapper}>
        {/* 전달받은 SVG 컴포넌트를 렌더링 (크기 조절 가능) */}
        <SvgComponent width={24} height={24} color="#152980" />
      </View>
      <Text style={styles.itemText}>{title}</Text>
    </View>
    <Ionicons name="chevron-forward" size={20} color="#8E8E93" />
  </TouchableOpacity>
);

export default function CustomerSupportScreen() {
  const router = useRouter();

  useEffect(() => {
    const backAction = () => {
      router.push("/support_agent");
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
      {/* 헤더 영역 */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/support_agent")}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={26} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>문의사항</Text>
      </View>

      {/* 컨텐츠 영역 */}
      <View style={styles.contentWrapper}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* 각 아이템에 맞는 SVG 컴포넌트를 전달 */}
          <SupportItem
            title="문의사항 작성"
            SvgComponent={NoticeIcon}
            onPress={() => router.push("/write_question")}
          />
          <SupportItem
            title="자주 묻는 질문 (FAQ)"
            SvgComponent={FAQIcon}
            onPress={() => router.push("/FAQ")}
          />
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
    // Platform 에러 방지를 위해 import 확인 필요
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
    // backgroundColor: '#E8EAF6', // SVG 자체에 배경이 없다면 이 줄을 주석 해제하여 배경색을 넣어줄 수 있습니다.
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  itemText: {
    fontSize: 16,
    fontWeight: "700",
    color: "black",
  },
});
