import { StatusBar } from "expo-status-bar";
import React, { useRef, useState } from "react";
import { Image } from "expo-image";
import {
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  FlatList,
  Platform,
  Modal,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

// --- 상수 및 타입 정의 ---
const card_margin = 20;
const card_width = 145;
const card_total_width = card_width + card_margin;
const trackWidth = 144;
const dotSize = 8;

interface PartyItem {
  id: string;
  time: string;
  currentParticipants: number;
  maxParticipants: number;
  author: string;
  timestamp: string;
  isUrgent?: boolean;
}

const MOCK_DATA: PartyItem[] = [
  {
    id: "1",
    time: "10:35",
    currentParticipants: 1,
    maxParticipants: 4,
    author: "2025학번",
    timestamp: "7분전",
    isUrgent: false,
  },
  {
    id: "2",
    time: "10:35",
    currentParticipants: 1,
    maxParticipants: 3,
    author: "2025학번",
    timestamp: "7분전",
    isUrgent: false,
  },
  {
    id: "3",
    time: "10:35",
    currentParticipants: 1,
    maxParticipants: 3,
    author: "2025학번",
    timestamp: "7분전",
    isUrgent: false,
  },
  {
    id: "4",
    time: "10:35",
    currentParticipants: 1,
    maxParticipants: 3,
    author: "2025학번",
    timestamp: "7분전",
    isUrgent: false,
  },
];

// --- 공통 컴포넌트 ---

// 1. 메인 화면용 가로 카드
const PartyCard = () => (
  <View style={styles.card}>
    <View style={styles.cardHeader}>
      <Image
        style={styles.cardIconSmall}
        source={require("../../assets/images/icon_time.png")}
        contentFit="contain"
        cachePolicy="disk"
      />
      <Text style={styles.cardHeaderText}> 시간 : 10시35분</Text>
    </View>
    <View style={styles.cardHeader}>
      <Image
        style={styles.smallIcon}
        source={require("../../assets/images/icon_person.png")}
        contentFit="contain"
        cachePolicy="disk"
      />
      <Text style={styles.cardSubHeaderText}> 모집 : 1 / 3</Text>
    </View>
    <Text style={styles.cardAuthor}>@ 홍길동</Text>
    <Text style={styles.cardDescription} numberOfLines={2}>
      운동장 빠르게 가실분!! 아무나 두분 구해요@@@
    </Text>
    <Text style={styles.cardTimestamp}>15분 전</Text>
  </View>
);

// 2. 상세 리스트용 세로 카드
const PartyDetailCard = ({ item }: { item: PartyItem }) => (
  <View style={[styles.detailCard, item.isUrgent && styles.urgentCard]}>
    <View style={styles.timeContainer}>
      <Text style={styles.timeText}>{item.time}</Text>
    </View>
    <View style={styles.infoContainer}>
      <View style={styles.recruitmentRow}>
        <Image
          source={require("../../assets/images/icon_person.png")}
          style={styles.smallIcon}
          cachePolicy="disk"
        />
        <Text style={styles.label}>모집 : </Text>
        <Text style={styles.countText}>
          {item.currentParticipants}/{item.maxParticipants}
        </Text>
      </View>
      <Text style={styles.authorText}>@{item.author}</Text>
    </View>
    <View style={styles.timestampContainer}>
      <Text style={styles.detailTimestampText}>{item.timestamp}</Text>
    </View>
    {item.isUrgent && (
      <View style={styles.urgentBadge}>
        <View style={styles.redTriangle} />
      </View>
    )}
  </View>
);

// 3. 메인 화면의 섹션 (가로 스크롤 + 페이지네이션)
const PartySection = ({
  title,
  destination,
  destinationColor,
  onMorePress,
}: any) => {
  const scrollX = useRef(new Animated.Value(0)).current;
  const scrollViewRef = useRef<ScrollView>(null);
  const paginationRef = useRef<View>(null);
  const [scrollViewWidth, setScrollViewWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const paginationX = useRef(0);
  const scrollXValue = useRef(0);

  scrollX.addListener(({ value }) => {
    scrollXValue.current = value;
  });

  const maxScrollValue =
    contentWidth > scrollViewWidth ? contentWidth - scrollViewWidth : 0;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gestureState) => {
        const positionOnTrack = gestureState.moveX - paginationX.current;
        const percentage = positionOnTrack / trackWidth;
        const newScrollX = Math.max(
          0,
          Math.min(maxScrollValue, percentage * maxScrollValue)
        );
        scrollViewRef.current?.scrollTo({ x: newScrollX, animated: false });
      },
      onPanResponderRelease: () => {
        const nearestIndex = Math.round(
          scrollXValue.current / card_total_width
        );
        scrollViewRef.current?.scrollTo({
          x: nearestIndex * card_total_width,
          animated: true,
        });
      },
    })
  ).current;

  const thumbWidth = scrollX.interpolate({
    inputRange: [0, maxScrollValue || 1],
    outputRange: [0, trackWidth],
    extrapolate: "clamp",
  });

  const dotPosition = scrollX.interpolate({
    inputRange: [0, maxScrollValue || 1],
    outputRange: [0, trackWidth - dotSize],
    extrapolate: "clamp",
  });

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          {title} →{" "}
          <Text style={{ color: destinationColor }}>{destination}</Text>
        </Text>
        <Pressable
          onPress={() => onMorePress(title, destination, destinationColor)}
        >
          <Image
            source={require("../../assets/images/icon_more.png")}
            style={{ width: 24, height: 24, borderRadius: 20 }}
            contentFit="contain"
            cachePolicy="disk"
          />
        </Pressable>
      </View>
      <View style={styles.divider} />
      <ScrollView
        ref={scrollViewRef}
        horizontal
        snapToInterval={card_total_width}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false }
        )}
        onLayout={(e) => setScrollViewWidth(e.nativeEvent.layout.width)}
        onContentSizeChange={(w) => setContentWidth(w)}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingLeft: 12 }}
      >
        {[1, 2, 3, 4, 5].map((i) => (
          <PartyCard key={i} />
        ))}
      </ScrollView>
      <View
        ref={paginationRef}
        style={styles.pagination}
        {...panResponder.panHandlers}
        onLayout={() => {
          paginationRef.current?.measure((_x, _y, _w, _h, pageX) => {
            paginationX.current = pageX;
          });
        }}
      >
        <View style={styles.paginationTrack} />
        <Animated.View
          style={[styles.paginationThumb, { width: thumbWidth }]}
        />
        <Animated.View style={[styles.paginationDot, { left: dotPosition }]} />
      </View>
    </View>
  );
};

// --- 메인 화면 컴포넌트 ---
export default function TabIndexScreen() {
  const { height: windowHeight } = useWindowDimensions(); // 2. 화면 높이 가져오기
  const dynamicCharacterHeight = windowHeight * 0.26;
  const [viewMode, setViewMode] = useState<"home" | "list">("home");
  const [selection, setSelection] = useState({
    title: "",
    destination: "",
    color: "",
  });

  const [modalVisible, setModalVisible] = useState(false);

  const handleMorePress = (
    title: string,
    destination: string,
    color: string
  ) => {
    setSelection({ title, destination, color });
    setViewMode("list");
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />

      {/* 1. 상단 공통 헤더 */}
      <View style={styles.header}>
        <Image
          style={styles.headerImage}
          source={require("../../assets/images/index_logo.png")}
          contentFit="contain"
          transition={300}
          cachePolicy="disk"
        />
        <Image
          style={[styles.characterImage, { height: dynamicCharacterHeight }]}
          source={require("../../assets/images/main_screen_character.png")}
          contentFit="contain"
          transition={500}
          cachePolicy="disk"
        />
      </View>

      {/* 2. 콘텐츠 영역 (홈/리스트 전환) */}
      <View style={styles.contentContainer}>
        {viewMode === "home" ? (
          /* 홈 뷰 */
          <ScrollView showsVerticalScrollIndicator={false}>
            <PartySection
              title="안양역"
              destination="운동장"
              destinationColor="#1A85AC"
              onMorePress={handleMorePress}
            />
            <PartySection
              title="안양역"
              destination="수리관"
              destinationColor="#2F61BD"
              onMorePress={handleMorePress}
            />
            <View style={{ height: 100 }} />
          </ScrollView>
        ) : (
          /* 리스트 뷰 */
          <View style={{ flex: 1 }}>
            <View style={styles.listHeader}>
              <Pressable
                onPress={() => setViewMode("home")}
                style={styles.backButton}
              >
                <Ionicons
                  name="chevron-back"
                  size={24}
                  color="rgba(0,0,0,0.5)"
                />
              </Pressable>
              <Text style={styles.listTitle}>
                {selection.title} →{" "}
                <Text style={{ color: selection.color }}>
                  {selection.destination}
                </Text>
              </Text>
              <View style={styles.listDivider} />
            </View>
            <FlatList
              data={MOCK_DATA}
              renderItem={({ item }) => <PartyDetailCard item={item} />}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listPadding}
              showsVerticalScrollIndicator={false}
            />
          </View>
        )}

        {/* 3. FAB (플러스 버튼) - 조건문 밖으로 꺼내서 항상 표시 */}
        <Pressable style={styles.fab} onPress={() => setModalVisible(true)}>
          <Image
            source={require("../../assets/images/plusbut1.png")}
            style={{ width: "100%", height: "100%" }}
            contentFit="contain"
            transition={500}
            cachePolicy="disk"
          />
        </Pressable>
      </View>
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.popupContainer}>
            <Pressable
              style={styles.closeIconButton}
              onPress={() => setModalVisible(false)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} // 터치 영역 확장
            >
              <Ionicons name="close" size={24} color="black" />
            </Pressable>
            {/* 제목 및 설명 */}
            <Text style={styles.popupTitle}>새로운 공고 작성</Text>
            <Text style={styles.popupSubText}>
              안양역에서 목적지까지 함께 갈 동승자를{"\n"}모집해 주세요! 필요한
              정보를 입력해 주세요.
            </Text>

            {/* 목적지 입력란 */}
            <View style={styles.inputRow}>
              <Text style={styles.inputLabel}>목적지</Text>
              <View style={styles.inputValueBox}>
                <Text style={styles.inputValueText}>안양대 → 운동장</Text>
                <Ionicons name="chevron-down" size={16} color="#8E8E93" />
              </View>
            </View>

            {/* 출발 시간 입력란 */}
            <View style={styles.inputRow}>
              <Text style={styles.inputLabel}>출발 시간</Text>
              <View style={styles.timePickerRow}>
                <Text style={styles.timeValue}>9</Text>
                <Text style={styles.timeValue}>00</Text>
                <Text style={styles.timeValue}>오전</Text>
              </View>
            </View>

            {/* 모집 인원 입력란 */}
            <View style={styles.inputRow}>
              <Text style={styles.inputLabel}>모집 인원</Text>
              <View style={styles.participantPicker}>
                <Ionicons name="remove" size={14} color="#240D74" />
                <View style={styles.participantCircle}>
                  <Text style={styles.participantText}>3</Text>
                </View>
                <Ionicons name="add" size={14} color="#240D74" />
              </View>
            </View>

            {/* 하단 버튼들 */}
            <View style={styles.popupActionRow}>
              <Pressable
                style={styles.submitButton}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.submitButtonText}>공고 등록하기</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#152980" },
  header: { paddingBottom: "33%", position: "relative" },
  headerImage: {
    width: 150,
    height: 70,
    position: "absolute",
    left: "3%",
    marginTop: "2%",
  },
  characterImage: {
    width: "45%",
    borderRadius: 25,
    position: "absolute",
    bottom: -65,
    right: 0,
    opacity: 0.5,
  },
  contentContainer: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
  },

  // 섹션 & 카드 스타일
  section: { width: "100%", height: "44%", marginBottom: "6%" },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: "7%",
  },
  sectionTitle: { fontSize: 20, fontWeight: "700", color: "rgba(0,0,0,0.85)" },
  divider: {
    height: 1,
    backgroundColor: "#AEAEB2",
    marginHorizontal: 25,
    marginTop: 10,
    marginBottom: 15,
  },
  card: {
    width: card_width,
    height: "95%",
    backgroundColor: "#FFE69D",
    borderRadius: 20,
    padding: 10,
    marginLeft: card_margin / 2,
    marginRight: card_margin / 2,
    elevation: 3,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 2 },
  cardIconSmall: { width: 12, height: 12, marginRight: 4 },
  cardIconTiny: { width: 10, height: 10, marginRight: 4 },
  cardHeaderText: { fontSize: 14, fontWeight: "700" },
  cardSubHeaderText: { fontSize: 14 },
  cardAuthor: { fontSize: 13, color: "rgba(0,0,0,0.6)", marginTop: 5 },
  cardDescription: {
    fontSize: 11,
    color: "rgba(0,0,0,0.6)",
    marginTop: 3,
    height: "50%",
  },
  cardTimestamp: {
    fontSize: 11,
    textAlign: "right",
    color: "rgba(0,0,0,0.75)",
    fontWeight: "600",
    position: "absolute",
    bottom: "7%",
    right: "7%",
  },

  // 리스트 뷰 전용 스타일
  listHeader: { paddingHorizontal: 22, alignItems: "center", marginBottom: 10 },
  backButton: { position: "absolute", left: 15, top: 0, zIndex: 10 },
  listTitle: { fontSize: 20, fontWeight: "700" },
  listDivider: {
    height: 1,
    backgroundColor: "#AEAEB2",
    width: "100%",
    marginTop: 15,
  },
  listPadding: { paddingHorizontal: 22, paddingBottom: 30 },
  detailCard: {
    width: "100%",
    height: 57,
    backgroundColor: "white",
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    marginBottom: 16,
    elevation: 2,
    position: "relative",
    overflow: "hidden",
  },
  urgentCard: { backgroundColor: "#FFE69D" },
  timeContainer: { width: 80 },
  timeText: { fontSize: 23, fontWeight: "700", fontStyle: "italic" },
  infoContainer: { flex: 1, paddingLeft: 10 },
  recruitmentRow: { flexDirection: "row", alignItems: "center" },
  smallIcon: { width: 12, height: 12, marginRight: 4 },
  label: { fontSize: 10 },
  countText: { fontSize: 10, fontWeight: "600" },
  authorText: { fontSize: 10, color: "rgba(0,0,0,0.45)" },
  timestampContainer: { height: "100%", justifyContent: "center" },
  detailTimestampText: { fontSize: 16, color: "#EE7130", fontWeight: "500" },

  // 배지 스타일
  urgentBadge: { position: "absolute", top: 0, right: 0 },
  redTriangle: {
    width: 0,
    height: 0,
    borderRightWidth: 30,
    borderTopWidth: 30,
    borderRightColor: "transparent",
    borderTopColor: "#DF1010",
  },

  // 페이지네이션 스타일
  pagination: {
    width: trackWidth,
    height: dotSize,
    alignSelf: "center",
    marginTop: 20,
    justifyContent: "center",
  },
  paginationTrack: {
    width: trackWidth,
    height: 2,
    backgroundColor: "rgba(0,0,0,0.1)",
    position: "absolute",
  },
  paginationThumb: {
    height: 2,
    backgroundColor: "#152980",
    position: "absolute",
  },
  paginationDot: {
    width: dotSize,
    height: dotSize,
    backgroundColor: "#152980",
    borderRadius: 4,
    position: "absolute",
  },
  fab: {
    width: "12%",
    height: "12%",
    position: "absolute",
    bottom: "16%",
    right: "6%",
    shadowColor: "rgba(0, 0, 0, 0.25)",
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 4,
    shadowOpacity: 1,
    zIndex: 999,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)", // 배경 어둡게
    justifyContent: "center",
    alignItems: "center",
  },
  popupContainer: {
    width: "85%",
    backgroundColor: "#F8F8F8",
    borderRadius: 12,
    paddingHorizontal: 41,
    paddingVertical: 18,
    alignItems: "center",
    gap: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    position: "relative",
  },
  closeIconButton: {
    position: "absolute",
    top: 15,
    right: 15,
    zIndex: 1,
  },
  popupTitle: {
    color: "#162A81",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  popupSubText: {
    color: "rgba(0, 0, 0, 0.60)",
    fontSize: 11,
    fontWeight: "500",
    lineHeight: 16,
    textAlign: "center",
  },
  inputRow: {
    width: "100%",
    height: 45,
    backgroundColor: "white",
    borderRadius: 10,
    borderWidth: 0.3,
    borderColor: "rgba(0, 0, 0, 0.7)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  inputLabel: {
    width: 60,
    fontSize: 12,
    fontWeight: "600",
    color: "black",
  },
  inputValueBox: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  inputValueText: {
    fontSize: 11,
    color: "rgba(0, 0, 0, 0.7)",
  },
  timePickerRow: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#E9E9E9",
    borderRadius: 10,
    height: 28,
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 20,
    paddingRight: 12,
  },
  timeValue: {
    fontSize: 14,
    fontWeight: "500",
    color: "black",
  },
  participantPicker: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E9E9E9",
    borderRadius: 40,
    paddingHorizontal: 10,
    height: 24,
    marginLeft: "auto",
    gap: 4,
  },
  participantCircle: {
    width: 18,
    height: 18,
    backgroundColor: "#1F3179",
    borderRadius: 9,
    justifyContent: "center",
    alignItems: "center",
  },
  participantText: {
    color: "white",
    fontSize: 10,
    fontWeight: "600",
  },
  popupActionRow: {
    width: "100%",
    alignItems: "center",
    marginTop: 10,
  },
  submitButton: {
    width: 180,
    height: 45,
    backgroundColor: "#152980",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  submitButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
  },
  closeBtn: {
    padding: 5,
  },
});
