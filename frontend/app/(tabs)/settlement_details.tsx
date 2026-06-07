import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Animated,
  Modal,
  Dimensions,
  Platform,
  PixelRatio,
  ActivityIndicator,
  Alert,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { ModalShield } from "@/components/DismissKeyboard";
import { useFocusEffect } from "expo-router";
import { API_BASE_URL } from "@/constants/api";
import { useAuth } from "@/context/AuthContext";
import { tabScreenHeaderTitleStyle } from "@/constants/tabScreenLayout";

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

interface ApiSettlementItem {
  id: number | string;
  total_amount: number;
  amount_per_person: number;
  has_paid: boolean;
  date: string;
  route: string;
  start_time: string;
  end_time: string;
  passengers_count: number;
  passengers_list: { name: string; id: string }[];
}

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SCALE_BASE_WIDTH = 375;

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

function extractSettlementList(data: unknown): ApiSettlementItem[] {
  if (Array.isArray(data)) {
    return data as ApiSettlementItem[];
  }
  if (data && typeof data === "object") {
    const results = (data as { results?: unknown }).results;
    if (Array.isArray(results)) {
      return results as ApiSettlementItem[];
    }
  }
  return [];
}

function mapApiItem(item: ApiSettlementItem): SettlementData {
  return {
    id: String(item.id),
    date: item.date,
    route: item.route,
    startTime: item.start_time,
    endTime: item.end_time,
    passengersCount: `${item.passengers_count}명`,
    amount: `${item.amount_per_person.toLocaleString("ko-KR")}원`,
    passengersList: item.passengers_list.map((passenger) => ({
      name: passenger.name,
      id: passenger.id,
    })),
  };
}

const ModalDetailRow = ({
  label,
  value,
}: {
  label: string;
  value: string;
}) => (
  <View style={styles.modalDetailRow}>
    <Text style={styles.modalLabel}>{label}</Text>
    <Text style={styles.modalValue}>{value}</Text>
  </View>
);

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
  }, [visible, animationValue]);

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
        <ModalShield fill={false}>
          <Pressable onPress={(event) => event.stopPropagation()}>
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
                <View style={styles.modalHeader}>
                  <Text style={styles.detailTitle}>이용 상세</Text>
                  <Pressable
                    style={styles.closeButton}
                    onPress={closeModalAnimated}
                    hitSlop={12}
                  >
                    <Ionicons
                      name="close"
                      size={normalize(24)}
                      color="rgba(0,0,0,0.4)"
                    />
                  </Pressable>
                </View>

                <ScrollView
                  style={styles.modalScroll}
                  contentContainerStyle={styles.modalScrollContent}
                  showsVerticalScrollIndicator={false}
                  bounces={false}
                >
                  <View style={styles.modalSection}>
                    <Text style={styles.sectionHeader}>운행 정보</Text>
                    <ModalDetailRow label="운행 경로" value={data.route} />
                    <ModalDetailRow
                      label="운행 시간"
                      value={`${data.startTime} - ${data.endTime}`}
                    />
                    <ModalDetailRow
                      label="탑승 인원"
                      value={data.passengersCount}
                    />
                  </View>

                  <View style={styles.modalDivider} />

                  <View style={styles.modalSection}>
                    <Text style={styles.sectionHeader}>최종 금액</Text>
                    <ModalDetailRow label="결제 금액" value={data.amount} />
                  </View>

                  <View style={styles.modalDivider} />

                  <View style={styles.modalSection}>
                    <Text style={styles.sectionHeader}>탑승자 정보</Text>
                    <View style={styles.passengerList}>
                      {data.passengersList.map((passenger, idx) => (
                        <Text
                          key={`${passenger.id}-${idx}`}
                          style={styles.passengerRow}
                        >
                          {passenger.name} {passenger.id}
                        </Text>
                      ))}
                    </View>
                  </View>
                </ScrollView>
              </View>
            </Animated.View>
          </Pressable>
        </ModalShield>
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
        size={normalize(16)}
        color="black"
        style={{ marginRight: normalize(4) }}
      />
      <Text style={styles.dateText}>{item.date}</Text>
      <Ionicons
        name="chevron-forward"
        size={normalize(24)}
        color="#C7C7CC"
        style={styles.arrowIcon}
      />
    </View>
    <View style={styles.cardBody}>
      <View style={styles.detailRow}>
        <Text style={styles.label}>운행 경로</Text>
        <Text style={styles.value} numberOfLines={2}>
          {item.route}
        </Text>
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
  const { ensureAccessToken } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState<SettlementData | null>(null);
  const [settlements, setSettlements] = useState<SettlementData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchSettlements = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    try {
      const access = await ensureAccessToken();
      if (!access) {
        setLoadError("정산 내역을 불러오지 못했습니다.");
        setSettlements([]);
        return;
      }

      const response = await fetch(
        `${API_BASE_URL}/posts/my-settlements/`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${access}`,
            Accept: "application/json",
          },
        },
      );

      if (!response.ok) {
        setLoadError("정산 내역을 불러오지 못했습니다.");
        Alert.alert("알림", "정산 내역을 불러오지 못했습니다.");
        setSettlements([]);
        return;
      }

      const raw = await response.json();
      const items = extractSettlementList(raw);
      const mapped = items.map(mapApiItem);
      setSettlements(mapped);
    } catch {
      setLoadError("정산 내역을 불러오지 못했습니다.");
      Alert.alert("알림", "정산 내역을 불러오지 못했습니다.");
      setSettlements([]);
    } finally {
      setIsLoading(false);
    }
  }, [ensureAccessToken]);

  useEffect(() => {
    void fetchSettlements();
  }, [fetchSettlements]);

  useFocusEffect(
    useCallback(() => {
      void fetchSettlements();
    }, [fetchSettlements]),
  );

  const handleCardPress = (item: SettlementData) => {
    setSelectedItem(item);
    setModalVisible(true);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Text style={tabScreenHeaderTitleStyle.title}>정산 내역</Text>
      </View>

      <View style={styles.contentWrapper}>
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#152980" />
          </View>
        ) : loadError ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.errorText}>{loadError}</Text>
          </View>
        ) : (
          <FlatList
            data={settlements}
            renderItem={({ item }) => (
              <SettlementCard item={item} onPress={handleCardPress} />
            )}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[
              styles.listContent,
              settlements.length === 0 && { flex: 1 },
            ]}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={() => (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>정산 내역이 없습니다</Text>
              </View>
            )}
          />
        )}
      </View>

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
    paddingTop: normalize(20),
    backgroundColor: "#152980",
  },
  header: {
    height: normalize(40),
    justifyContent: "center",
    alignItems: "center",
  },
  contentWrapper: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: normalize(40),
    borderTopRightRadius: normalize(40),
    marginTop: normalize(20),
    overflow: "hidden",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    paddingHorizontal: normalize(22),
    paddingTop: normalize(30),
    paddingBottom: normalize(100),
  },
  cardContainer: {
    backgroundColor: "white",
    borderRadius: normalize(20),
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.2)",
    padding: normalize(16),
    marginBottom: normalize(20),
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
    paddingBottom: normalize(12),
  },
  dateText: {
    flex: 1,
    fontSize: normalize(16),
    fontWeight: "600",
    color: "black",
    paddingLeft: normalize(3),
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
  },
  cardBody: {
    gap: normalize(8),
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    width: "100%",
  },
  label: {
    width: normalize(72),
    flexShrink: 0,
    fontSize: normalize(13),
    color: "#979797",
    fontWeight: "700",
    marginLeft: normalize(8),
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
  },
  value: {
    flex: 1,
    flexShrink: 1,
    fontSize: normalize(13),
    color: "black",
    fontWeight: "500",
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
  },
  arrowIcon: {
    paddingLeft: normalize(2),
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingBottom: "5%",
  },
  emptyText: {
    color: "#7D7D7D",
    fontSize: normalize(24),
    fontWeight: "400",
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
  },
  errorText: {
    color: "#FF1919",
    fontSize: normalize(16),
    fontWeight: "500",
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
    textAlign: "center",
    paddingHorizontal: normalize(24),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: normalize(24),
  },
  popupContainer: {
    width: "100%",
    maxWidth: normalize(340),
    alignSelf: "center",
  },
  whiteBox: {
    width: "100%",
    maxHeight: normalize(420),
    backgroundColor: "white",
    borderRadius: normalize(24),
    borderWidth: 0.5,
    borderColor: "rgba(0,0,0,0.12)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: normalize(20),
    paddingBottom: normalize(12),
    paddingHorizontal: normalize(48),
    position: "relative",
  },
  closeButton: {
    position: "absolute",
    right: normalize(16),
    top: normalize(16),
    padding: normalize(4),
  },
  detailTitle: {
    textAlign: "center",
    fontSize: normalize(16),
    fontWeight: "700",
    color: "black",
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
  },
  modalScroll: {
    width: "100%",
  },
  modalScrollContent: {
    paddingHorizontal: normalize(20),
    paddingBottom: normalize(24),
  },
  modalSection: {
    width: "100%",
    paddingVertical: normalize(8),
  },
  modalDivider: {
    width: "100%",
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(0,0,0,0.1)",
    marginVertical: normalize(4),
  },
  sectionHeader: {
    fontSize: normalize(14),
    fontWeight: "700",
    color: "black",
    marginBottom: normalize(4),
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
  },
  modalDetailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    width: "100%",
    marginTop: normalize(10),
    gap: normalize(8),
  },
  modalLabel: {
    width: normalize(72),
    flexShrink: 0,
    fontSize: normalize(12),
    fontWeight: "500",
    color: "#979797",
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
  },
  modalValue: {
    flex: 1,
    flexShrink: 1,
    flexWrap: "wrap",
    fontSize: normalize(12),
    fontWeight: "500",
    color: "black",
    textAlign: "right",
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
  },
  passengerList: {
    width: "100%",
    marginTop: normalize(10),
    gap: normalize(7),
  },
  passengerRow: {
    fontSize: normalize(12),
    fontWeight: "500",
    color: "black",
    fontFamily: Platform.OS === "ios" ? "Inter" : "sans-serif",
  },
});
