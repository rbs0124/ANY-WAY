import React, { useRef, useState, useEffect, useCallback } from "react";
import { Image } from "expo-image";
import {
  Animated,
  PanResponder,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  FlatList,
  Platform,
  Modal,
  useWindowDimensions,
  TextInput,
  BackHandler,
  DeviceEventEmitter,
  Dimensions,
  PixelRatio,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "../../context/AuthContext";
import { ModalShield } from "@/components/DismissKeyboard";
import { API_BASE_URL } from "@/constants/api";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SCALE_BASE_WIDTH = 375; // 디자인 기준 너비 (iPhone X/11 Pro 등)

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

// --- 상수 및 타입 정의 ---
const card_margin = normalize(20);
const card_width = normalize(145);
const card_total_width = card_width + card_margin;
const trackWidth = normalize(144);
const dotSize = normalize(8);

// --- 공통 컴포넌트 ---

// 1. 메인 화면용 가로 카드
const PartyCard = ({ post, onPress }: { post?: any; onPress: () => void }) => {
  // API 데이터가 있으면 사용, 없으면 기본값
  const displayTime =
    post?.formatted_boarding_time ||
    post?.boarding_time?.slice(11, 16) ||
    "10:35";
  const currentParticipants =
    post?.current_members || post?.participants?.length || 1;
  const maxParticipants = post?.max_members || 3;
  const author = post?.author_username || "사용자";
  const title = post?.title || "공고";

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={styles.cardHeader}>
        <Image
          style={styles.cardIconSmall}
          source={require("../../assets/images/icon_time.png")}
          contentFit="contain"
          cachePolicy="disk"
        />
        <Text style={styles.cardHeaderText}> 시간 : {displayTime}</Text>
      </View>
      <View style={styles.cardHeader}>
        <Image
          style={styles.smallIcon}
          source={require("../../assets/images/icon_person.png")}
          contentFit="contain"
          cachePolicy="disk"
        />
        <Text style={styles.cardSubHeaderText}>
          {" "}
          모집 : {currentParticipants} / {maxParticipants}
        </Text>
      </View>
      <Text style={styles.cardAuthor}>@ {author}</Text>
      <Text style={styles.cardDescription} numberOfLines={2}>
        {title}
      </Text>
      <Text style={styles.cardTimestamp}>
        {post?.created_at
          ? new Date(post.created_at).toLocaleTimeString("ko-KR", {
              hour: "2-digit",
              minute: "2-digit",
            }) + " 전"
          : "방금 전"}
      </Text>
    </Pressable>
  );
};

// 2. 상세 리스트용 세로 카드
const PartyDetailCard = ({
  item,
  onPress,
}: {
  item: any;
  onPress: (item: any) => void;
}) => {
  // API 데이터 매핑
  const time =
    item.time ||
    item.formatted_boarding_time ||
    item.boarding_time?.slice(11, 16) ||
    "--:--";
  const currentParticipants =
    item.currentParticipants ||
    item.current_members ||
    item.participants?.length ||
    1;
  const maxParticipants = item.maxParticipants || item.max_members || 3;
  const author = item.author || item.author_username || "사용자";
  const timestamp =
    item.timestamp ||
    (item.created_at
      ? new Date(item.created_at).toLocaleTimeString("ko-KR", {
          hour: "2-digit",
          minute: "2-digit",
        }) + " 전"
      : "방금 전");
  const isUrgent = item.isUrgent || false;
  const isMyPost = item.isMyPost || item.post?.is_joined || false;

  return (
    <View style={styles.cardWrapper}>
      <Pressable
        style={[
          styles.detailCard,
          isUrgent && styles.urgentCard,
          isMyPost && styles.myPostCard,
        ]}
        onPress={() => onPress(item)}
      >
        <View style={styles.timeContainer}>
          <Text style={styles.timeText}>{time}</Text>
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
              {currentParticipants}/{maxParticipants}
            </Text>
          </View>
          <Text style={styles.authorText}>@{author}</Text>
        </View>
        <View style={styles.timestampContainer}>
          <Text style={styles.detailTimestampText}>{timestamp}</Text>
        </View>
        {isUrgent && !isMyPost && (
          <View style={styles.urgentBadge}>
            <View style={styles.redTriangle} />
          </View>
        )}
      </Pressable>
      {isMyPost && (
        <Image
          source={require("../../assets/images/my_post_badge.png")}
          style={styles.myPostBadge}
          contentFit="contain"
        />
      )}
    </View>
  );
};

// 2.5 메인 화면용 빈 상태(Empty) 카드
const EmptyPartyCard = ({ onPress }: { onPress: () => void }) => {
  return (
    <Pressable style={[styles.card, styles.emptyCard]} onPress={onPress}>
      <Ionicons
        name="chatbubbles-outline"
        size={normalize(30)}
        color="rgba(0,0,0,0.3)"
        style={{ marginBottom: normalize(8) }}
      />
      <Text style={styles.emptyCardText}>모집 중인</Text>
      <Text style={styles.emptyCardText}>파티가 없어요</Text>
      <View style={{ marginTop: normalize(8), alignItems: "center" }}>
        <Text style={styles.emptyCardSubText}>+ 버튼을 눌러 첫 파티를</Text>
        <Text style={styles.emptyCardSubText}>만들어보세요!</Text>
      </View>
    </Pressable>
  );
};

// 3. 메인 화면의 섹션 (가로 스크롤 + 페이지네이션)
const PartySection = ({
  title,
  destination,
  destinationColor,
  onMorePress,
  onCardPress,
  onPressEmpty,
  posts = [],
}: {
  title: string;
  destination: string;
  destinationColor: string;
  onMorePress: (title: string, destination: string, color: string) => void;
  onCardPress: (item: any) => void;
  onPressEmpty: () => void;
  posts?: any[];
}) => {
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
          Math.min(maxScrollValue, percentage * maxScrollValue),
        );
        scrollViewRef.current?.scrollTo({ x: newScrollX, animated: false });
      },
      onPanResponderRelease: () => {
        const nearestIndex = Math.round(
          scrollXValue.current / card_total_width,
        );
        scrollViewRef.current?.scrollTo({
          x: nearestIndex * card_total_width,
          animated: true,
        });
      },
    }),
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
          { useNativeDriver: false },
        )}
        onLayout={(e) => setScrollViewWidth(e.nativeEvent.layout.width)}
        onContentSizeChange={(w) => setContentWidth(w)}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingLeft: normalize(12) }}
      >
        {posts.length > 0 ? (
          posts.map((post) => (
            <PartyCard
              key={post.id}
              post={post}
              onPress={() =>
                onCardPress({
                  id: post.id,
                  time:
                    post.formatted_boarding_time ||
                    post.boarding_time?.slice(11, 16),
                  author: post.author_username,
                  destination: destination,
                  post: post,
                })
              }
            />
          ))
        ) : (
          // 데이터가 없으면 빈 상태 카드 표시
          <EmptyPartyCard onPress={onPressEmpty} />
        )}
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

const DESTINATIONS = ["안양역 → 운동장", "안양역 → 수리관"];
const AM_PM_OPTIONS = ["오전", "오후"] as const;
type AmPmOption = (typeof AM_PM_OPTIONS)[number];

function dateTo12HourParts(date: Date): {
  amPm: AmPmOption;
  hour12: string;
  minute: string;
} {
  const h24 = date.getHours();
  const m = date.getMinutes();
  const amPm: AmPmOption = h24 < 12 ? "오전" : "오후";
  let hour12 = h24 % 12;
  if (hour12 === 0) hour12 = 12;
  return {
    amPm,
    hour12: String(hour12),
    minute: String(m).padStart(2, "0"),
  };
}

function to24HourParts(
  amPm: AmPmOption,
  hour12: string,
  minute: string,
): { hour24: number; minute24: number } {
  let h = parseInt(hour12, 10);
  if (!Number.isFinite(h) || h < 1) h = 12;
  if (h > 12) h = 12;

  let minute24 = parseInt(minute, 10);
  if (!Number.isFinite(minute24) || minute24 < 0) minute24 = 0;
  if (minute24 > 59) minute24 = 59;

  let hour24: number;
  if (amPm === "오전") {
    hour24 = h === 12 ? 0 : h;
  } else {
    hour24 = h === 12 ? 12 : h + 12;
  }

  return { hour24, minute24 };
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// --- 메인 화면 컴포넌트 ---
export default function TabIndexScreen() {
  const router = useRouter();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const { token } = useAuth();
  /** alignItems:'center' 때문에 % 너비가 콘텐츠 기준으로 잡히는 걸 막기 (웹·네이티브 동일 폭) */
  const popupCardWidth = Math.min(
    (windowWidth - normalize(12) * 2) * 0.85,
    normalize(325),
  );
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

  const initialTime = dateTo12HourParts(new Date());
  const [amPm, setAmPm] = useState<AmPmOption>(initialTime.amPm);
  const [isAmPmOpen, setIsAmPmOpen] = useState(false);
  const [hour, setHour] = useState(initialTime.hour12);
  const [minute, setMinute] = useState(initialTime.minute);
  const [recruitCount, setRecruitCount] = useState(4);
  const [description, setDescription] = useState("");

  // API에서 가져온 공고 데이터
  const [posts, setPosts] = useState<any[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState(false);
  const [refreshingPosts, setRefreshingPosts] = useState(false);
  const [welcomeName, setWelcomeName] = useState<string | null>(null);

  const animationValue = useRef(new Animated.Value(0)).current;
  const fabOpacity = useRef(new Animated.Value(1)).current;

  // 공고 목록 조회
  const fetchPosts = useCallback(async () => {
    if (!token) return;

    setIsLoadingPosts(true);
    try {
      const response = await fetch(`${API_BASE_URL}/posts/`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data.results) {
        setPosts(data.results);
      } else if (data.message) {
        // 공고가 없는 경우
        setPosts([]);
      }
    } catch (error) {
      console.error("Failed to fetch posts:", error);
    } finally {
      setIsLoadingPosts(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      setWelcomeName(null);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/users/profile/`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok || cancelled) return;
        const data = (await response.json()) as {
          nickname?: string;
          email?: string;
        };
        const name =
          data.nickname?.trim() ||
          data.email?.split("@")[0]?.trim() ||
          null;
        if (!cancelled) setWelcomeName(name);
      } catch {
        if (!cancelled) setWelcomeName(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const onRefresh = async () => {
    setRefreshingPosts(true);
    await fetchPosts();
    setRefreshingPosts(false);
  };

  // 컴포넌트 마운트 시 공고 목록 조회
  useEffect(() => {
    if (token) {
      fetchPosts();
    }
  }, [fetchPosts]);

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(
      "event.refreshPosts",
      () => {
        if (token) {
          fetchPosts();
        }
      },
    );

    return () => subscription.remove();
  }, [fetchPosts, token]);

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
      setDescription("");
      setIsDestinationOpen(false);
      setIsAmPmOpen(false);
    });
  };

  const handleTimeChange = (text: string, type: "hour" | "minute") => {
    const numericText = text.replace(/[^0-9]/g, "");

    if (type === "hour") {
      if (numericText === "") {
        setHour("");
        return;
      }
      const n = parseInt(numericText, 10);
      if (n > 12) return;
      setHour(numericText);
    } else {
      if (numericText === "") {
        setMinute("");
        return;
      }
      const n = parseInt(numericText, 10);
      if (n > 59) return;
      setMinute(numericText);
    }
  };

  const onBlurTime = (type: "hour" | "minute") => {
    if (type === "hour") {
      if (!hour) {
        setHour("12");
        return;
      }
      let n = parseInt(hour, 10);
      if (!Number.isFinite(n) || n < 1) n = 1;
      if (n > 12) n = 12;
      setHour(String(n));
    } else {
      if (!minute) {
        setMinute("00");
        return;
      }
      let n = parseInt(minute, 10);
      if (!Number.isFinite(n) || n < 0) n = 0;
      if (n > 59) n = 59;
      setMinute(String(n).padStart(2, "0"));
    }
  };

  const openModalWithCurrentTime = () => {
    const parts = dateTo12HourParts(new Date());
    setAmPm(parts.amPm);
    setHour(parts.hour12);
    setMinute(parts.minute);
    setIsAmPmOpen(false);
    setIsDestinationOpen(false);
    setDescription("");
    setModalVisible(true);
  };

  const handleMorePress = (
    title: string,
    destination: string,
    color: string,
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
  const [selectedParty, setSelectedParty] = useState<any>(null);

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

  const confirmJoin = async () => {
    console.log("=== 파티 참여: ", selectedParty);

    try {
      const response = await fetch(`${API_BASE_URL}/posts/${selectedParty.id}/join/`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        Alert.alert("참여 실패", "방이 꽉 찼거나 이미 참여한 공고입니다.");
        return;
      }

      closeJoinModalAnimated();
      router.push({
        pathname: "/chat",
        params: {
          postId: selectedParty.id || selectedParty.post?.id,
          roomId: selectedParty.chatroom_id || selectedParty.post?.chatroom_id,
          title: selectedParty.destination || "채팅방",
          time: selectedParty.time,
          departure_time: selectedParty.time,
          maxParticipants: selectedParty.maxParticipants,
          isMyPost: String(selectedParty.isMyPost),
          hostId: selectedParty.author,
        },
      });
    } catch (error) {
      console.error("참여 실패:", error);
      Alert.alert("참여 실패", "방이 꽉 찼거나 이미 참여한 공고입니다.");
    }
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
      if (modalVisible || joinModalVisible) {
        return false;
      }
      if (viewMode === "list") {
        changeViewMode("home");
        return true;
      }
      return false;
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction,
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
      },
    );
    return () => subscription.remove();
  }, [viewMode]);

  const submitPost = async () => {
    if (!token) {
      Alert.alert("로그인 필요", "공고를 작성하려면 로그인이 필요합니다.");
      return;
    }

    // 목적지에서 출발지와 목적지 분리
    const [departure, dest] = destination.split(" → ");
    const { hour24, minute24 } = to24HourParts(amPm, hour, minute);
    const formattedTime = `${String(hour24).padStart(2, "0")}:${String(minute24).padStart(2, "0")}`;

    // 현재 시간 기준으로 full datetime 생성
    const now = new Date();
    const boardingDateTime = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hour24,
      minute24,
      0,
      0,
    );

    // 지난 시간이면 다음 날로 설정
    if (boardingDateTime <= now) {
      boardingDateTime.setDate(boardingDateTime.getDate() + 1);
    }

    const payload = {
      title: description.trim() ? description : dest,
      departure: departure,
      destination: dest,
      boarding_time: boardingDateTime.toISOString(),
      max_members: recruitCount,
    };

    console.log("=== API 전송 데이터 ===", payload);

    try {
      const response = await fetch(`${API_BASE_URL}/posts/create/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const extractErrorMessage = (errorData: any) => {
          if (!errorData) return "공고 등록에 실패했습니다.";
          if (typeof errorData.message === "string") return errorData.message;
          if (
            Array.isArray(errorData.non_field_errors) &&
            errorData.non_field_errors[0]
          ) {
            return errorData.non_field_errors[0];
          }
          for (const key of Object.keys(errorData)) {
            const value = errorData[key];
            if (Array.isArray(value) && value[0]) return value[0];
            if (typeof value === "string") return value;
          }
          return "공고 등록에 실패했습니다.";
        };

        const errorMessage = extractErrorMessage(data);
        Alert.alert("오류", errorMessage);
        return;
      }

      console.log("=== API 응답 ===", data);

      // 성공 시 목록 새로고침 후 채팅방으로 이동
      closeModalAnimated();
      fetchPosts(); // 목록 새로고침

      router.push({
        pathname: "/chat",
        params: {
          postId: data.data.id,
          roomId: data.data.chatroom_id,
          title: destination,
          time: formattedTime,
          departure_time: formattedTime,
          maxParticipants: recruitCount,
          isMyPost: "true",
          hostId: "ME",
        },
      });
    } catch (error) {
      console.error("API Error:", error);
      Alert.alert("오류", "서버 연결에 실패했습니다. 다시 시도해주세요.");
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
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
            <ScrollView
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshingPosts}
                  onRefresh={onRefresh}
                />
              }
            >
              {welcomeName ? (
                <Text style={styles.welcomeText}>
                  {welcomeName}님, 환영합니다!
                </Text>
              ) : null}
              <PartySection
                title="안양역"
                destination="운동장"
                destinationColor="#1A85AC"
                onMorePress={handleMorePress}
                onCardPress={handleCardPress}
                onPressEmpty={openModalWithCurrentTime}
                posts={posts.filter((p) => p.destination === "운동장")}
              />
              <PartySection
                title="안양역"
                destination="수리관"
                destinationColor="#2F61BD"
                onMorePress={handleMorePress}
                onCardPress={handleCardPress}
                onPressEmpty={openModalWithCurrentTime}
                posts={posts.filter((p) => p.destination === "수리관")}
              />
              <View style={{ height: normalize(100) }} />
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
                    size={normalize(24)}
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
                data={posts.filter(
                  (p) => p.destination === selection.destination,
                )}
                refreshing={refreshingPosts}
                onRefresh={onRefresh}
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
                keyExtractor={(item) => item.id.toString()}
                contentContainerStyle={styles.listPadding}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                  <View style={styles.emptyListContainer}>
                    <Text style={styles.emptyListText}>
                      현재 등록된 공고가 없습니다.
                    </Text>
                    <Text style={styles.emptyListSubText}>
                      + 버튼을 눌러 새로운 공고를 작성해 보세요!
                    </Text>
                  </View>
                }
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
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={closeModalAnimated}
            accessibilityLabel="모달 닫기"
          />
          <View style={styles.modalContentWrap} pointerEvents="box-none">
            <ModalShield dismissKeyboard fill={false}>
              <Animated.View
                style={[
                  styles.popupContainer,
                  { width: popupCardWidth },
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
                  onPress={() => closeModalAnimated()}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="close" size={normalize(24)} color="black" />
                </Pressable>
                <Text style={styles.popupTitle}>새로운 공고 작성</Text>
                <Text style={styles.popupSubText}>
                  목적지까지 함께 갈 동승자를 모집합니다.{"\n"}필요한 정보를
                  입력해 주세요!
                </Text>

                <View style={[styles.inputRow, { zIndex: 20 }]}>
                  <Text style={styles.inputLabel}>목적지</Text>
                  <View style={{ flex: 1, position: "relative" }}>
                    <Pressable
                      style={styles.inputValueBox}
                      onPress={() => {
                        setIsAmPmOpen(false);
                        setIsDestinationOpen(!isDestinationOpen);
                      }}
                    >
                      <Text
                        style={[
                          styles.inputValueText,
                          {
                            color: isDestinationOpen
                              ? "#152980"
                              : "rgba(0,0,0,0.7)",
                          },
                        ]}
                      >
                        {destination}
                      </Text>
                      <Ionicons
                        name={isDestinationOpen ? "chevron-up" : "chevron-down"}
                        size={normalize(16)}
                        color="#8E8E93"
                      />
                    </Pressable>

                    {isDestinationOpen && (
                      <View style={styles.destinationDropdown}>
                        {DESTINATIONS.map((item, index) => (
                          <Pressable
                            key={item}
                            style={[
                              styles.destinationOption,
                              destination === item &&
                                styles.destinationOptionSelected,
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
                            {destination === item && (
                              <Ionicons
                                name="checkmark"
                                size={normalize(14)}
                                color="#152980"
                              />
                            )}
                          </Pressable>
                        ))}
                      </View>
                    )}
                  </View>
                </View>

                <View style={[styles.inputRow, { zIndex: 15 }]}>
                  <Text style={styles.inputLabel}>출발 시간</Text>
                  <View style={styles.timePickerWrap}>
                    <View style={styles.timePickerRow}>
                      <Pressable
                        style={styles.amPmSelector}
                        onPress={() => {
                          setIsDestinationOpen(false);
                          setIsAmPmOpen((prev) => !prev);
                        }}
                      >
                        <Text style={styles.amPmSelectorText}>{amPm}</Text>
                        <Ionicons
                          name={isAmPmOpen ? "chevron-up" : "chevron-down"}
                          size={normalize(14)}
                          color="#8E8E93"
                        />
                      </Pressable>
                      <TextInput
                        style={styles.timeInput}
                        value={hour}
                        onChangeText={(t) => handleTimeChange(t, "hour")}
                        onBlur={() => onBlurTime("hour")}
                        keyboardType="number-pad"
                        maxLength={2}
                        placeholder="12"
                        placeholderTextColor="#999"
                        selectTextOnFocus
                      />
                      <Text style={styles.timeColon}>:</Text>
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

                    {isAmPmOpen && (
                      <View style={styles.amPmDropdown}>
                        {AM_PM_OPTIONS.map((item, index) => (
                          <Pressable
                            key={item}
                            style={[
                              styles.destinationOption,
                              amPm === item && styles.destinationOptionSelected,
                              index === AM_PM_OPTIONS.length - 1 && {
                                borderBottomWidth: 0,
                              },
                            ]}
                            onPress={() => {
                              setAmPm(item);
                              setIsAmPmOpen(false);
                            }}
                          >
                            <Text
                              style={[
                                styles.destinationOptionText,
                                amPm === item && {
                                  color: "#152980",
                                  fontWeight: "700",
                                },
                              ]}
                            >
                              {item}
                            </Text>
                            {amPm === item && (
                              <Ionicons
                                name="checkmark"
                                size={normalize(14)}
                                color="#152980"
                              />
                            )}
                          </Pressable>
                        ))}
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.inputRow}>
                  <Text style={styles.inputLabel}>모집 인원</Text>
                  <View style={styles.participantPicker}>
                    <Pressable
                      onPress={() => handleCountChange(-1)}
                      hitSlop={5}
                    >
                      <Ionicons
                        name="remove"
                        size={normalize(14)}
                        color="#240D74"
                      />
                    </Pressable>
                    <View style={styles.participantCircle}>
                      <Text style={styles.participantText}>{recruitCount}</Text>
                    </View>
                    <Pressable onPress={() => handleCountChange(1)} hitSlop={5}>
                      <Ionicons
                        name="add"
                        size={normalize(14)}
                        color="#240D74"
                      />
                    </Pressable>
                  </View>
                </View>

                <View style={[styles.inputRow, { zIndex: 10 }]}>
                  <Text style={styles.inputLabel}>설명</Text>
                  <View style={[styles.inputValueBox, styles.descriptionInputBox]}>
                    <TextInput
                      style={styles.descriptionInput}
                      placeholder="예) 아무나 두 분 구해요!"
                      placeholderTextColor="#999"
                      value={description}
                      onChangeText={setDescription}
                      maxLength={30}
                      multiline={false}
                    />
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
            </ModalShield>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="none"
        transparent={true}
        visible={joinModalVisible}
        onRequestClose={closeJoinModalAnimated}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={closeJoinModalAnimated}
            accessibilityLabel="모달 닫기"
          />
          <View style={styles.modalContentWrap} pointerEvents="box-none">
            <ModalShield fill={false}>
              <Animated.View
                style={[
                  styles.popupContainer,
                  { width: popupCardWidth },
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
                  <Ionicons name="close" size={normalize(24)} color="black" />
                </Pressable>

                <Text style={styles.popupTitle}>파티 참여하기</Text>
                <Text style={styles.popupSubText}>
                  선택하신 공고의 정보를 확인해주세요.{"\n"}
                  참여하시겠습니까?
                </Text>

                <View
                  style={[
                    styles.inputRow,
                    {
                      marginTop: normalize(10),
                      justifyContent: "space-between",
                    },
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
                    {
                      marginTop: normalize(8),
                      justifyContent: "space-between",
                    },
                  ]}
                >
                  <Text style={styles.inputLabel}>출발 시간</Text>
                  <Text
                    style={[
                      styles.inputValueText,
                      {
                        color: "black",
                        fontSize: normalize(14),
                        fontWeight: "600",
                      },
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
            </ModalShield>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// --- [Refactoring] Styles using normalize() ---
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#152980" },
  header: { paddingBottom: "33%", position: "relative" },
  headerImage: {
    width: "45%",
    height: normalize(80),
    position: "absolute",
    top: "0%",
    marginTop: "2%",
  },
  characterImage: {
    width: "45%",
    borderRadius: normalize(25),
    position: "absolute",
    bottom: normalize(-65),
    right: 0,
    opacity: 0.5,
  },
  contentContainer: {
    flex: 1,
    height: "100%",
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: normalize(40),
    borderTopRightRadius: normalize(40),
    paddingTop: normalize(30),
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
    left: normalize(25),
    fontSize: normalize(20),
    fontWeight: "700",
    color: "rgba(0,0,0,0.85)",
  },
  sectionMoreButton: {
    position: "absolute",
    right: normalize(25),
    top: 0,
    width: normalize(27),
    height: normalize(27),
    borderRadius: normalize(50),
  },
  divider: {
    height: 1,
    backgroundColor: "#AEAEB2",
    marginHorizontal: normalize(25),
    marginTop: normalize(40),
    marginBottom: normalize(15),
  },
  card: {
    width: card_width,
    height: "95%",
    backgroundColor: "#FFE69D",
    borderRadius: normalize(20),
    padding: normalize(10),
    marginLeft: card_margin / 2,
    marginRight: card_margin / 2,
    elevation: 3,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 2 },
  cardIconSmall: {
    width: normalize(12),
    height: normalize(12),
    marginRight: normalize(4),
  },
  cardIconTiny: {
    width: normalize(10),
    height: normalize(10),
    marginRight: normalize(4),
  },
  cardHeaderText: { fontSize: normalize(14), fontWeight: "700" },
  cardSubHeaderText: { fontSize: normalize(14) },
  cardAuthor: {
    fontSize: normalize(13),
    color: "rgba(0,0,0,0.6)",
    marginTop: normalize(5),
  },
  cardDescription: {
    fontSize: normalize(11),
    color: "rgba(0,0,0,0.6)",
    marginTop: normalize(5),
    height: normalize(30),
    lineHeight: normalize(15),
  },
  cardTimestamp: {
    fontSize: normalize(11),
    textAlign: "right",
    color: "rgba(0,0,0,0.75)",
    fontWeight: "600",
    position: "absolute",
    bottom: "7%",
    right: "7%",
  },
  emptyCard: {
    backgroundColor: "transparent",
    borderWidth: 1.5,
    borderColor: "#AEAEB2",
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
    elevation: 0,
  },
  emptyCardText: {
    fontSize: normalize(13),
    color: "rgba(0,0,0,0.6)",
    fontWeight: "700",
  },
  emptyCardSubText: {
    fontSize: normalize(10),
    color: "rgba(0,0,0,0.4)",
    fontWeight: "500",
  },

  // 리스트 뷰 전용 스타일
  listHeader: {
    paddingHorizontal: normalize(22),
    marginBottom: normalize(10),
    position: "relative",
    justifyContent: "center",
    height: normalize(50),
  },
  backButton: { position: "absolute", left: "5%", top: "10%", zIndex: 10 },
  listTitle: {
    fontSize: normalize(20),
    fontWeight: "700",
    paddingLeft: normalize(35),
    paddingRight: normalize(50),
  },
  listDivider: {
    height: 1,
    backgroundColor: "#AEAEB2",
    width: "100%",
    marginTop: normalize(15),
  },
  listPadding: {
    paddingHorizontal: normalize(22),
    paddingBottom: normalize(30),
  },
  emptyListContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: normalize(50),
  },
  emptyListText: {
    fontSize: normalize(16),
    color: "rgba(0,0,0,0.6)",
    marginBottom: normalize(8),
  },
  emptyListSubText: {
    fontSize: normalize(14),
    color: "rgba(0,0,0,0.4)",
  },
  cardWrapper: {
    width: "100%",
    marginTop: normalize(16),
    position: "relative",
    zIndex: 1,
  },
  detailCard: {
    width: "100%",
    height: normalize(57),
    backgroundColor: "white",
    borderRadius: normalize(20),
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: normalize(15),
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
    top: normalize(-15),
    right: normalize(-8),
    width: normalize(40),
    height: normalize(40),
    zIndex: 10,
    elevation: 10,
  },
  urgentCard: { backgroundColor: "#FFE69D" },
  timeContainer: { width: normalize(80) },
  timeText: {
    fontSize: normalize(25),
    fontWeight: "700",
    color: "black",
    fontFamily: Platform.OS === "android" ? "sans-serif" : undefined,
    fontStyle: "italic",
    paddingBottom: "5%",
  },
  infoContainer: { flex: 1, paddingLeft: normalize(10) },
  recruitmentRow: { flexDirection: "row", alignItems: "center" },
  smallIcon: {
    width: normalize(12),
    height: normalize(12),
    marginRight: normalize(4),
  },
  label: { fontSize: normalize(10) },
  countText: { fontSize: normalize(10), fontWeight: "600" },
  authorText: { fontSize: normalize(10), color: "rgba(0,0,0,0.45)" },
  timestampContainer: {
    height: "100%",
    justifyContent: "center",
    paddingTop: "5%",
  },
  detailTimestampText: {
    fontSize: normalize(16),
    color: "#EE7130",
    fontWeight: "500",
  },

  // 배지 스타일
  urgentBadge: { position: "absolute", top: 0, right: 0 },
  redTriangle: {
    width: 0,
    height: 0,
    borderRightWidth: normalize(30),
    borderTopWidth: normalize(30),
    borderRightColor: "transparent",
    borderTopColor: "#DF1010",
  },

  // 페이지네이션 스타일
  pagination: {
    width: trackWidth,
    height: dotSize,
    alignSelf: "center",
    marginTop: normalize(20),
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
    bottom: "19%",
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
    width: normalize(35),
    height: normalize(35),
    borderRadius: normalize(19),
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
    fontSize: normalize(14),
    fontWeight: "500",
    color: "black",
    paddingVertical: normalize(5),
  },
  inputHelperText: {
    fontSize: normalize(10),
    color: "#999",
    marginLeft: normalize(10),
  },
  modalOverlay: {
    flex: 1,
    width: "100%",
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  /** 배경 탭과 카드 터치 분리 — 카드는 가운데 정렬 */
  modalContentWrap: {
    zIndex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: normalize(12),
  },
  popupContainer: {
    alignSelf: "center",
    backgroundColor: "#F8F8F8",
    borderRadius: normalize(12),
    paddingHorizontal: normalize(41),
    paddingVertical: normalize(18),
    alignItems: "center",
    gap: normalize(14),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    position: "relative",
  },
  closeIconButton: {
    position: "absolute",
    top: normalize(15),
    right: normalize(15),
    zIndex: 1,
  },
  popupTitle: {
    color: "#162A81",
    fontSize: normalize(16),
    fontWeight: "600",
    textAlign: "center",
  },
  popupSubText: {
    color: "rgba(0, 0, 0, 0.60)",
    fontSize: normalize(11),
    fontWeight: "500",
    lineHeight: normalize(16),
    textAlign: "center",
  },
  inputRow: {
    width: "100%",
    height: normalize(45),
    backgroundColor: "white",
    borderRadius: normalize(10),
    borderWidth: 0.3,
    borderColor: "rgba(0, 0, 0, 0.7)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: normalize(16),
  },
  inputLabel: {
    width: normalize(60),
    fontSize: normalize(12),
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
    fontSize: normalize(11),
    color: "rgba(0, 0, 0, 0.7)",
  },
  destinationDropdown: {
    position: "absolute",
    top: normalize(35),
    left: 0,
    right: 0,
    width: "100%",
    backgroundColor: "white",
    borderRadius: normalize(8),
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
    paddingVertical: normalize(12),
    paddingHorizontal: normalize(15),
    borderBottomWidth: 0.5,
    borderBottomColor: "#f0f0f0",
  },
  destinationOptionSelected: {
    backgroundColor: "#F0F4FF",
  },
  destinationOptionText: {
    fontSize: normalize(12),
    color: "#333",
  },
  timePickerWrap: {
    flex: 1,
    position: "relative",
  },
  timePickerRow: {
    flexDirection: "row",
    backgroundColor: "#E9E9E9",
    borderRadius: normalize(10),
    height: normalize(32),
    justifyContent: "flex-start",
    alignItems: "center",
    paddingHorizontal: normalize(8),
    gap: normalize(2),
  },
  amPmSelector: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: normalize(6),
    gap: normalize(2),
    minWidth: normalize(52),
  },
  amPmSelectorText: {
    fontSize: normalize(12),
    fontWeight: "600",
    color: "rgba(0, 0, 0, 0.75)",
  },
  timeColon: {
    fontSize: normalize(14),
    fontWeight: "600",
    color: "black",
    marginHorizontal: normalize(1),
  },
  timeInput: {
    fontSize: normalize(14),
    fontWeight: "500",
    color: "black",
    textAlign: "center",
    width: normalize(28),
    padding: 0,
  },
  amPmDropdown: {
    position: "absolute",
    top: normalize(35),
    left: 0,
    minWidth: normalize(100),
    backgroundColor: "white",
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: "#E9E9E9",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    zIndex: 1000,
  },
  descriptionInputBox: {
    flex: 1,
    overflow: "hidden",
    maxHeight: normalize(32),
    justifyContent: "center",
    alignItems: "stretch",
  },
  descriptionInput: {
    flex: 1,
    fontSize: normalize(11),
    color: "black",
    padding: 0,
    textAlign: "left",
    width: "100%",
  },
  welcomeText: {
    fontSize: normalize(16),
    fontWeight: "700",
    color: "#152980",
    marginHorizontal: normalize(24),
    marginBottom: normalize(12),
    marginTop: normalize(4),
  },
  timeValue: {
    fontSize: normalize(14),
    fontWeight: "500",
    color: "black",
  },
  participantPicker: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E9E9E9",
    borderRadius: normalize(40),
    paddingHorizontal: normalize(10),
    height: normalize(24),
    marginLeft: "auto",
    gap: normalize(4),
  },
  participantCircle: {
    width: normalize(18),
    height: normalize(18),
    backgroundColor: "#1F3179",
    borderRadius: normalize(9),
    justifyContent: "center",
    alignItems: "center",
  },
  participantText: {
    color: "white",
    fontSize: normalize(10),
    fontWeight: "600",
  },
  popupActionRow: {
    width: "100%",
    alignItems: "center",
    marginTop: normalize(10),
  },
  submitButton: {
    width: normalize(180),
    height: normalize(45),
    backgroundColor: "#152980",
    borderRadius: normalize(10),
    justifyContent: "center",
    alignItems: "center",
  },
  submitButtonText: {
    color: "white",
    fontSize: normalize(14),
    fontWeight: "600",
  },
  closeBtn: {
    padding: normalize(5),
  },
});
