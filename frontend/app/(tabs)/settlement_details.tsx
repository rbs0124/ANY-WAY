import React from "react";
import { View, Text, StyleSheet, FlatList, Platform } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

// 정산 데이터 타입 정의
interface SettlementData {
  id: string;
  date: string;
  route: string;
  time: string;
  passengers: string;
  amount: string;
}

// 목업 데이터 (피그마 내용 반영)
const MOCK_DATA: SettlementData[] = [
  {
    id: "1",
    date: "2025.12.25",
    route: "안양역 → 수리관",
    time: "10:35 - 10:47",
    passengers: "3명",
    amount: "5,800원",
  },
  {
    id: "2",
    date: "2025.12.23",
    route: "안양역 → 운동장",
    time: "09:04 - 09:14",
    passengers: "4명",
    amount: "5,500원",
  },
  // 동일 데이터 반복 (테스트용)
  {
    id: "3",
    date: "2025.12.21",
    route: "안양역 → 수리관",
    time: "14:20 - 14:35",
    passengers: "2명",
    amount: "6,200원",
  },
  {
    id: "4",
    date: "2025.12.20",
    route: "수리관 → 안양역",
    time: "18:10 - 18:25",
    passengers: "4명",
    amount: "5,800원",
  },
];

// 개별 정산 카드 컴포넌트
const SettlementCard = ({ item }: { item: SettlementData }) => (
  <View style={styles.cardContainer}>
    {/* 카드 상단: 날짜 및 아이콘 */}
    <View style={styles.cardHeader}>
      <Ionicons
        name="calendar-outline"
        size={14}
        color="black"
        style={{ marginRight: 4 }}
      />
      <Text style={styles.dateText}>{item.date}</Text>
    </View>

    {/* 카드 상세 내용 */}
    <View style={styles.cardBody}>
      <View style={styles.detailRow}>
        <Text style={styles.label}>운행 경로</Text>
        <Text style={styles.value}>{item.route}</Text>
      </View>
      <View style={styles.detailRow}>
        <Text style={styles.label}>운행 시간</Text>
        <Text style={styles.value}>{item.time}</Text>
      </View>
      <View style={styles.detailRow}>
        <Text style={styles.label}>탑승 인원</Text>
        <Text style={styles.value}>{item.passengers}</Text>
      </View>
      <View style={styles.detailRow}>
        <Text style={styles.label}>최종 금액</Text>
        <Text style={[styles.value, styles.amountText]}>{item.amount}</Text>
      </View>
    </View>

    {/* 우측 상단 장식 아이콘 (Figma의 작은 이미지 반영) */}
    <MaterialCommunityIcons
      name="dots-vertical"
      size={18}
      color="rgba(0,0,0,0.2)"
      style={styles.moreIcon}
    />
  </View>
);

export default function SettlementHistoryScreen() {
  return (
    <SafeAreaView style={styles.container}>
      {/* 헤더 영역 (피그마 디자인 반영: 배경은 투명하게 하여 상단 블루 노출) */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>정산 내역</Text>
      </View>

      {/* 리스트 영역 */}
      <View style={styles.contentWrapper}>
        <FlatList
          data={MOCK_DATA}
          renderItem={({ item }) => <SettlementCard item={item} />}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: "10%",
    backgroundColor: "#152980", // 상단 블루 배경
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
  },
  contentWrapper: {
    flex: 1,
    backgroundColor: "#F8F8F8", // 하단 라이트 그레이 배경
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    marginTop: 20,
    overflow: "hidden",
  },
  listContent: {
    paddingHorizontal: 22,
    paddingTop: 30,
    paddingBottom: 40,
  },
  cardContainer: {
    backgroundColor: "white",
    borderRadius: 20,
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.2)",
    padding: 16,
    marginBottom: 20,
    position: "relative",
    // 그림자 효과
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: "#F0F0F0",
    paddingBottom: 8,
  },
  dateText: {
    fontSize: 14,
    fontWeight: "600",
    color: "black",
  },
  cardBody: {
    gap: 8,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  label: {
    width: 70,
    fontSize: 12,
    color: "#979797",
    fontWeight: "700",
    fontStyle: "italic",
  },
  value: {
    fontSize: 13,
    color: "black",
    fontWeight: "500",
  },
  amountText: {
    fontWeight: "700",
    color: "#152980", // 금액 강조
  },
  moreIcon: {
    position: "absolute",
    top: 14,
    right: 12,
  },
});
