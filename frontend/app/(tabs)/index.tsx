import React, { useRef, useState, useEffect } from "react";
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
  TextInput,
  TouchableWithoutFeedback,
  BackHandler,
  DeviceEventEmitter,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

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
  isMyPost?: boolean;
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
    isMyPost: true,
  },
  {
    id: "2",
    time: "10:35",
    currentParticipants: 1,
    maxParticipants: 3,
    author: "2025학번",
    timestamp: "7분전",
    isUrgent: false,
    isMyPost: false,
  },
  {
    id: "3",
    time: "10:35",
    currentParticipants: 1,
    maxParticipants: 3,
    author: "2025학번",
    timestamp: "7분전",
    isUrgent: false,
    isMyPost: false,
  },
  {
    id: "4",
    time: "10:35",
    currentParticipants: 1,
    maxParticipants: 3,
    author: "2025학번",
    timestamp: "7분전",
    isUrgent: false,
    isMyPost: false,
  },
];

// --- 공통 컴포넌트 ---

// 1. 메인 화면용 가로 카드
const PartyCard = ({ onPress }: { onPress: () => void }) => (
  <Pressable style={styles.card} onPress={onPress}>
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
  </Pressable>
);

// 2. 상세 리스트용 세로 카드
const PartyDetailCard = ({
  item,
  onPress,
}: {
  item: PartyItem;
  onPress: (item: PartyItem) => void;
}) => (
  <View style={styles.cardWrapper}>
    <Pressable
      style={[
        styles.detailCard,
        item.isUrgent && styles.urgentCard,
        item.isMyPost && styles.myPostCard,
      ]}
      onPress={() => onPress(item)}
    >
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
      {item.isUrgent && !item.isMyPost && (
        <View style={styles.urgentBadge}>
          <View style={styles.redTriangle} />
        </View>
      )}
    </Pressable>
    {item.isMyPost && (
      <Image
        source={require("../../assets/images/my_post_badge.png")}
        style={styles.myPostBadge}
        contentFit="contain"
      />
    )}
  </View>
);

// 3. 메인 화면의 섹션 (가로 스크롤 + 페이지네이션)
const PartySection = ({
  title,
  destination,
  destinationColor,
  onMorePress,
  onCardPress,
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
        <Pressable
          onPress={() => onMorePress(title, destination, destinationColor)}
        >
          <Text style={styles.sectionTitle}>
            {title} →{" "}
            <Text style={{ color: destinationColor }}>{destination}</Text>
          </Text>
          <Image
            source={require("../../assets/images/icon_more.png")}
            style={styles.sectionMoreButton}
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
        nestedScrollEnabled={true}
        overScrollMode="never"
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
          // 가로 카드는 데이터가 없으므로 임시 데이터 생성하여 전달
          <PartyCard
            key={i}
            onPress={() =>
              onCardPress({
                id: `h-${i}`,
                time: "10:35",
                author: "홍길동",
                destination: destination, // 섹션의 목적지 전달
              })
            }
          />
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

const DESTINATIONS = ["안양대 → 운동장", "안양대 → 수리관"];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// --- 메인 화면 컴포넌트 ---
export default function TabIndexScreen() {
  const router = useRouter();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const dynamicCharacterHeight = windowHeight * 0.26;
  const [viewMode, setViewMode] = useState<"home" | "list">("home");
  const [selection, setSelection] = useState({
    title: "",
    destination: "",
    color: "",
  });

  const [destination, setDestination] = useState(DESTINATIONS[0]);
  const [isDestinationOpen, setIsDestinationOpen] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);

  const getCurrentHour = () =>
    new Date().getHours().toString().padStart(2, "0");
  const getCurrentMinute = () =>
    new Date().getMinutes().toString().padStart(2, "0");

  const [hour, setHour] = useState(getCurrentHour());
  const [minute, setMinute] = useState(getCurrentMinute());
  const [recruitCount, setRecruitCount] = useState(4);

  const animationValue = useRef(new Animated.Value(0)).current;

  const fabOpacity = useRef(new Animated.Value(1)).current;

  const changeViewMode = (mode: "home" | "list") => {
    Animated.timing(fabOpacity, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start(() => {
      setViewMode(mode);
    });
  };

  const slideAnim = useRef(new Animated.Value(0)).current;
  const btnScaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    btnScaleAnim.setValue(0);
    Animated.timing(slideAnim, {
      toValue: viewMode === "home" ? 0 : 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    Animated.timing(slideAnim, {
      toValue: viewMode === "home" ? 0 : 1,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      Animated.spring(btnScaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 80,
        useNativeDriver: true,
      }).start();
    });
  }, [viewMode]);

  const slideTranslateX = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -windowWidth],
  });

  const closeModalAnimated = () => {
    Animated.timing(animationValue, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setModalVisible(false);
    });
  };

  const handleTimeChange = (text: string, type: "hour" | "minute") => {
    const numericText = text.replace(/[^0-9]/g, "");

    if (type === "hour") {
      if (parseInt(numericText) > 23) return;
      setHour(numericText);
    } else {
      if (parseInt(numericText) > 59) return;
      setMinute(numericText);
    }
  };

  const onBlurTime = (type: "hour" | "minute") => {
    if (type === "hour") {
      if (!hour) setHour("12"); // 비어있으면 기본값
      else setHour(hour.padStart(2, "0"));
    } else {
      if (!minute) setMinute("00");
      else setMinute(minute.padStart(2, "0"));
    }
  };

  const openModalWithCurrentTime = () => {
    const now = new Date();
    const h = now.getHours().toString().padStart(2, "0");
    const m = now.getMinutes().toString().padStart(2, "0");

    setHour(h);
    setMinute(m);

    setModalVisible(true);
  };

  const handleMorePress = (
    title: string,
    destination: string,
    color: string
  ) => {
    setSelection({ title, destination, color });
    setViewMode("list");
  };

  const handleCountChange = (amount: number) => {
    setRecruitCount((prev) => {
      const newCount = prev + amount;
      if (newCount < 2) return 2;
      if (newCount > 4) return 4;
      return newCount;
    });
  };

  const [joinModalVisible, setJoinModalVisible] = useState(false);
  const [selectedParty, setSelectedParty] = useState<any>(null); // 선택된 파티 정보

  const handleCardPress = (item: any) => {
    setSelectedParty(item);
    setJoinModalVisible(true);
  };

  const closeJoinModalAnimated = () => {
    Animated.timing(animationValue, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setJoinModalVisible(false);
      setSelectedParty(null);
    });
  };

  const confirmJoin = () => {
    console.log("=== 파티 참여: ", selectedParty);
    closeJoinModalAnimated();
    router.push({
      pathname: "/chat",
      params: {
        roomId: selectedParty.id,
        title: selectedParty.destination || "채팅방",
        time: selectedParty.time,
        departure_time: selectedParty.time,  // (백업용)
        maxParticipants: selectedParty.maxParticipants,
        isMyPost: String(selectedParty.isMyPost), // boolean -> string 변환
        hostId: selectedParty.author
      }
    });
  };

  useEffect(() => {
    if (modalVisible || joinModalVisible) {
      animationValue.setValue(0);
      Animated.spring(animationValue, {
        toValue: 1,
        friction: 5,
        tension: 40,
        useNativeDriver: true,
      }).start();
    }
  }, [modalVisible, joinModalVisible]);

  useEffect(() => {
    const backAction = () => {
      // 1. 작성/참여 모달 처리 (기존 유지)
      if (modalVisible || joinModalVisible) {
        return false;
      }

      // 2. 리스트 모드면 -> 홈으로 이동 (기존 유지)
      if (viewMode === "list") {
        changeViewMode("home");
        return true; // 여기서 true를 반환하면 _layout의 핸들러는 실행되지 않음 (앱 종료 안 함)
      }

      // 3. 홈 모드면 -> false 반환
      // 여기서 false를 반환하면, 이벤트가 상위(_layout.tsx)로 넘어가서 "앱 종료 팝업"이 뜸
      return false;
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction
    );

    return () => backHandler.remove();
  }, [viewMode, modalVisible, joinModalVisible]);

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(
      "event.resetHomeView",
      () => {
        if (viewMode === "list") {
          changeViewMode("home");
        }
      }
    );
    return () => subscription.remove();
  }, [viewMode]);

  const submitPost = () => {
    const formattedTime = `${hour}:${minute}`;
    const payload = {
      destination: destination,
      departure_time: formattedTime,
      max_participants: recruitCount,
    };

    console.log("=== API 전송 데이터 ===", payload);
    closeModalAnimated();
    router.push({
      pathname: "/chat",
      params: {
        roomId: `new_${Date.now()}`,
        title: destination,
        time: formattedTime,
        departure_time: formattedTime,   
        maxParticipants: recruitCount,
        isMyPost: "true",
        hostId: "ME"
      }
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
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
        <Animated.View
          style={{
            flexDirection: "row",
            width: windowWidth * 2,
            height: "100%",
            transform: [{ translateX: slideTranslateX }],
          }}
        >
          {/* --- [홈 뷰] --- */}
          <View style={{ width: windowWidth }}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <PartySection
                title="안양역"
                destination="운동장"
                destinationColor="#1A85AC"
                onMorePress={handleMorePress}
                onCardPress={handleCardPress}
              />
              <PartySection
                title="안양역"
                destination="수리관"
                destinationColor="#2F61BD"
                onMorePress={handleMorePress}
                onCardPress={handleCardPress}
              />
              <View style={{ height: 100 }} />
            </ScrollView>
            <AnimatedPressable
              style={[
                styles.fabHome,
                {
                  transform: [
                    { scale: viewMode === "home" ? btnScaleAnim : 0 },
                  ],
                },
              ]}
              onPress={openModalWithCurrentTime}
            >
              <Image
                source={require("../../assets/images/plusbut1.png")}
                style={{ width: "100%", height: "100%" }}
                contentFit="contain"
                cachePolicy="disk"
              />
            </AnimatedPressable>
          </View>

          {/* --- [리스트 뷰] --- */}
          <View style={{ width: windowWidth, height: "100%" }}>
            <View style={{ flex: 1 }}>
              <View style={styles.listHeader}>
                <Pressable
                  onPress={() => changeViewMode("home")}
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
                <AnimatedPressable
                  style={[
                    styles.fabList,
                    {
                      transform: [
                        { scale: viewMode === "list" ? btnScaleAnim : 0 },
                      ],
                    },
                  ]}
                  onPress={openModalWithCurrentTime}
                >
                  <Image
                    source={require("../../assets/images/plusbut1.png")}
                    style={{ width: "100%", height: "100%" }}
                    contentFit="contain"
                    cachePolicy="disk"
                  />
                </AnimatedPressable>
                <View style={styles.listDivider} />
              </View>
              <FlatList
                data={MOCK_DATA}
                renderItem={({ item }) => (
                  <PartyDetailCard
                    item={item}
                    onPress={(partyItem) => {
                      handleCardPress({
                        ...partyItem,
                        destination: selection.destination,
                      });
                    }}
                  />
                )}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listPadding}
                showsVerticalScrollIndicator={false}
              />
            </View>
          </View>
        </Animated.View>
      </View>

      <Modal
        animationType="none"
        transparent={true}
        visible={modalVisible}
        onRequestClose={closeModalAnimated}
      >
        <Pressable style={styles.modalOverlay} onPress={closeModalAnimated}>
          <TouchableWithoutFeedback>
            <Animated.View
              style={[
                styles.popupContainer,
                {
                  opacity: animationValue, // 투명도 0 -> 1
                  transform: [
                    {
                      scale: animationValue.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.8, 1], // 0.8배 크기에서 1배로 커짐
                      }),
                    },
                  ],
                },
              ]}
            >
              <Pressable
                style={styles.closeIconButton}
                onPress={() => closeModalAnimated()}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={24} color="black" />
              </Pressable>
              <Text style={styles.popupTitle}>새로운 공고 작성</Text>
              <Text style={styles.popupSubText}>
                목적지까지 함께 갈 동승자를 모집합니다.{"\n"}필요한 정보를
                입력해 주세요!
              </Text>

              <View style={[styles.inputRow, { zIndex: 20 }]}>
                <Text style={styles.inputLabel}>목적지</Text>

                {/* 드롭다운 트리거 및 리스트를 감싸는 컨테이너 */}
                <View style={{ flex: 1, position: "relative" }}>
                  <Pressable
                    style={styles.inputValueBox}
                    onPress={() => setIsDestinationOpen(!isDestinationOpen)}
                  >
                    <Text
                      style={[
                        styles.inputValueText,
                        {
                          color: isDestinationOpen
                            ? "#152980"
                            : "rgba(0,0,0,0.7)",
                        }, // 열렸을 때 색상 강조
                      ]}
                    >
                      {destination}
                    </Text>
                    <Ionicons
                      name={isDestinationOpen ? "chevron-up" : "chevron-down"}
                      size={16}
                      color="#8E8E93"
                    />
                  </Pressable>

                  {/* 드롭다운 리스트 (조건부 렌더링) */}
                  {isDestinationOpen && (
                    <View style={styles.destinationDropdown}>
                      {DESTINATIONS.map((item, index) => (
                        <Pressable
                          key={item}
                          style={[
                            styles.destinationOption,
                            destination === item &&
                              styles.destinationOptionSelected,
                            // 마지막 항목은 밑줄 제거
                            index === DESTINATIONS.length - 1 && {
                              borderBottomWidth: 0,
                            },
                          ]}
                          onPress={() => {
                            setDestination(item);
                            setIsDestinationOpen(false);
                          }}
                        >
                          <Text
                            style={[
                              styles.destinationOptionText,
                              destination === item && {
                                color: "#152980",
                                fontWeight: "700",
                              },
                            ]}
                          >
                            {item}
                          </Text>

                          {/* 선택된 항목 체크 아이콘 표시 */}
                          {destination === item && (
                            <Ionicons
                              name="checkmark"
                              size={14}
                              color="#152980"
                            />
                          )}
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>
              </View>

              <View style={[styles.inputRow, { zIndex: 10 }]}>
                {/* zIndex는 드롭다운이 다른 요소를 가리지 않게 하기 위함 */}
                <Text style={styles.inputLabel}>출발 시간</Text>

                <View style={styles.timePickerRow}>
                  {/* 시 (HH) */}
                  <TextInput
                    style={styles.timeInput}
                    value={hour}
                    onChangeText={(t) => handleTimeChange(t, "hour")}
                    onBlur={() => onBlurTime("hour")}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="00"
                    placeholderTextColor="#999"
                    selectTextOnFocus
                  />

                  {/* 분 (MM) */}
                  <TextInput
                    style={styles.timeInput}
                    value={minute}
                    onChangeText={(t) => handleTimeChange(t, "minute")}
                    onBlur={() => onBlurTime("minute")}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="00"
                    placeholderTextColor="#999"
                    selectTextOnFocus
                  />
                </View>
              </View>

              <View style={styles.inputRow}>
                <Text style={styles.inputLabel}>모집 인원</Text>
                <View style={styles.participantPicker}>
                  <Pressable onPress={() => handleCountChange(-1)} hitSlop={5}>
                    <Ionicons name="remove" size={14} color="#240D74" />
                  </Pressable>

                  <View style={styles.participantCircle}>
                    <Text style={styles.participantText}>{recruitCount}</Text>
                  </View>

                  <Pressable onPress={() => handleCountChange(1)} hitSlop={5}>
                    <Ionicons name="add" size={14} color="#240D74" />
                  </Pressable>
                </View>
              </View>

              <View style={styles.popupActionRow}>
                <Pressable
                  style={styles.submitButton}
                  onPress={() => submitPost()}
                >
                  <Text style={styles.submitButtonText}>공고 등록하기</Text>
                </Pressable>
              </View>
            </Animated.View>
          </TouchableWithoutFeedback>
        </Pressable>
      </Modal>

      <Modal
        animationType="none"
        transparent={true}
        visible={joinModalVisible}
        onRequestClose={closeJoinModalAnimated}
      >
        <Pressable style={styles.modalOverlay} onPress={closeJoinModalAnimated}>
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
              <Pressable
                style={styles.closeIconButton}
                onPress={() => closeJoinModalAnimated()}
                hitSlop={10}
              >
                <Ionicons name="close" size={24} color="black" />
              </Pressable>

              <Text style={styles.popupTitle}>파티 참여하기</Text>
              <Text style={styles.popupSubText}>
                선택하신 공고의 정보를 확인해주세요.{"\n"}
                참여하시겠습니까?
              </Text>

              {/* 요약 정보 표시 박스 */}
              <View
                style={[
                  styles.inputRow,
                  { marginTop: 10, justifyContent: "space-between" },
                ]}
              >
                <Text style={styles.inputLabel}>목적지</Text>
                <Text
                  style={[
                    styles.inputValueText,
                    { color: "#152980", fontWeight: "700" },
                  ]}
                >
                  {selectedParty?.destination || "운동장"}
                </Text>
              </View>

              <View
                style={[
                  styles.inputRow,
                  { marginTop: 8, justifyContent: "space-between" },
                ]}
              >
                <Text style={styles.inputLabel}>출발 시간</Text>
                <Text
                  style={[
                    styles.inputValueText,
                    { color: "black", fontSize: 14, fontWeight: "600" },
                  ]}
                >
                  {selectedParty?.time}
                </Text>
              </View>

              <View style={styles.popupActionRow}>
                <Pressable style={styles.submitButton} onPress={confirmJoin}>
                  <Text style={styles.submitButtonText}>참여하기</Text>
                </Pressable>
              </View>
            </Animated.View>
          </TouchableWithoutFeedback>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#152980" },
  header: { paddingBottom: "33%", position: "relative" },
  headerImage: {
    width: "45%",
    height: 80,
    position: "absolute",
    top: "0%",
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
    height: "100%",
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
  },

  // 섹션 & 카드 스타일
  section: { width: "100%", height: "44%", marginBottom: "6%" },
  sectionHeader: {
    width: "100%",
  },
  sectionTitle: {
    width: "100%",
    position: "absolute",
    top: 0,
    left: 25,
    fontSize: 20,
    fontWeight: "700",
    color: "rgba(0,0,0,0.85)",
  },
  sectionMoreButton: {
    position: "absolute",
    right: 25,
    top: 0,
    width: 27,
    height: 27,
    borderRadius: 50,
  },
  divider: {
    height: 1,
    backgroundColor: "#AEAEB2",
    marginHorizontal: 25,
    marginTop: 40,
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
  listHeader: {
    paddingHorizontal: 22,
    marginBottom: 10,
    position: "relative",
    justifyContent: "center",
    height: 50,
  },
  backButton: { position: "absolute", left: "5%", top: "10%", zIndex: 10 },
  listTitle: {
    fontSize: 20,
    fontWeight: "700",
    paddingLeft: 35,
    paddingRight: 50,
  },
  listDivider: {
    height: 1,
    backgroundColor: "#AEAEB2",
    width: "100%",
    marginTop: 15,
  },
  listPadding: { paddingHorizontal: 22, paddingBottom: 30 },
  cardWrapper: {
    width: "100%",
    marginTop: 16,
    position: "relative",
    zIndex: 1,
  },
  detailCard: {
    width: "100%",
    height: 57,
    backgroundColor: "white",
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 3,
    overflow: "hidden",
  },
  myPostCard: {
    backgroundColor: "#FFE69D",
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.30)",
  },
  myPostBadge: {
    position: "absolute",
    top: -15,
    right: -8,
    width: 40,
    height: 40,
    zIndex: 10,
    elevation: 10,
  },
  urgentCard: { backgroundColor: "#FFE69D" },
  timeContainer: { width: 80 },
  timeText: {
    fontSize: 25,
    fontWeight: "700",
    color: "black",
    fontFamily: Platform.OS === "android" ? "sans-serif" : undefined,
    fontStyle: "italic",
    paddingBottom: "5%",
  },
  infoContainer: { flex: 1, paddingLeft: 10 },
  recruitmentRow: { flexDirection: "row", alignItems: "center" },
  smallIcon: { width: 12, height: 12, marginRight: 4 },
  label: { fontSize: 10 },
  countText: { fontSize: 10, fontWeight: "600" },
  authorText: { fontSize: 10, color: "rgba(0,0,0,0.45)" },
  timestampContainer: {
    height: "100%",
    justifyContent: "center",
    paddingTop: "5%",
  },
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
  fabShadow: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    backgroundColor: "#E0E0E0",
    borderRadius: 100,
    justifyContent: "center",
    alignItems: "center",
  },
  fabHome: {
    position: "absolute",
    bottom: "16%",
    right: "6%",
    width: "14%",
    aspectRatio: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    backgroundColor: "#E0E0E0",
    borderRadius: 100,
    zIndex: 999,
  },
  fabList: {
    position: "absolute",
    right: "8%",
    top: 0,
    width: 35,
    height: 35,
    borderRadius: 19,
    backgroundColor: "#E0E0E0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
    justifyContent: "center",
    alignItems: "center",
  },
  textInputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  timeTextInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
    color: "black",
    paddingVertical: 5,
  },
  inputHelperText: {
    fontSize: 10,
    color: "#999",
    marginLeft: 10,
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
  destinationDropdown: {
    position: "absolute",
    top: 35,
    left: -10,
    right: 0,
    width: "110%",
    backgroundColor: "white",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E9E9E9",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    zIndex: 1000,
  },
  destinationOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 0.5,
    borderBottomColor: "#f0f0f0",
  },
  destinationOptionSelected: {
    backgroundColor: "#F0F4FF",
  },
  destinationOptionText: {
    fontSize: 12,
    color: "#333",
  },
  timePickerRow: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#E9E9E9",
    borderRadius: 10,
    height: 32,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  timeInput: {
    fontSize: 14,
    fontWeight: "500",
    color: "black",
    textAlign: "left",
    width: "25%",
    padding: 0,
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
