import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

// 재사용 가능한 설정 아이템 컴포넌트
const SettingItem = ({
  title,
  onPress,
  textColor = "black",
}: {
  title: string;
  onPress?: () => void;
  textColor?: string;
}) => (
  <TouchableOpacity style={styles.itemContainer} onPress={onPress}>
    <Text style={[styles.itemText, { color: textColor }]}>{title}</Text>
    <Ionicons name="chevron-forward" size={18} color="#8E8E93" />
  </TouchableOpacity>
);

// 섹션 타이틀 컴포넌트
const SectionTitle = ({ title }: { title: string }) => (
  <Text style={styles.sectionTitle}>{title}</Text>
);

export default function SettlementScreen() {
  return (
    <SafeAreaView style={styles.container}>
      {/* 헤더 영역 */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>환경설정</Text>
      </View>

      {/* 메인 콘텐츠 영역 */}
      <View style={styles.contentWrapper}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <SectionTitle title="계정 관리" />
          <SettingItem title="비밀번호 변경" onPress={() => {}} />
          <SettingItem title="계좌 정보 변경" onPress={() => {}} />

          <View style={styles.divider} />

          <SectionTitle title="앱 설정" />
          <SettingItem title="푸쉬 알림 설정" onPress={() => {}} />

          <View style={styles.divider} />

          <SectionTitle title="기타" />
          <SettingItem title="로그아웃" onPress={() => {}} />
          <SettingItem
            title="회원탈퇴"
            textColor="#B71313"
            onPress={() => {}}
          />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 30,
    backgroundColor: "#152980", // 피그마 배경색
  },
  header: {
    height: 60,
    justifyContent: "center",
    alignItems: "center",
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
    paddingBottom: 100, // 하단 탭바 공간 확보
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "black",
    marginBottom: 16,
    marginLeft: 4,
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
  },
  divider: {
    height: 10,
  },
});
