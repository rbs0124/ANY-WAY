import React, { useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  BackHandler,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import BottomMenuBar from "@/components/BottomMenuBar";

// 공지사항 아이템 컴포넌트 (SettlementScreen의 SettingItem 스타일 계승)
const NoticeItem = ({
  title,
  onPress,
}: {
  title: string;
  onPress?: () => void;
}) => (
  <TouchableOpacity style={styles.itemContainer} onPress={onPress}>
    <Text style={styles.itemText} numberOfLines={1}>
      {title}
    </Text>
    <Ionicons name="chevron-forward" size={18} color="#8E8E93" />
  </TouchableOpacity>
);

export default function NoticeScreen() {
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
  }, []);

  // JSX에서 제공된 데이터 리스트
  const noticeList = [
    "결제는 어떻게 하나요?",
    "알람을 받지 못했어요.",
    "카카오페이가 작동하지 않아요.",
    "5명 정산은 안 되나요?",
    "결제완료 확인이 바로 안 돼요.",
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/questions")}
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
          {noticeList.map((title, index) => (
            <NoticeItem
              key={index}
              title={title}
              onPress={() => {
                // 백엔드 연동 시: 상세 페이지로 이동하며 ID 전달
                console.log(`${title} 클릭됨`);
              }}
            />
          ))}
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
    paddingTop: 40,
    paddingBottom: 40,
  },
  itemContainer: {
    width: "100%",
    height: 50,
    backgroundColor: "white",
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 17,
    marginBottom: 16,
    // 그림자 설정 (iOS)
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    // 그림자 설정 (Android)
    elevation: 3,
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  itemText: {
    fontSize: 14,
    fontWeight: "700",
    color: "black",
    flex: 1, // 텍스트가 길어질 경우 대비
    marginRight: 10,
  },
});
