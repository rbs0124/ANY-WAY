import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Platform,
  Pressable,
  Animated,
  Modal,
  TouchableWithoutFeedback,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

interface Passenger {
  name: string;
  id: string;
}

interface SettlementData {
  id: string;
  date: string;
  route: string;
  startTime: string;
  endTime: string;
  passengersCount: string;
  amount: string;
  passengersList: Passenger[];
}

const MOCK_DATA: SettlementData[] = [
  {
    id: "1",
    date: "2025.12.25",
    route: "안양역 → 수리관",
    startTime: "10:35",
    endTime: "10:47",
    passengersCount: "3명",
    amount: "5,800원",
    passengersList: [
      { name: "김철수", id: "2021E7304" },
      { name: "이영희", id: "2022E7156" },
      { name: "박민준", id: "2021E7201" },
    ],
  },
  {
    id: "2",
    date: "2025.12.23",
    route: "안양역 → 운동장",
    startTime: "09:04",
    endTime: "09:15",
    passengersCount: "4명",
    amount: "5,500원",
    passengersList: [
      { name: "최지은", id: "2023E7089" },
      { name: "홍길동", id: "2020E7123" },
      { name: "김민수", id: "2021E7888" },
      { name: "이수진", id: "2022E7555" },
    ],
  },
  {
    id: "3",
    date: "2025.12.21",
    route: "안양역 → 수리관",
    startTime: "14:20",
    endTime: "14:35",
    passengersCount: "2명",
    amount: "6,200원",
    passengersList: [
      { name: "박지성", id: "2019E7007" },
      { name: "손흥민", id: "2018E7001" },
    ],
  },
  {
    id: "4",
    date: "2025.12.20",
    route: "안양역 → 수리관",
    startTime: "18:10",
    endTime: "18:22",
    passengersCount: "4명",
    amount: "5,800원",
    passengersList: [
      { name: "김철수", id: "2021E7304" },
      { name: "이영희", id: "2022E7156" },
      { name: "박민준", id: "2021E7201" },
      { name: "최지은", id: "2023E7089" },
    ],
  },
];

const SettlementDetailModal = ({
  visible,
  data,
  onClose,
}: {
  visible: boolean;
  data: SettlementData | null;
  onClose: () => void;
}) => {
  const animationValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      animationValue.setValue(0);
      Animated.spring(animationValue, {
        toValue: 1,
        friction: 5,
        tension: 40,
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  const closeModalAnimated = () => {
    Animated.timing(animationValue, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onClose();
    });
  };

  if (!data) return null;

  return (
    <Modal transparent visible={visible} onRequestClose={closeModalAnimated}>
      <Pressable style={styles.modalOverlay} onPress={closeModalAnimated}>
        <TouchableWithoutFeedback>
          <Animated.View
            style={[
              styles.popupContainer,
              {
                opacity: animationValue,
                transform: [
                  {
                    scale: animationValue.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.8, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.whiteBox}>
              {/* 뒤로가기(닫기) 버튼 */}
              <Pressable
                style={styles.backButtonArea}
                onPress={closeModalAnimated}
              >
                <Ionicons name="close" size={24} color="rgba(0,0,0,0.4)" />
              </Pressable>

              {/* 타이틀 */}
              <Text style={styles.detailTitle}>이용 상세</Text>

              {/* 1. 운행 정보 섹션 */}
              <View style={styles.infoSection}>
                <Text style={styles.sectionHeader}>운행 정보</Text>

                <Text style={[styles.grayLabel, { top: 29 }]}>운행 경로</Text>
                <Text style={[styles.infoValue, { top: 29 }]}>
                  {data.route}
                </Text>

                <Text style={[styles.grayLabel, { top: 48 }]}>운행 시간</Text>
                <Text style={[styles.infoValue, { top: 48 }]}>
                  {data.startTime} - {data.endTime}
                </Text>

                <Text style={[styles.grayLabel, { top: 67, width: 60 }]}>
                  탑승 인원
                </Text>
                <Text style={[styles.infoValue, { top: 67 }]}>
                  {data.passengersCount}
                </Text>
              </View>

              {/* 2. 최종 금액 섹션 */}
              <View style={styles.amountSection}>
                <Text style={styles.sectionHeader}>최종 금액</Text>
                <Text style={[styles.grayLabel, { top: 29, width: 60 }]}>
                  결제 금액
                </Text>
                <Text style={[styles.amountValue, { top: 29 }]}>
                  {data.amount}
                </Text>
              </View>

              {/* 3. 탑승자 정보 섹션 */}
              <View style={styles.passengerSection}>
                <Text style={styles.sectionHeader}>탑승자 정보</Text>
                <View
                  style={{
                    marginTop: 10,
                    marginLeft: 15,
                    gap: 7,
                    width: "100%",
                  }}
                >
                  {data.passengersList.map((p, idx) => (
                    <Text key={idx} style={styles.passengerRow}>
                      {p.name} {p.id}
                    </Text>
                  ))}
                </View>
              </View>
            </View>
          </Animated.View>
        </TouchableWithoutFeedback>
      </Pressable>
    </Modal>
  );
};

const SettlementCard = ({
  item,
  onPress,
}: {
  item: SettlementData;
  onPress: (item: SettlementData) => void;
}) => (
  <Pressable
    style={({ pressed }) => [
      styles.cardContainer,
      pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
    ]}
    onPress={() => onPress(item)}
  >
    <View style={styles.cardHeader}>
      <Ionicons
        name="calendar-outline"
        size={16}
        color="black"
        style={{ marginRight: 4 }}
      />
      <Text style={styles.dateText}>{item.date}</Text>
      <Ionicons
        name="chevron-forward"
        size={24}
        color="#C7C7CC"
        style={styles.arrowIcon}
      />
    </View>
    <View style={styles.cardBody}>
      <View style={styles.detailRow}>
        <Text style={styles.label}>운행 경로</Text>
        <Text style={styles.value}>{item.route}</Text>
      </View>
      <View style={styles.detailRow}>
        <Text style={styles.label}>출발 시간</Text>
        <Text style={styles.value}>{item.startTime}</Text>
      </View>
      <View style={styles.detailRow}>
        <Text style={styles.label}>탑승 인원</Text>
        <Text style={styles.value}>{item.passengersCount}</Text>
      </View>
      <View style={styles.detailRow}>
        <Text style={styles.label}>최종 금액</Text>
        <Text style={styles.value}>{item.amount}</Text>
      </View>
    </View>
  </Pressable>
);

export default function SettlementHistoryScreen() {
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState<SettlementData | null>(null);

  const handleCardPress = (item: SettlementData) => {
    setSelectedItem(item);
    setModalVisible(true);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>정산 내역</Text>
      </View>

      <View style={styles.contentWrapper}>
        <FlatList
          data={MOCK_DATA}
          renderItem={({ item }) => (
            <SettlementCard item={item} onPress={handleCardPress} />
          )}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            MOCK_DATA.length === 0 && { flex: 1 },
          ]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={() => (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>정산 내역이 없습니다</Text>
            </View>
          )}
        />
      </View>

      {/* 상세 팝업 모달 */}
      <SettlementDetailModal
        visible={modalVisible}
        data={selectedItem}
        onClose={() => setModalVisible(false)}
      />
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
  },
  contentWrapper: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    marginTop: 20,
    overflow: "hidden",
  },
  listContent: {
    paddingHorizontal: 22,
    paddingTop: "7%",
    paddingBottom: "23%",
  },
  cardContainer: {
    backgroundColor: "white",
    borderRadius: 20,
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.2)",
    padding: 16,
    marginBottom: 20,
    position: "relative",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 12,
  },
  dateText: {
    fontSize: 16,
    fontWeight: "600",
    color: "black",
    paddingLeft: 3,
  },
  cardBody: {
    gap: 8,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  label: {
    width: 60,
    fontSize: 13,
    color: "#979797",
    fontWeight: "700",
    marginLeft: "10%",
  },
  value: {
    fontSize: 13,
    color: "black",
    fontWeight: "500",
  },
  arrowIcon: {
    paddingLeft: 2,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingBottom: "5%",
  },
  emptyText: {
    color: "#7D7D7D",
    fontSize: 24,
    fontWeight: "400",
    fontFamily: "Inter",
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  popupContainer: {
    width: "80%",
    height: "50%",
    justifyContent: "center",
    alignItems: "center",
  },
  backButtonArea: {
    position: "absolute",
    top: 19,
    right: 25,
    zIndex: 10,
  },
  detailTitle: {
    textAlign: "center",
    marginTop: 20,
    fontSize: 16,
    fontWeight: "700",
    color: "black",
  },
  whiteBox: {
    position: "absolute",
    width: "100%",
    height: 375,
    backgroundColor: "white",
    borderRadius: 20,
    borderWidth: 0.5,
    borderColor: "rgba(0,0,0,0.3)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 3,
  },
  infoSection: {
    position: "absolute",
    top: 60,
    left: 20,
    width: "100%",
    height: 89,
  },
  amountSection: {
    position: "absolute",
    top: 168,
    left: 20,
    width: "100%",
    height: 45,
  },
  passengerSection: {
    position: "absolute",
    top: 232,
    left: 20,
    width: "100%",
    height: 123,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: "700",
    color: "black",
  },
  grayLabel: {
    position: "absolute",
    left: 15,
    fontSize: 12,
    fontWeight: "500",
    color: "#979797",
  },
  infoValue: {
    position: "absolute",
    right: 50,
    fontSize: 12,
    fontWeight: "500",
    color: "black",
  },
  amountValue: {
    position: "absolute",
    right: 50,
    fontSize: 12,
    fontWeight: "500",
    color: "black",
  },
  passengerRow: {
    fontSize: 12,
    fontWeight: "500",
    color: "black",
  },
});
