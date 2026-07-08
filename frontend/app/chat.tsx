import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Animated,
  AppState,
  BackHandler,
  DeviceEventEmitter,
  FlatList,
  Image,
  Keyboard,
  LayoutAnimation,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
  ActivityIndicator,
  useWindowDimensions,
  Pressable,
  Dimensions,
} from "react-native";

// 3rd Party & Icons
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { ModalShield } from "@/components/DismissKeyboard";

// Local Components
import CardIcon from "@/components/Credit_card";

import io from "socket.io-client";
import { API_BASE_URL, SOCKET_URL } from "@/constants/api";
import { apiClient, getApiAccessToken } from "@/lib/api";
import { parseBankAccount } from "@/lib/bank-account";
import { parseAccountNoticeContent } from "@/lib/account-notice";
import { copyToClipboard } from "@/lib/copy-to-clipboard";

// ====================================================
// 0. 전역 설정 (Global Config)
// ====================================================
// 안드로이드에서 LayoutAnimation 활성화
if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/** SimpleJWT access 토큰 페이로드 디코드 (user_id 추출용) */
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(
    base64.length + ((4 - (base64.length % 4)) % 4),
    "=",
  );
  try {
    const decoded =
      typeof globalThis.atob === "function" ? globalThis.atob(padded) : null;
    if (!decoded) return null;
    return JSON.parse(decoded) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function getAccessTokenUserId(accessToken: string | null): number | null {
  if (!accessToken) return null;
  const payload = decodeJwtPayload(accessToken);
  if (!payload) return null;
  const raw = payload.user_id;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const n = parseInt(raw, 10);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function isActiveParticipantListIncludesUser(
  participants: any[] | undefined,
  userId: number | null,
): boolean {
  if (userId == null) return true;
  return (participants ?? []).some(
    (p) => p.left_at == null && Number(p.user_id) === Number(userId),
  );
}

// ====================================================
// 1. 타입 정의 (Types)
// ====================================================
interface User {
  id: number; // ChatParticipant의 ID
  userId?: number; // 실제 User 테이블의 ID (정산 확인 요청 때 필요)
  /** settlement API의 SettlementShare PK — 입금 확인(share_id)에 사용 */
  settlementShareId?: number | null;
  name: string; // nickname
  studentId: string; // 학번
  role: "OWNER" | "MEMBER";
  settlementStatus: string; // transfer_status (WAITING, CONFIRMED 등)
  isPaid: boolean; // 프론트 UI용 (settlementStatus === 'CONFIRMED'일 때 true)
  time: string; // 입장 시간 (HH:mm)
  status: "참여중" | "대기중";
  paydoneImage?: string | null; // 이미지 URL
  isHost: boolean; // role === 'OWNER'
  bank?: string;
  accountNumber?: string;
  accountHolder?: string;
}

interface Message {
  id: string;
  type: "system_notice" | "system_entry" | "user_left" | "user_right";
  content: string;
  senderName: string; // 보낸 사람 이름
  userId: number | string; // 프론트 로직 호환용
  time: string; // HH:mm
}

/** GET/POST 메시지 응답을 FlatList용 Message로 변환 */
function messageFromApiPayload(m: any, meName: string | undefined): Message {
  const sent = m?.sent_at != null ? String(m.sent_at) : "";
  return {
    id: String(m.id),
    type: m.is_system_message
      ? "system_notice"
      : m.sender_name === meName
        ? "user_right"
        : "user_left",
    content: m.content ?? "",
    senderName: m.sender_name ?? "",
    userId: m.sender_name ?? "",
    time: sent.length >= 16 ? sent.substring(11, 16) : "방금",
  };
}

/** API joined_at → 사이드 메뉴 입장 시각 (HH:mm) */
function formatJoinedTime(joinedAt: unknown): string {
  if (joinedAt == null || joinedAt === "") return "--:--";
  const raw = String(joinedAt);
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    const hours = parsed.getHours().toString().padStart(2, "0");
    const minutes = parsed.getMinutes().toString().padStart(2, "0");
    return `${hours}:${minutes}`;
  }
  const match = raw.match(/T(\d{2}):(\d{2})/);
  return match ? `${match[1]}:${match[2]}` : "--:--";
}

/** GET /chat/rooms/:id/ 응답의 participants·settlement를 User[] 로 매핑 (left_at 있으면 퇴장한 인원 제외) */
function mapRoomDataToUsers(roomData: any): User[] {
  const raw = roomData.participants ?? [];
  return raw
    .filter((p: any) => p.left_at == null)
    .map((p: any) => {
      const share = roomData.settlement?.shares?.find(
        (s: any) =>
          s.participant_id === p.id || s.participant_nickname === p.nickname,
      );
      const { bank, accountNumber } = parseBankAccount(p.bank_account);
      return {
        id: p.id,
        userId: p.user_id,
        settlementShareId: share?.id ?? null,
        name: p.nickname,
        studentId: p.nickname,
        role: p.role,
        settlementStatus: share ? share.transfer_status : "WAITING",
        isPaid: share ? share.is_confirmed : false,
        isHost: p.role === "OWNER",
        status: p.can_leave ? "참여중" : "대기중",
        time: formatJoinedTime(p.joined_at),
        bank: bank || "정보없음",
        accountNumber,
        accountHolder: p.account_holder || p.nickname || "",
        paydoneImage: share?.transfer_proof_image ?? null,
      };
    });
}

// ====================================================
// 2. Helper Component (애니메이션 모달)
// ====================================================
const AnimatedModal = ({
  visible,
  onClose,
  children,
  closeOnBackdrop = true,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  closeOnBackdrop?: boolean; //선택적 drop
}) => {
  const { width, height } = useWindowDimensions();
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    } else {
      fadeAnim.setValue(0);
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      onRequestClose={onClose}
      animationType="none"
    >
      <Pressable
        style={[styles.modalOverlay, { width, height }]} // 실시간 크기 주입
        onPress={closeOnBackdrop ? onClose : undefined}
      >
        {/* 내용 클릭 시 닫기 방지용 Pressable */}
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{ width: "100%", alignItems: "center" }}
        >
          <Animated.View
            style={[
              {
                alignItems: "center",
                justifyContent: "center",
                opacity: fadeAnim,
                width: "100%",
                transform: [
                  {
                    scale: fadeAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.95, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <View
              style={{
                width: Math.min(width * 0.85, 400),
                maxWidth: "100%",
              }}
            >
              {children}
            </View>
          </Animated.View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const calculateTimeDiff = (targetTime: string, now: Date) => {
  if (!targetTime) return "00:00";
  const [targetHour, targetMinute] = targetTime.split(":").map(Number);
  const targetDate = new Date();
  targetDate.setHours(targetHour, targetMinute, 0, 0);
  let diffMs = targetDate.getTime() - now.getTime();
  if (diffMs < 0) return "00:00";
  const diffMin = Math.floor((diffMs / 1000 / 60) % 60);
  const diffSec = Math.floor((diffMs / 1000) % 60);
  const diffHour = Math.floor(diffMs / 1000 / 60 / 60);
  if (diffHour > 0) {
    return `${String(diffHour).padStart(2, "0")}:${String(diffMin).padStart(2, "0")}:${String(diffSec).padStart(2, "0")}`;
  }
  return `${String(diffMin).padStart(2, "0")}:${String(diffSec).padStart(2, "0")}`;
};

const isDepartureTimePassed = (targetTime: string, now: Date) => {
  if (!targetTime) return false;
  const [targetHour, targetMinute] = targetTime.split(":").map(Number);
  const targetDate = new Date();
  targetDate.setHours(targetHour, targetMinute, 0, 0);
  return now.getTime() >= targetDate.getTime();
};

const formatDepartureTimeFromApi = (value: unknown): string | null => {
  if (value == null || value === "") return null;
  const parsed = new Date(String(value));
  if (Number.isNaN(parsed.getTime())) return null;
  const hh = String(parsed.getHours()).padStart(2, "0");
  const mm = String(parsed.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
};

/** 금액 입력값 파싱 (6,000 / 6000 등 쉼표 허용) */
function parseAmountInput(raw: string): number | null {
  const normalized = raw.trim().replace(/,/g, "");
  if (!normalized || !/^\d+$/.test(normalized)) {
    return null;
  }
  const amount = Number(normalized);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function isSettlementStartedInPayload(roomData: {
  room_status?: string;
  settlement?: { total_amount?: number } | null;
}) {
  const status = roomData.room_status;
  if (status === "SETTLEMENT_IN_PROGRESS" || status === "SETTLED") {
    return true;
  }
  return roomData.settlement?.total_amount != null;
}

const applyRoomMetaFromPayload = (
  roomData: {
    departed_at?: string | null;
    room_status?: string;
    departure_time?: string;
    settlement?: { total_amount?: number } | null;
  },
  handlers: {
    setDepartedAt: (value: string | null) => void;
    setIsArrivalConfirmed: (value: boolean) => void;
    setShowDepartReminder: (value: boolean) => void;
    setIsPriceSet: (value: boolean) => void;
    setPrice: (value: string) => void;
    setDepartureTime: (value: string) => void;
  },
) => {
  const formattedTime = formatDepartureTimeFromApi(roomData.departure_time);
  if (formattedTime) {
    handlers.setDepartureTime(formattedTime);
  }

  if (roomData.departed_at) {
    handlers.setDepartedAt(String(roomData.departed_at));
    handlers.setIsArrivalConfirmed(true);
    handlers.setShowDepartReminder(false);
  }

  if (isSettlementStartedInPayload(roomData)) {
    handlers.setIsArrivalConfirmed(true);
    handlers.setIsPriceSet(true);
    if (roomData.settlement?.total_amount != null) {
      handlers.setPrice(String(roomData.settlement.total_amount));
    }
  }
};

const CHAT_LAYOUT = {
  headerExtraTop: 10,
  headerPaddingBottom: 12,
  footerPaddingTop: 8,
  footerMinSafeBottom: 16,
  footerExtraBottom: 12,
  inputBarMinHeight: 52,
  inputBarHeightRatio: 0.055,
  inputContainerPaddingVertical: 10,
  inputHorizontalPadding: 18,
} as const;

function getChatHeaderPaddingTop(insetTop: number) {
  return Math.max(insetTop, 20) + CHAT_LAYOUT.headerExtraTop;
}

function getChatFooterPaddingBottom(
  insetBottom: number,
  keyboardHeight: number,
) {
  return (
    keyboardHeight +
    Math.max(insetBottom, CHAT_LAYOUT.footerMinSafeBottom) +
    CHAT_LAYOUT.footerExtraBottom
  );
}

// ====================================================
// 3. Main Component (ChatScreen)
// ====================================================
export default function ChatScreen() {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams(); // 홈 화면에서 넘겨준 데이터 받기
  const { width, height } = useWindowDimensions();

  const roomId = useMemo(() => {
    const raw = params.roomId || params.id;
    return Array.isArray(raw) ? raw[0] : raw;
  }, [params.roomId, params.id]);
  const postId = params.postId;

  const myUserId = useMemo(() => getAccessTokenUserId(token), [token]);

  const incomingTime = (params.time ||
    params.departure_time ||
    "12:00") as string;
  const incomingIsMyPost = String(params.isMyPost) === "true";

  // --- State 관리 ---
  const [isLoading, setIsLoading] = useState(true);
  const [socket, setSocket] = useState<any>(null); // 소켓 객체 저장

  // 데이터 관련
  const [users, setUsers] = useState<User[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [departureTime, setDepartureTime] = useState(
    (params.time || "12:00") as string,
  );
  const [remainingTime, setRemainingTime] = useState("");
  const [departedAt, setDepartedAt] = useState<string | null>(null);
  const [showDepartReminder, setShowDepartReminder] = useState(false);
  const [isDeparting, setIsDeparting] = useState(false);
  const [amIPayer, setAmIPayer] = useState(incomingIsMyPost); // 나중에 데이터 로딩 후 확정

  // 유저 편의 변수 (JWT user_id ↔ 참가자 user_id 매칭)
  const myUser = users.find((u) => u.userId === myUserId);
  const hostUser = users.find((u) => u.isHost);

  // 상태 플래그
  const [isArrivalConfirmed, setIsArrivalConfirmed] = useState(false);
  const [isPriceSet, setIsPriceSet] = useState(false);
  const [isDepositRequestReceived, setIsDepositRequestReceived] =
    useState(false);

  const canShowDepartAction =
    amIPayer && !isArrivalConfirmed && users.length > 1;
  const isSoloStuckState = isArrivalConfirmed && users.length <= 1;
  const isChatLocked = isArrivalConfirmed && !isSoloStuckState;

  // 모달 가시성
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isPaymentInputVisible, setPaymentInputVisible] = useState(false);
  const [isCheckListVisible, setCheckListVisible] = useState(false);
  const [isUploadModalVisible, setUploadModalVisible] = useState(false);
  const [isWaitingConfirmModalVisible, setWaitingConfirmModalVisible] =
    useState(false);
  const [isCompleteModalVisible, setCompleteModalVisible] = useState(false);
  const [isForceExitVisible, setForceExitVisible] = useState(false);
  const [unpaidUsers, setUnpaidUsers] = useState<User[]>([]);

  // 입력 값
  const [price, setPrice] = useState("");
  const [inputText, setInputText] = useState("");
  // 입력창 자동 높이(웹): 1줄 기준에서 내용에 맞춰 늘어남
  const [measuredInputHeight, setMeasuredInputHeight] = useState(0);
  const chatInputRef = useRef<TextInput>(null);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<any>(null);

  // 에러 메시지
  const [priceError, setPriceError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [checklistError, setChecklistError] = useState("");
  /** 체크리스트에서 입금 확인을 눌렀으나 아직 서버에 반영되지 않은 참가자 id */
  const [pendingDepositConfirmIds, setPendingDepositConfirmIds] = useState<
    Set<number>
  >(() => new Set());

  // UI 애니메이션 Refs
  const flatListRef = useRef<FlatList>(null);
  /** params에 없을 때 GET room 응답의 ride_post_id (공고 이탈 API용) */
  const ridePostIdRef = useRef<string | number | null>(null);
  const slideAnim = useRef(new Animated.Value(width)).current;
  const rippleScale = useRef(new Animated.Value(1)).current;
  const rippleOpacity = useRef(new Animated.Value(0.8)).current;
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const usersRef = useRef<User[]>([]);
  const chatSocketRef = useRef<ReturnType<typeof io> | null>(null);
  const chatLoadSeqRef = useRef(0);
  const myUserIdRef = useRef<number | null>(myUserId);
  const forcedLeaveHandledRef = useRef(false);
  const handleForcedLeaveChatRef = useRef<
    (message?: string) => void
  >(() => {});
  const syncRoomFromApiRef = useRef<(roomPayload: any) => void>(() => {});
  useEffect(() => {
    usersRef.current = users;
  }, [users]);
  useEffect(() => {
    myUserIdRef.current = myUserId;
  }, [myUserId]);
  useEffect(() => {
    forcedLeaveHandledRef.current = false;
  }, [roomId]);

  // 커스텀 Alert
  const [alertConfig, setAlertConfig] = useState({
    visible: false,
    title: "",
    content: "",
    confirmText: "확인",
    showCancel: false,
    onConfirm: () => {},
    onCancel: () => {},
  });

  const closeAlert = () =>
    setAlertConfig((prev) => ({ ...prev, visible: false }));

  const showCustomAlert = useCallback(
    (
      title: string,
      content: string,
      onConfirm?: () => void,
      showCancel = false,
      onCancel?: () => void,
      confirmText = "확인",
    ) => {
      setAlertConfig({
        visible: true,
        title,
        content,
        confirmText,
        showCancel,
        onConfirm: () => {
          if (onConfirm) onConfirm();
          setAlertConfig((p) => ({ ...p, visible: false }));
        },
        onCancel: () => {
          if (onCancel) onCancel();
          setAlertConfig((p) => ({ ...p, visible: false }));
        },
      });
    },
    [],
  );

  const handleForcedLeaveChat = useCallback(
    (message = "방장에 의해 채팅방에서 퇴장되었습니다.") => {
      if (forcedLeaveHandledRef.current) return;
      forcedLeaveHandledRef.current = true;

      if (chatSocketRef.current) {
        chatSocketRef.current.removeAllListeners();
        chatSocketRef.current.disconnect();
        chatSocketRef.current = null;
      }

      setIsMenuOpen(false);
      setPaymentInputVisible(false);
      setCheckListVisible(false);
      setUploadModalVisible(false);

      showCustomAlert("알림", message, () => {
        DeviceEventEmitter.emit("event.refreshPosts");
        router.replace("/(tabs)");
      });
    },
    [router, showCustomAlert],
  );

  const syncRoomFromApi = useCallback(
    (roomPayload: {
      participants?: any[];
      settlement?: any;
      departed_at?: string | null;
      room_status?: string;
      departure_time?: string;
    }) => {
      const uid = myUserIdRef.current;
      if (
        !isActiveParticipantListIncludesUser(roomPayload.participants, uid)
      ) {
        handleForcedLeaveChatRef.current();
        return;
      }

      applyRoomMetaFromPayload(roomPayload, {
        setDepartedAt,
        setIsArrivalConfirmed,
        setShowDepartReminder,
        setIsPriceSet,
        setPrice,
        setDepartureTime,
      });
      const mappedUsers = mapRoomDataToUsers({
        participants: roomPayload.participants ?? [],
        settlement: roomPayload.settlement ?? null,
      });
      setUsers(mappedUsers);
      const me = mappedUsers.find((u) => u.userId === uid);
      setAmIPayer(me?.isHost || false);
      if (isSettlementStartedInPayload(roomPayload)) {
        setIsPriceSet(true);
        if (roomPayload.settlement?.total_amount != null) {
          setPrice(String(roomPayload.settlement.total_amount));
        }
        if (me && !me.isHost) {
          setIsDepositRequestReceived(true);
        }
      }
    },
    [],
  );

  handleForcedLeaveChatRef.current = handleForcedLeaveChat;
  syncRoomFromApiRef.current = syncRoomFromApi;

  // ------------------------------------------------
  // [Effects]
  // ------------------------------------------------
  useEffect(() => {
    if (!roomId || roomId === "undefined") {
      setIsLoading(false);
      showCustomAlert("오류", "방 정보를 불러올 수 없습니다.", () => {
        router.replace("/(tabs)");
      });
      return;
    }

    let cancelled = false;
    const currentLoadSeq = ++chatLoadSeqRef.current;

    const refreshRoomUsers = async () => {
      if (!roomId || cancelled) return;
      try {
        const roomRes = await apiClient.get(`chat/rooms/${roomId}/`);
        if (!cancelled) {
          syncRoomFromApiRef.current(roomRes.data);
        }
      } catch (e: any) {
        if (e?.response?.status === 403) {
          if (!cancelled) {
            handleForcedLeaveChatRef.current(
              "채팅방에서 퇴장되었거나 참여 권한이 없습니다.",
            );
          }
          return;
        }
        console.error("[chat] 방 참가자 동기화 실패:", e);
      }
    };

    const onChatMessage = (payload: any) => {
      const rid = payload?.chat_room_id;
      if (rid == null || String(rid) !== String(roomId)) return;
      const newMsg = payload?.message;
      if (newMsg?.id == null) return;

      if (newMsg.is_system_message) {
        const body = String(newMsg.content ?? "");
        if (body.includes("출발했습니다")) {
          setIsArrivalConfirmed(true);
          setShowDepartReminder(false);
          void refreshRoomUsers();
        }
        const isPaymentStartedMessage =
          body.includes("입금해 주세요") ||
          (body.includes("님에게") && body.includes("원을 입금")) ||
          (body.includes("정산") && body.includes("시작"));
        if (isPaymentStartedMessage) {
          setIsPriceSet(true);
          setIsArrivalConfirmed(true);
          const me = usersRef.current.find((u) => u.userId === myUserId);
          if (me && !me.isHost) {
            setIsDepositRequestReceived(true);
          }
          void refreshRoomUsers();
        }
        if (body.includes("결제 확인을 요청했어요")) {
          const me = usersRef.current.find((u) => u.userId === myUserId);
          if (me?.isHost) {
            showCustomAlert("알림", body);
          }
          void refreshRoomUsers();
        }
        if (body.includes("입금이 확인되었습니다")) {
          const me = usersRef.current.find((u) => u.userId === myUserId);
          if (me && !me.isHost) {
            setWaitingConfirmModalVisible(false);
            setCompleteModalVisible(true);
          }
          void refreshRoomUsers();
        }
        if (
          body.includes("입장하셨습니다") ||
          body.includes("퇴장하셨습니다")
        ) {
          if (body.includes("퇴장하셨습니다")) {
            const me = usersRef.current.find(
              (u) => u.userId === myUserIdRef.current,
            );
            const myTag = me ? `[${me.studentId}]` : null;
            if (myTag && body.includes(myTag)) {
              handleForcedLeaveChatRef.current();
              return;
            }
          }
          void refreshRoomUsers();
        }
      }

      setMessages((prev) => {
        if (prev.some((x) => x.id === String(newMsg.id))) return prev;
        const us = usersRef.current;
        const meName = us.find((u) => u.userId === myUserId)?.name;
        const formattedMsg = messageFromApiPayload(newMsg, meName);
        return [...prev, formattedMsg];
      });
      requestAnimationFrame(() =>
        flatListRef.current?.scrollToEnd({ animated: true }),
      );
    };

    const onParticipantsUpdated = (payload: any) => {
      const rid = payload?.chat_room_id;
      if (rid == null || String(rid) !== String(roomId)) return;
      if (
        !isActiveParticipantListIncludesUser(
          payload.participants,
          myUserIdRef.current,
        )
      ) {
        handleForcedLeaveChatRef.current();
        return;
      }
      const me = usersRef.current.find((u) => u.userId === myUserId);
      const prevProofParticipantIds = new Set(
        usersRef.current
          .filter((u) => !u.isHost && u.paydoneImage)
          .map((u) => u.id),
      );
      syncRoomFromApiRef.current(payload);
      if (me?.isHost) {
        const updatedUsers = mapRoomDataToUsers({
          participants: payload.participants ?? [],
          settlement: payload.settlement ?? null,
        });
        const newlyUploaded = updatedUsers.some(
          (u) =>
            !u.isHost && u.paydoneImage && !prevProofParticipantIds.has(u.id),
        );
        if (newlyUploaded) {
          const uploader = updatedUsers.find(
            (u) =>
              !u.isHost && u.paydoneImage && !prevProofParticipantIds.has(u.id),
          );
          if (uploader) {
            showCustomAlert(
              "알림",
              `[${uploader.name}]님이 결제 확인을 요청했어요! 입금 확인 후 결제 완료를 체크해주세요.`,
            );
          }
        }
      }
    };

    const onRoomDeleted = (payload: any) => {
      const eventRoomId = payload?.chatroom_id ?? payload?.chat_room_id;
      const eventPostId = payload?.post_id;
      const authorId = payload?.author_id;

      const matchesRoom =
        eventRoomId != null && String(eventRoomId) === String(roomId);
      const matchesPost =
        eventPostId != null &&
        ridePostIdRef.current != null &&
        String(eventPostId) === String(ridePostIdRef.current);

      if (!matchesRoom && !matchesPost) return;

      if (
        authorId != null &&
        myUserId != null &&
        Number(authorId) === Number(myUserId)
      ) {
        DeviceEventEmitter.emit("event.refreshPosts");
        return;
      }

      showCustomAlert(
        "채팅방 종료",
        "방장이 공고를 종료했습니다.\n홈으로 이동합니다.",
        () => {
          DeviceEventEmitter.emit("event.refreshPosts");
          router.replace("/(tabs)");
        },
      );
    };

    const attachChatSocketListeners = (socket: ReturnType<typeof io>) => {
      socket.off("chat.message");
      socket.off("chat.participants.updated");
      socket.off("room.deleted");
      socket.on("connect", () => {
        console.log("[chat] socket connected:", socket.id);
      });
      socket.on("connect_error", (error: Error) => {
        console.error("[chat] socket connect_error:", error?.message ?? error);
      });
      socket.on("reconnect", () => {
        void refreshRoomUsers();
      });
      socket.on("chat.message", onChatMessage);
      socket.on("chat.participants.updated", onParticipantsUpdated);
      socket.on("room.deleted", onRoomDeleted);
    };

    const connectChatSocket = () => {
      if (chatSocketRef.current) {
        chatSocketRef.current.removeAllListeners();
        chatSocketRef.current.disconnect();
      }

      const socket = io(SOCKET_URL, {
        transports: ["websocket", "polling"],
        path: "/socket.io",
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
      });

      chatSocketRef.current = socket;
      setSocket(socket);
      attachChatSocketListeners(socket);
    };

    connectChatSocket();

    const fetchDataAndConnect = async () => {
      setIsLoading(true);
      try {
        const roomRes = await apiClient.get(`chat/rooms/${roomId}/`);
        if (cancelled) return;

        const roomData = roomRes.data;
        if (roomData?.ride_post_id != null) {
          ridePostIdRef.current = roomData.ride_post_id;
        }
        const msgRes = await apiClient.get(`chat/rooms/${roomId}/messages/`);
        if (cancelled) return;

        const msgData = Array.isArray(msgRes.data)
          ? msgRes.data
          : msgRes.data.results || [];

        const mappedUsers: User[] = mapRoomDataToUsers(roomData);
        setUsers(mappedUsers);

        const me = mappedUsers.find((u) => u.userId === myUserId);
        setAmIPayer(me?.isHost || false);

        applyRoomMetaFromPayload(roomData, {
          setDepartedAt,
          setIsArrivalConfirmed,
          setShowDepartReminder,
          setIsPriceSet,
          setPrice,
          setDepartureTime,
        });

        const mappedMessages: Message[] = msgData.map((m: any) =>
          messageFromApiPayload(m, me?.name),
        );
        setMessages(mappedMessages);
      } catch (error: any) {
        console.error("[chat] 데이터 로딩 실패:", error);
        if (!cancelled && currentLoadSeq === chatLoadSeqRef.current) {
          if (error?.response?.status === 403) {
            handleForcedLeaveChatRef.current(
              "채팅방에서 퇴장되었거나 참여 권한이 없습니다.",
            );
            return;
          }
          showCustomAlert(
            "연결 오류",
            "채팅방 정보를 불러오지 못했습니다.\n백엔드 서버와 네트워크 연결을 확인해주세요.",
            () => router.replace("/(tabs)"),
          );
        }
      } finally {
        if (!cancelled && currentLoadSeq === chatLoadSeqRef.current) {
          setIsLoading(false);
        }
      }
    };

    fetchDataAndConnect();

    return () => {
      cancelled = true;
      chatLoadSeqRef.current += 1;
      if (chatSocketRef.current) {
        chatSocketRef.current.removeAllListeners();
        chatSocketRef.current.disconnect();
        chatSocketRef.current = null;
      }
    };
  }, [roomId, myUserId, router, showCustomAlert]);

  useEffect(() => {
    if (!roomId) return;

    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") return;

      void (async () => {
        try {
          const roomRes = await apiClient.get(`chat/rooms/${roomId}/`);
          syncRoomFromApiRef.current(roomRes.data);
        } catch (e: any) {
          if (e?.response?.status === 403) {
            handleForcedLeaveChatRef.current(
              "채팅방에서 퇴장되었거나 참여 권한이 없습니다.",
            );
            return;
          }
          console.error("[chat] 포그라운드 참가자 동기화 실패:", e);
        }
      })();
    });

    return () => subscription.remove();
  }, [roomId]);

  // 초기 안내 팝업 (입장 1회)
  useEffect(() => {
    const timer = setTimeout(() => {
      showCustomAlert(
        "채팅방 이용 안내",
        `출발시간이 지난 이후로는 결제 확인까지 \n채팅방에서 퇴장하실 수 없습니다.\n출발시간까지 도착하지 못하실 경우,\n미리 말씀하시고 채팅방에서 퇴장해주세요.`,
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [showCustomAlert]);

  // 1. 사이드 메뉴 애니메이션
  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: isMenuOpen ? 0 : width,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [isMenuOpen, width]);

  // 2. 카드 아이콘 파동 애니메이션 (무한 루프)
  useEffect(() => {
    const ripple = Animated.parallel([
      Animated.timing(rippleScale, {
        toValue: 2.0,
        duration: 1500,
        useNativeDriver: true,
      }),
      Animated.timing(rippleOpacity, {
        toValue: 0,
        duration: 1500,
        useNativeDriver: true,
      }),
    ]);
    Animated.loop(ripple).start();
  }, []);

  // 3. 키보드 애니메이션 (LayoutAnimation - 완전 동기화)
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const onShow = Keyboard.addListener(showEvent, (e) => {
      LayoutAnimation.configureNext({
        duration: e.duration || 250,
        update: {
          duration: e.duration || 250,
          type:
            LayoutAnimation.Types.keyboard ||
            LayoutAnimation.Types.easeInEaseOut,
        },
      });
      setKeyboardHeight(e.endCoordinates.height - insets.bottom);
    });

    const onHide = Keyboard.addListener(hideEvent, (e) => {
      LayoutAnimation.configureNext({
        duration: e.duration || 250,
        update: {
          duration: e.duration || 250,
          type:
            LayoutAnimation.Types.keyboard ||
            LayoutAnimation.Types.easeInEaseOut,
        },
      });
      setKeyboardHeight(0);
    });

    return () => {
      onShow.remove(); // Listener 제거
      onHide.remove(); // Listener 제거
    };
  }, [insets.bottom]);

  // 4. 남은 시간 실시간 계산 및 출발 후 2시간 경과 체크
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const diff = calculateTimeDiff(departureTime, now);
      setRemainingTime(diff);

      const me = usersRef.current.find((u) => u.userId === myUserId);
      const activeUserCount = usersRef.current.length;
      if (
        me?.isHost &&
        !isArrivalConfirmed &&
        activeUserCount > 1 &&
        isDepartureTimePassed(departureTime, now)
      ) {
        setShowDepartReminder(true);
      } else if (activeUserCount <= 1) {
        setShowDepartReminder(false);
      }

      if (isArrivalConfirmed) {
        const anchor = departedAt
          ? new Date(departedAt)
          : (() => {
              const [h, m] = departureTime.split(":").map(Number);
              const depDate = new Date();
              depDate.setHours(h, m, 0, 0);
              return depDate;
            })();

        if (
          users.length > 0 &&
          !Number.isNaN(anchor.getTime()) &&
          now.getTime() - anchor.getTime() > 2 * 60 * 60 * 1000
        ) {
          clearInterval(timer);
          const badUsers = users.filter((u) => !u.isPaid && !u.isHost);
          setUnpaidUsers(badUsers);
          setForceExitVisible(true);
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [
    departureTime,
    departedAt,
    isArrivalConfirmed,
    users,
    myUserId,
    isForceExitVisible,
  ]);

  // 파라미터가 늦게 도착해도 시간을 강제로 업데이트
  useEffect(() => {
    if (incomingTime && incomingTime !== "12:00") {
      setDepartureTime(incomingTime);
    }
  }, [incomingTime]);

  useEffect(() => {
    if (!isChatLocked) return;

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        showCustomAlert(
          "알림",
          "출발 후에는 정산이 완료될 때까지\n채팅방을 나갈 수 없습니다.",
        );
        return true;
      },
    );

    return () => subscription.remove();
  }, [isChatLocked]);

  // ------------------------------------------------
  // [Handlers] 이벤트 핸들러
  // ------------------------------------------------

  const handleHeaderBackPress = () => {
    if (isChatLocked) {
      showCustomAlert(
        "알림",
        "출발 후에는 정산이 완료될 때까지\n채팅방을 나갈 수 없습니다.",
      );
      return;
    }
    if (isSoloStuckState) {
      handleSoloDepartedEscape();
      return;
    }
    router.replace("/(tabs)");
  };

  /** 1인만 남은 채팅방에서 잘못 출발 처리된 경우 탈출 */
  const handleSoloDepartedEscape = () => {
    showCustomAlert(
      "채팅방 나가기",
      "동승자가 없어 정산을 진행할 수 없습니다.\n채팅방을 종료하고 메인으로 이동합니다.",
      () => {
        void leavePostAndGoHome();
      },
      true,
    );
  };

  const getEffectivePostId = (): string | number | undefined => {
    const raw = postId ?? ridePostIdRef.current;
    return Array.isArray(raw) ? raw[0] : raw;
  };

  const leavePostAndGoHome = async () => {
    const effectivePostId = getEffectivePostId();
    if (
      effectivePostId != null &&
      String(effectivePostId) !== "" &&
      String(effectivePostId) !== "undefined"
    ) {
      try {
        await apiClient.post(`posts/${effectivePostId}/leave/`, {});
      } catch (e) {
        console.error("[chat] 공고 이탈 실패:", e);
      }
    }
    DeviceEventEmitter.emit("event.refreshPosts");
    router.replace("/(tabs)");
  };

  const executeKickParticipant = async (target: User) => {
    if (!roomId || roomId === "undefined") return;
    try {
      await apiClient.post(`chat/rooms/${roomId}/kick/`, {
        participant_id: target.id,
      });
      try {
        const roomRes = await apiClient.get(`chat/rooms/${roomId}/`);
        syncRoomFromApi(roomRes.data);
      } catch (refreshError) {
        console.error("[chat] 강제 퇴장 후 방 동기화 실패:", refreshError);
      }
      DeviceEventEmitter.emit("event.refreshPosts");
    } catch (error: any) {
      console.error("[chat] 참여자 강제 퇴장 실패:", error);
      const errMsg =
        error?.response?.data?.detail || "참여자 퇴장에 실패했습니다.";
      showCustomAlert("오류", String(errMsg));
    }
  };

  const handleKickParticipantPress = (target: User) => {
    showCustomAlert(
      "강제 퇴장",
      `${target.name}님을 채팅방에서 퇴장시키겠습니까?`,
      () => {
        void executeKickParticipant(target);
      },
      true,
      undefined,
      "퇴장",
    );
  };

  /** 방장용: 공고 DELETE (탑승 시간 경과 + 정산 종료 시 백엔드에서 허용) */
  const runDeletePostApi = async (): Promise<void> => {
    const effectivePostId = getEffectivePostId();
    if (
      effectivePostId == null ||
      String(effectivePostId) === "" ||
      String(effectivePostId) === "undefined"
    ) {
      throw new Error("POST_ID_MISSING");
    }
    await apiClient.delete(`posts/${effectivePostId}/`);
  };

  const deletePostAndGoHome = async () => {
    try {
      await runDeletePostApi();
    } catch (e) {
      console.error("[chat] 공고·채팅방 삭제 실패:", e);
      throw e;
    }
    DeviceEventEmitter.emit("event.refreshPosts");
    router.replace("/(tabs)");
  };

  /** 방장은 공고·채팅방 삭제, 참가자는 이탈 */
  const hostDeletePostOrMemberLeave = async () => {
    if (amIPayer) {
      try {
        await deletePostAndGoHome();
      } catch {
        await leavePostAndGoHome();
      }
    } else {
      await leavePostAndGoHome();
    }
  };

  /**
   * 출발+2시간 초과 모달에서 홈으로 나갈 때:
   * - 미정산: force-close 후 방장은 공고 삭제·참가자는 이탈
   * - 전원 정산: 방장은 공고 삭제·참가자는 이탈
   */
  const exitAfterSettlementDeadlineModal = async (
    needsServerForceClose: boolean,
  ) => {
    if (needsServerForceClose) {
      try {
        await apiClient.post(
          `chat/rooms/${roomId}/settlement/force-close/`,
          {},
        );
      } catch (e) {
        console.error("[chat] 정산 강제 종료 API 실패:", e);
      }
    }

    setForceExitVisible(false);
    await hostDeletePostOrMemberLeave();
  };

  // 1. 메시지 전송
  const handleSendMessage = async () => {
    if (!inputText.trim()) return;
    const text = inputText.trim();
    try {
      const res = await apiClient.post(`chat/rooms/${roomId}/messages/`, {
        content: text,
      });
      const data = res.data;
      const us = usersRef.current;
      const meName = us.find((u) => u.userId === myUserId)?.name;
      const formatted = messageFromApiPayload(data, meName);
      setMessages((prev) => {
        if (prev.some((m) => m.id === formatted.id)) return prev;
        return [...prev, formatted];
      });
      setInputText("");
      // 전송 후 입력창 높이를 1줄로 완전히 복귀 (DOM 직접 리셋 + 상태 동기화)
      const node =
        chatInputRef.current as unknown as HTMLTextAreaElement | null;
      if (node) {
        node.style.height = "auto";
        node.style.overflowY = "hidden";
      }
      setMeasuredInputHeight(0);
      requestAnimationFrame(() =>
        flatListRef.current?.scrollToEnd({ animated: true }),
      );
    } catch (error) {
      console.error("[chat] 메시지 전송 실패:", error);
      Alert.alert("전송 실패", "메시지를 보내지 못했습니다.");
    }
  };

  const isSettlementActive = isPriceSet || isDepositRequestReceived;

  // 2. [참여자] 입금 인증샷 업로드 버튼 클릭
  const handleParticipantButton = () => {
    if (!isDepositRequestReceived) {
      setIsDepositRequestReceived(true);
    }
    setUploadedImage(null);
    setUploadModalVisible(true);
  };

  const handleCardIconPress = () => {
    if (amIPayer) {
      if (isSettlementActive) {
        setCheckListVisible(true);
        return;
      }
      setPaymentInputVisible(true);
      return;
    }

    if (isSettlementActive) {
      handleParticipantButton();
      return;
    }

    showCustomAlert(
      "알림",
      "방장이 결제 금액을 입력 중입니다.\n잠시만 기다려주세요.",
    );
  };

  // 3. [방장] 출발 확정
  const executeDepart = async () => {
    if (!roomId || !token || isDeparting) return;

    setIsDeparting(true);
    try {
      const res = await apiClient.post(`chat/rooms/${roomId}/depart/`, {});
      applyRoomMetaFromPayload(res.data ?? {}, {
        setDepartedAt,
        setIsArrivalConfirmed,
        setShowDepartReminder,
        setIsPriceSet,
        setPrice,
        setDepartureTime,
      });
      setShowDepartReminder(false);

      const roomRes = await apiClient.get(`chat/rooms/${roomId}/`);
      const mappedUsers = mapRoomDataToUsers(roomRes.data);
      setUsers(mappedUsers);
    } catch (error) {
      console.error("[chat] 출발 처리 실패:", error);
      Alert.alert(
        "오류",
        "출발 처리에 실패했습니다.\n잠시 후 다시 시도해주세요.",
      );
    } finally {
      setIsDeparting(false);
    }
  };

  const handleDepartPress = () => {
    if (users.length <= 1) return;

    showCustomAlert(
      "출발 확인",
      "택시가 출발했나요?\n출발 후에는 결제 확인까지\n채팅방에서 퇴장할 수 없습니다.",
      () => {
        void executeDepart();
      },
      true,
      undefined,
      "출발",
    );
  };

  const handleCopyAccountNotice = async (accountText: string) => {
    const copied = await copyToClipboard(accountText);
  };

  // 4. [방장] 금액 입력 완료 (정산 시작)
  const handlePaymentSubmit = async () => {
    const parsedAmount = parseAmountInput(price);
    if (parsedAmount == null) {
      setPriceError("올바른 금액을 입력해주세요");
      return;
    }

    try {
      const settlementRes = await apiClient.post(
        `chat/rooms/${roomId}/settlement/start/`,
        {
          total_amount: parsedAmount,
          participant_ids: users.map((u) => u.id),
        },
      );

      setPaymentInputVisible(false);
      setIsArrivalConfirmed(true);
      setIsPriceSet(true);
      if (settlementRes.data?.total_amount != null) {
        setPrice(String(settlementRes.data.total_amount));
      }

      try {
        const roomRes = await apiClient.get(`chat/rooms/${roomId}/`);
        syncRoomFromApi(roomRes.data);
      } catch (refreshError) {
        console.error("[chat] 정산 시작 후 방 동기화 실패:", refreshError);
      }
    } catch (error) {
      console.error("[chat] 정산 시작 실패:", error);
      Alert.alert("오류", "정산을 시작하지 못했습니다.");
    }
  };

  const appendProofImageToFormData = async (
    formData: FormData,
    uri: string,
    fileName: string,
    mime: string,
  ) => {
    if (Platform.OS === "web") {
      const blobResponse = await fetch(uri);
      const blob = await blobResponse.blob();
      formData.append("image", blob, fileName);
      return;
    }
    formData.append("image", {
      uri,
      name: fileName,
      type: mime,
    } as any);
  };

  // 4. [참여자] 입금 인증샷 전송 (RN에서는 axios+FormData가 FILES로 안 잡히는 경우가 있어 fetch 사용)
  const handleUploadSubmit = async () => {
    if (isUploading) {
      return;
    }
    if (!uploadedImage) {
      setUploadError("사진을 선택해주세요");
      return;
    }

    setIsUploading(true);
    setUploadError("");

    try {
      const uri = uploadedImage;
      const lower = uri.toLowerCase();
      const mime =
        lower.endsWith(".png") || lower.includes("image/png")
          ? "image/png"
          : lower.endsWith(".webp")
            ? "image/webp"
            : "image/jpeg";
      const ext =
        mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
      const fileName = `payment_proof.${ext}`;

      const formData = new FormData();
      await appendProofImageToFormData(formData, uri, fileName, mime);

      const rid = Array.isArray(roomId) ? roomId[0] : roomId;
      const uploadUrl = `${API_BASE_URL}/chat/rooms/${rid}/settlement/upload-proof/`;
      const access = await getApiAccessToken();
      if (!access) {
        Alert.alert("업로드 실패", "다시 시도해주세요.");
        return;
      }

      const response = await fetch(uploadUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${access}`,
          Accept: "application/json",
        },
        body: formData,
      });

      if (!response.ok) {
        const errBody = (await response.json().catch(() => ({}))) as {
          image?: string[];
          detail?: string;
        };
        console.error("[chat] upload-proof 응답:", response.status, errBody);
        Alert.alert("업로드 실패", "다시 시도해주세요.");
        return;
      }

      const savedPreview = uploadedImage;
      if (myUser) {
        setUsers((prev) =>
          prev.map((u) =>
            u.userId === myUserId
              ? {
                  ...u,
                  paydoneImage: savedPreview,
                }
              : u,
          ),
        );
      }

      setUploadedImage(null);
      setUploadError("");
      setUploadModalVisible(false);
      setIsDepositRequestReceived(true);
      setWaitingConfirmModalVisible(true);

      void (async () => {
        try {
          const roomRes = await apiClient.get(`chat/rooms/${roomId}/`);
          syncRoomFromApi(roomRes.data);
        } catch (refreshError) {
          console.error("[chat] 업로드 후 방 동기화 실패:", refreshError);
        }
      })();
    } catch (error: unknown) {
      console.error("[chat] 입금 인증 업로드 실패:", error);
      Alert.alert("업로드 실패", "다시 시도해주세요.");
    } finally {
      setIsUploading(false);
    }
  };

  // 5. [방장] 입금 확인 — 1단계: 체크 표시만 (서버 반영은 하단 '확인'에서)
  const requestDepositConfirmMark = (user: User) => {
    if (user.isPaid || pendingDepositConfirmIds.has(user.id)) {
      return;
    }

    if (user.settlementShareId == null) {
      Alert.alert(
        "알림",
        "정산 항목을 찾을 수 없습니다. 채팅방을 나갔다가 다시 들어온 뒤 시도해주세요.",
      );
      return;
    }

    setChecklistError("");
    showCustomAlert(
      "입금 확인",
      `${user.name}님의 입금을 정말 확인하시겠습니까?`,
      () => {
        setPendingDepositConfirmIds((prev) => new Set(prev).add(user.id));
      },
      true,
    );
  };

  const isDepositCheckMarked = (user: User) =>
    user.isPaid || pendingDepositConfirmIds.has(user.id);

  // 6. [방장] 최종 정산 완료 — 2단계: 표시된 항목 서버 확인 후 공고 삭제
  const handleCheckListSubmit = async () => {
    const others = users.filter((u) => !u.isHost);
    const allMarked = others.every((u) => isDepositCheckMarked(u));

    if (!allMarked) {
      setChecklistError("모든 인원의 입금을 확인해주세요");
      return;
    }

    const toConfirm = others.filter(
      (u) => !u.isPaid && pendingDepositConfirmIds.has(u.id),
    );

    try {
      for (const participant of toConfirm) {
        if (participant.settlementShareId == null) {
          setChecklistError(
            "정산 항목을 찾을 수 없습니다. 채팅방을 나갔다가 다시 들어온 뒤 다시 시도해주세요.",
          );
          return;
        }

        await apiClient.post(`chat/rooms/${roomId}/settlement/confirm/`, {
          share_id: participant.settlementShareId,
        });

        setUsers((prev) =>
          prev.map((u) =>
            u.id === participant.id ? { ...u, isPaid: true } : u,
          ),
        );
      }

      setPendingDepositConfirmIds(new Set());
      setCheckListVisible(false);
      await runDeletePostApi();
      DeviceEventEmitter.emit("event.refreshPosts");
      showCustomAlert(
        "정산 완료",
        "정산이 완료되어 공고와 채팅방이 삭제되었습니다.",
        () => router.replace("/(tabs)"),
      );
    } catch (error: any) {
      console.error("[chat] 정산 후 공고 삭제 실패:", error);
      const errMsg =
        error.response?.data?.message ||
        error.response?.data?.detail ||
        "입금 확인 또는 공고 삭제에 실패했습니다. 다시 시도해주세요.";
      showCustomAlert("오류", errMsg);
    }
  };

  // 갤러리 열기 핸들러
  const pickImage = async () => {
    // 1. 갤러리 권한 요청 및 열기
    const MAX_PROOF_BYTES = 15 * 1024 * 1024; // 서버와 동일 (비정상 대용량만 차단)

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false, // 원본 비율·해상도 유지 (강제 크롭 없음)
      quality: 1,
    });

    if (!result.canceled) {
      const asset = result.assets[0];
      if (asset.fileSize != null && asset.fileSize > MAX_PROOF_BYTES) {
        showCustomAlert(
          "알림",
          "이미지 용량이 15MB를 넘습니다. 더 작은 사진을 선택해주세요.",
        );
        return;
      }
      setUploadedImage(asset.uri);
      setUploadError("");
    }
  };

  // 공고 및 채팅방 삭제 핸들러
  const handleDeletePost = async () => {
    try {
      await runDeletePostApi();
      showCustomAlert(
        "삭제 완료",
        "공고 및 채팅방이 성공적으로 삭제되었습니다.",
        () => {
          DeviceEventEmitter.emit("event.refreshPosts");
          router.replace("/(tabs)");
        },
      );
    } catch (error: any) {
      if (error instanceof Error && error.message === "POST_ID_MISSING") {
        showCustomAlert(
          "삭제 불가",
          "공고 정보를 찾을 수 없습니다. 잠시 후 다시 시도해주세요.",
        );
        return;
      }
      console.error("[chat] 공고 삭제 실패:", error);
      const errMsg =
        error.response?.data?.message || "마감되었거나 이미 삭제된 공고입니다.";
      showCustomAlert("삭제 불가", errMsg);
    }
  };

  // ------------------------------------------------
  // [Renderers] 서브 컴포넌트 렌더링
  // ------------------------------------------------

  // [수정] 로딩 중이어도 UI 틀은 보여주되, 인디케이터만 띄우기 위해 return 위치 조정 가능
  // 현재는 전체 로딩 스크린 유지
  if (isLoading) {
    return (
      <View
        style={[
          styles.container,
          { justifyContent: "center", alignItems: "center" },
        ]}
      >
        <ActivityIndicator size="large" color="#2A3F96" />
        <Text style={{ marginTop: 10, color: "#888" }}>
          데이터 불러오는 중...
        </Text>
      </View>
    );
  }

  // 채팅 메시지 아이템 렌더링 (FlatList용)
  const renderMessageItem = ({
    item,
    index,
  }: {
    item: Message;
    index: number;
  }) => {
    const msg = item;
    const prevMsg = messages?.[index - 1]; // 이전 메시지
    const nextMsg = messages?.[index + 1]; // 다음 메시지

    // =================================================================
    // [로직 1] 다음 메시지와 비교 -> (마진 결정) & (시간 표시 여부 결정)
    // =================================================================
    // 조건: 다음 메시지가 존재하고 + 사람도 같고 + 시간(분)도 같으면 "이어지는 메시지"로 간주
    const isNextSameUser =
      nextMsg && nextMsg.userId === msg.userId && nextMsg.type === msg.type;
    const isNextSameTime = nextMsg && nextMsg.time === msg.time;
    const isContinued = isNextSameUser && isNextSameTime;

    // 이어지면 간격 4 (좁게), 안 이어지면(마지막이면) 간격 16 (넓게)
    const marginBottom = isContinued ? 5 : 10;

    // 이어지면 시간 숨김, 안 이어지면(마지막이면) 시간 표시
    const showTime = !isContinued;

    // =================================================================
    // [로직 2] 이전 메시지와 비교 -> (학번 프로필 표시 여부 결정 - 상대방만)
    // =================================================================
    // 조건: 이전 메시지와 사람도 같고 시간도 같으면 -> "그룹의 중간" -> 프로필 숨김
    const isPrevSameUser =
      prevMsg && prevMsg.userId === msg.userId && prevMsg.type === msg.type;
    const isPrevSameTime = prevMsg && prevMsg.time === msg.time;
    const showProfile = !(isPrevSameUser && isPrevSameTime);

    // 1. 안내 문구
    if (msg.type === "system_notice") {
      const accountNotice = parseAccountNoticeContent(msg.content);
      if (accountNotice) {
        return (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeText}>
              {accountNotice.prefix}
              {"\n"}
              <Text style={styles.accountNoticeAccountText}>
                {accountNotice.accountText}
              </Text>
              <Text
                style={styles.copyInlineText}
                onPress={() =>
                  void handleCopyAccountNotice(accountNotice.accountText)
                }
              >
                {"  "}복사
              </Text>
            </Text>
          </View>
        );
      }

      return (
        <View style={styles.noticeBox}>
          <Text style={styles.noticeText}>{msg.content}</Text>
        </View>
      );
    }
    // 2. 입장 알림
    if (msg.type === "system_entry") {
      return (
        <View style={styles.systemMessagePill}>
          <Text style={styles.systemMessageText}>
            <Text style={{ fontWeight: "600", color: "#1E2941" }}>
              {msg.content}
            </Text>
            님이 입장했습니다
          </Text>
        </View>
      );
    }
    // 3. 상대방 말풍선
    if (msg.type === "user_left") {
      return (
        <View
          style={[styles.leftMessageWrapper, { marginBottom: marginBottom }]}
        >
          {showProfile && <Text style={styles.senderId}>{msg.userId}</Text>}

          <View style={styles.messageRow}>
            <View style={styles.leftBubble}>
              <Text style={styles.messageText}>{msg.content}</Text>
            </View>
            {/* 그룹의 끝일 때만 시간 표시 */}
            {showTime && <Text style={styles.timeText}>{msg.time}</Text>}
          </View>
        </View>
      );
    }
    // 4. 내 말풍선
    if (msg.type === "user_right") {
      return (
        <View
          style={[styles.rightMessageWrapper, { marginBottom: marginBottom }]}
        >
          {/* 내 학번은 무조건 숨김 */}

          <View style={styles.messageRowRight}>
            {/* 그룹의 끝일 때만 시간 표시 (내 말풍선은 시간이 왼쪽에 뜸) */}
            {showTime && <Text style={styles.timeText}>{msg.time}</Text>}

            <View style={styles.rightBubble}>
              <Text style={styles.messageText}>{msg.content}</Text>
            </View>
          </View>
        </View>
      );
    }
    return null;
  };

  // ====================================================
  // 5. Return JSX (UI Structure)
  // ====================================================

  // [반응형 스타일 계산]
  const commonHorizontalPadding = width * 0.04;
  const inputBarMinHeight = Math.max(
    CHAT_LAYOUT.inputBarMinHeight,
    height * CHAT_LAYOUT.inputBarHeightRatio,
  );
  const inputScrollMaxHeight = Math.min(height * 0.22, inputBarMinHeight * 3);
  const footerPaddingBottom = getChatFooterPaddingBottom(
    insets.bottom,
    keyboardHeight,
  );
  /** 모바일 멀티라인에서는 Enter가 줄바꿈이라 전송 콜백이 안 올라옴 → 웹만 멀티라인 */
  const isMultilineChatInput = Platform.OS === "web";

  // 1줄 기본 높이(lineHeight 22 기준), 내용 증가 시 scrollHeight만큼 자동 확장
  const baseInputHeight = 24;
  const autoInputHeight = Math.min(
    Math.max(baseInputHeight, measuredInputHeight),
    inputScrollMaxHeight,
  );
  // 최대 높이를 넘어설 때만 내부 스크롤 허용
  const isChatInputScrollable = measuredInputHeight > inputScrollMaxHeight;

  // 입력 변경 시 높이를 'auto'로 리셋 후 scrollHeight를 측정해 자동 확장/축소
  const handleChatInputChange = (text: string) => {
    setInputText(text);
    if (!isMultilineChatInput) return;
    const node = chatInputRef.current as unknown as HTMLTextAreaElement | null;
    if (!node) return;
    // 'auto'로 초기화해 실제 콘텐츠 높이를 측정
    node.style.height = "auto";
    const measured = node.scrollHeight;
    // 측정 직후 px 높이를 직접 고정 (React 스타일 diff가 건너뛰어도 줄어들지 않게)
    const next = Math.min(
      Math.max(measured, baseInputHeight),
      inputScrollMaxHeight,
    );
    node.style.height = `${next}px`;
    // 최대 높이 초과 시에만 내부 스크롤
    node.style.overflowY = measured > inputScrollMaxHeight ? "auto" : "hidden";
    setMeasuredInputHeight(measured);
  };

  // 웹: Enter=전송 / Shift+Enter=줄바꿈
  // RNW는 내부에서 onKeyDown을 덮어쓰므로 onKeyPress로 제어해야 함
  // (preventDefault 시 RNW가 isDefaultPrevented()로 기본 동작/제출을 건너뜀)
  const handleChatInputKeyPress = (e: {
    key?: string;
    shiftKey?: boolean;
    preventDefault?: () => void;
    isComposing?: boolean;
    nativeEvent?: { isComposing?: boolean; key?: string };
  }) => {
    if (!isMultilineChatInput) return;

    const composing =
      Boolean(e.isComposing) || Boolean(e.nativeEvent?.isComposing);
    if (composing) return;

    const key = e.key ?? e.nativeEvent?.key ?? "";
    if ((key === "Enter" || key === "NumpadEnter") && !e.shiftKey) {
      e.preventDefault?.();
      void handleSendMessage();
    }
  };
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: !isChatLocked }} />
      <View style={styles.container}>
        <StatusBar
          barStyle="light-content"
          backgroundColor="transparent"
          translucent={true}
        />

        {/* --- Header --- */}
        <View
          style={[
            styles.header,
            {
              paddingTop: getChatHeaderPaddingTop(insets.top),
              paddingHorizontal: commonHorizontalPadding,
            },
          ]}
        >
          <TouchableOpacity
            onPress={handleHeaderBackPress}
            style={styles.iconButton}
            disabled={isChatLocked}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color={isChatLocked ? "transparent" : "white"}
            />
          </TouchableOpacity>

          <View
            style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={styles.headerTitle}>
              출발시간 [{departureTime}] | 남은시간 [{remainingTime}]
            </Text>
          </View>

          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => {
              Keyboard.dismiss();
              setIsMenuOpen(true);
            }}
          >
            <Ionicons name="menu" size={24} color="white" />
          </TouchableOpacity>
        </View>

        {isSoloStuckState && (
          <View style={styles.soloStuckBanner}>
            <Ionicons name="warning-outline" size={18} color="#B91C1C" />
            <View style={styles.soloStuckContent}>
              <Text style={styles.soloStuckTitle}>
                동승자가 없는 상태입니다
              </Text>
              <Text style={styles.soloStuckText}>
                정산을 진행할 수 없습니다. 아래 버튼으로 채팅방을 종료해주세요.
              </Text>
              <TouchableOpacity
                style={styles.soloStuckButton}
                onPress={handleSoloDepartedEscape}
              >
                <Text style={styles.soloStuckButtonText}>채팅방 나가기</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {canShowDepartAction && showDepartReminder && (
          <View style={styles.departReminderBanner}>
            <Ionicons name="alert-circle" size={18} color="#B45309" />
            <Text style={styles.departReminderText}>
              예정 출발 시간이 지났습니다.{"\n"}
              탑승 후 아래 「출발」 버튼을 눌러주세요.
            </Text>
          </View>
        )}

        {/* --- Body (Chat List) --- */}
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessageItem}
          keyExtractor={(item) => item.id}
          style={[styles.chatContainer, { flex: 1 }]}
          contentContainerStyle={{
            paddingTop: 16,
            paddingBottom: 0,
            paddingHorizontal: commonHorizontalPadding,
          }}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: false })
          }
          onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
        />

        {/* --- Footer (Input) --- */}
        <View
          style={[styles.footerBar, { paddingBottom: footerPaddingBottom }]}
        >
          <View style={styles.inputWrapper}>
            {canShowDepartAction && (
              <TouchableOpacity
                style={[
                  styles.departButton,
                  isDeparting && styles.departButtonDisabled,
                ]}
                onPress={handleDepartPress}
                disabled={isDeparting}
              >
                {isDeparting ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <>
                    <Ionicons name="car-outline" size={18} color="white" />
                    <Text style={styles.departButtonText}>출발</Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            {/* 도착 후 상황별 액션 버튼 */}
            {isArrivalConfirmed && amIPayer && isSettlementActive && (
              <View style={{ marginBottom: 10 }}>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => setCheckListVisible(true)}
                >
                  <Text style={styles.actionButtonText}>
                    결제 확인 (체크리스트)
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* 입력창 & 카드 아이콘 */}
            <View
              style={[styles.inputContainer, { minHeight: inputBarMinHeight }]}
            >
              <TouchableOpacity
                style={styles.cardIconBox}
                onPress={() => {
                  handleCardIconPress();
                }}
              >
                {/* 방장용 알림 (파동 효과) */}
                {amIPayer && isArrivalConfirmed && !isSettlementActive && (
                  <Animated.View
                    style={{
                      position: "absolute",
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      backgroundColor: "transparent",
                      borderWidth: 3,
                      borderColor: "#2A3F96",
                      zIndex: -1,
                      marginLeft: -6,
                      transform: [{ scale: rippleScale }],
                      opacity: rippleOpacity,
                    }}
                  />
                )}
                {/* 참여자용 알림: 정산 요청 받음 + 아직 사진을 안 올렸을 때만 깜빡임 */}
                {!amIPayer && isSettlementActive && !myUser?.paydoneImage && (
                  <Animated.View
                    style={{
                      position: "absolute",
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      backgroundColor: "transparent",
                      borderWidth: 3,
                      borderColor: "#2A3F96",
                      zIndex: -1,
                      marginLeft: -6,
                      transform: [{ scale: rippleScale }],
                      opacity: rippleOpacity,
                    }}
                  />
                )}
                <CardIcon size={24} color="#1E2941" />
              </TouchableOpacity>

              <TextInput
                ref={chatInputRef}
                style={[
                  styles.input,
                  isMultilineChatInput && { height: autoInputHeight },
                ]}
                placeholder="메시지 입력"
                placeholderTextColor="#828282"
                value={inputText}
                onChangeText={handleChatInputChange}
                multiline={isMultilineChatInput}
                numberOfLines={1}
                blurOnSubmit={false}
                scrollEnabled={isMultilineChatInput && isChatInputScrollable}
                textAlignVertical={isMultilineChatInput ? "top" : "center"}
                returnKeyType={isMultilineChatInput ? "default" : "send"}
                onKeyPress={handleChatInputKeyPress as any}
                onSubmitEditing={
                  isMultilineChatInput
                    ? undefined
                    : () => {
                        void handleSendMessage();
                      }
                }
              />
              <TouchableOpacity
                onPress={handleSendMessage}
                style={styles.sendIconButton}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="arrow-forward" size={24} color="#1E2941" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* --- Drawers & Modals --- */}

        {/* 사이드 메뉴 */}
        {isMenuOpen && (
          <TouchableOpacity
            style={styles.backdrop}
            activeOpacity={1}
            onPress={() => setIsMenuOpen(false)}
          />
        )}

        {/* 오른쪽에서 스르륵 나오는 서랍(Drawer) */}
        <Animated.View
          style={[
            styles.drawer,
            {
              transform: [{ translateX: slideAnim }],
              paddingTop: insets.top + 10,
            },
          ]}
          pointerEvents={isMenuOpen ? "auto" : "none"} // 메뉴가 열렸을 때만 터치 가능
        >
          {/* 1. 메뉴 헤더 */}
          <View style={styles.drawerHeader}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setIsMenuOpen(false)}
            >
              <Ionicons name="close" size={24} color="#0A0A0A" />
            </TouchableOpacity>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginTop: 10,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Image
                  source={require("../assets/images/chatuser_icon.png")}
                  style={{ width: 20, height: 20, marginRight: 5 }}
                  resizeMode="contain"
                />
                <Text style={styles.drawerTitle}>채팅방 참여자</Text>
              </View>

              {/* 나가기 / 삭제: 방장은 출발 전에만 공고 삭제 (이후에는 정산 완료 시 checklist에서 공고 삭제) */}
              {amIPayer ? (
                isSoloStuckState ? (
                  <TouchableOpacity
                    style={styles.headerLeaveButton}
                    onPress={handleSoloDepartedEscape}
                  >
                    <Text style={styles.headerLeaveText}>채팅방 나가기</Text>
                  </TouchableOpacity>
                ) : (
                  !isArrivalConfirmed && (
                    <TouchableOpacity
                      style={[
                        styles.headerLeaveButton,
                        { backgroundColor: "#FFEDED" },
                      ]}
                      onPress={() => {
                        showCustomAlert(
                          "공고 삭제",
                          "정말로 이 공고를 삭제하시겠습니까?\n삭제 시 참여자 모두가 퇴장됩니다.",
                          handleDeletePost,
                          true,
                        );
                      }}
                    >
                      <Text
                        style={[
                          styles.headerLeaveText,
                          { color: "#FF2121", fontWeight: "600" },
                        ]}
                      >
                        공고 삭제
                      </Text>
                    </TouchableOpacity>
                  )
                )
              ) : (
                (isSoloStuckState ||
                  !isArrivalConfirmed ||
                  (myUser?.isPaid && !amIPayer)) && (
                  <TouchableOpacity
                    style={styles.headerLeaveButton}
                    onPress={() => {
                      if (isSoloStuckState) {
                        handleSoloDepartedEscape();
                        return;
                      }
                      showCustomAlert(
                        "나가기",
                        "채팅방을 나가시겠습니까?",
                        () => {
                          void leavePostAndGoHome();
                        },
                        true,
                      );
                    }}
                  >
                    <Text style={styles.headerLeaveText}>채팅방 나가기</Text>
                  </TouchableOpacity>
                )
              )}
            </View>
            <Text style={styles.drawerSubtitle}>
              현재 {Math.max(users.length, 1)}명이 참여 중입니다
            </Text>
          </View>

          {/* 2. 참여자 리스트 */}
          <View style={{ flex: 1, paddingHorizontal: 1, marginTop: 8 }}>
            {users
              // 방장(isHost=true)을 맨 위로 올리는 정렬 (옵션)
              // .sort((a, b) => (a.isHost === b.isHost ? 0 : a.isHost ? -1 : 1))
              .map((u, index) => (
                <View key={u.id} style={styles.userCard}>
                  <View style={styles.userCardRow}>
                    <View style={styles.userCardMain}>
                      <Text style={styles.userCardId}>{u.studentId}</Text>

                      <View style={styles.userCardNameRow}>
                        <Text style={styles.userCardName}>{u.name}</Text>

                        {index === 0 && (
                          <Image
                            source={require("../assets/images/crown_icon.png")}
                            style={{ width: 20, height: 20, marginLeft: 6 }}
                            resizeMode="contain"
                          />
                        )}
                      </View>

                      <Text style={styles.joinTime}>입장 시간: {u.time}</Text>
                    </View>

                    <View style={styles.userCardRightColumn}>
                      <View
                        style={[
                          styles.statusBadge,
                          u.status === "대기중"
                            ? { backgroundColor: "#F0F0F0" }
                            : { backgroundColor: "#2A3F96" },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            u.status === "대기중"
                              ? { color: "#888" }
                              : { color: "white" },
                          ]}
                        >
                          {u.status}
                        </Text>
                      </View>

                      {amIPayer && !isArrivalConfirmed && !u.isHost && (
                        <TouchableOpacity
                          style={styles.kickButton}
                          onPress={() => handleKickParticipantPress(u)}
                        >
                          <Text style={styles.kickButtonText}>강제 퇴장</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </View>
              ))}
          </View>

          <View style={styles.menuFooter}>
            <Text style={styles.footerTitle}>※안내사항</Text>
            <Text style={styles.footerText}>1. 출발시간 이후 퇴장 불가</Text>
            <Text style={styles.footerText}>2. 최대 4명까지 참여 가능</Text>
            <Text style={styles.footerText}>3. 결제는 1인이 진행합니다</Text>
          </View>
        </Animated.View>

        {/* 3. [방장] 금액 입력 */}
        <AnimatedModal
          visible={isPaymentInputVisible}
          onClose={() => setPaymentInputVisible(false)}
        >
          <ModalShield dismissKeyboard fill={false}>
            <View style={styles.modalContainer}>
              <Text style={styles.modalTitle}>최종 결제 금액 입력</Text>
              <Text style={styles.modalSubtitle}>
                결제하신 택시 요금을 입력해주세요.
              </Text>

              <View style={styles.section}>
                <Text style={styles.label}>결제 금액</Text>
                <View style={styles.inputBox}>
                  <TextInput
                    style={styles.textInput}
                    placeholder="예: 12000"
                    placeholderTextColor="#717182"
                    keyboardType="numeric"
                    value={price}
                    multiline={false}
                    scrollEnabled={false}
                    textAlignVertical="center"
                    onChangeText={(t) => {
                      setPrice(t.replace(/[^0-9,]/g, ""));
                      setPriceError("");
                    }}
                  />
                </View>
                {priceError ? (
                  <Text style={styles.errorText}>{priceError}</Text>
                ) : null}
              </View>

              <View style={styles.yellowBox}>
                <Text style={styles.yellowTitle}>입금 받을 계좌</Text>
                <Text style={styles.yellowText}>
                  {hostUser?.bank && hostUser?.accountNumber
                    ? `${hostUser.bank} ${hostUser.accountNumber}`
                    : "등록된 계좌가 없습니다. 설정에서 계좌를 등록해주세요."}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.confirmButton}
                onPress={handlePaymentSubmit}
              >
                <Text style={styles.confirmButtonText}>확인</Text>
              </TouchableOpacity>
            </View>
          </ModalShield>
        </AnimatedModal>

        {/* 4. [방장] 체크리스트 */}
        <AnimatedModal
          visible={isCheckListVisible && !selectedImage}
          onClose={() => {
            setCheckListVisible(false);
            setPendingDepositConfirmIds(new Set());
            setChecklistError("");
          }}
        >
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>최종 결제 금액 입금 확인</Text>
            <Text style={styles.modalSubtitle}>
              이미지를 통해 각 동승자의 입금 확인 후, 하단 '확인'을 눌러 정산을
              완료해 주세요.
            </Text>
            <ScrollView
              style={{ width: "100%", maxHeight: 200, marginBottom: 20 }}
            >
              {users
                .filter((u) => !u.isHost)
                .map((u) => (
                  <View key={u.id} style={styles.checkListItem}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        flex: 1,
                      }}
                    >
                      <Text style={styles.checkName}>{u.name}</Text>
                      <Text style={styles.checkId}>{u.studentId}</Text>
                      <TouchableOpacity
                        style={{ padding: 4, marginLeft: 6 }}
                        onPress={() => {
                          if (u.paydoneImage) setSelectedImage(u.paydoneImage);
                          else
                            showCustomAlert(
                              "알림",
                              "아직 업로드된 입금 내역이 없습니다.",
                            );
                        }}
                      >
                        <Image
                          source={require("../assets/images/gallery_icon.png")}
                          style={{
                            width: 20,
                            height: 20,
                            marginRight: 10,
                            tintColor: u.paydoneImage ? "#2A3F96" : "#9f9b9bff",
                          }}
                          resizeMode="contain"
                        />
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.checkButton,
                        isDepositCheckMarked(u)
                          ? styles.checkBtnActive
                          : styles.checkBtnInactive,
                        u.isPaid && { opacity: 0.7 },
                      ]}
                      onPress={() => requestDepositConfirmMark(u)}
                      disabled={u.isPaid}
                    >
                      <Text
                        style={[
                          styles.checkBtnText,
                          isDepositCheckMarked(u)
                            ? { color: "white" }
                            : { color: "#0A0A0A" },
                        ]}
                      >
                        입금 확인
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
            </ScrollView>
            {checklistError ? (
              <Text
                style={[
                  styles.errorText,
                  { marginBottom: 10, textAlign: "center" },
                ]}
              >
                {checklistError}
              </Text>
            ) : null}
            <TouchableOpacity
              style={styles.confirmButton}
              onPress={() => {
                void handleCheckListSubmit();
              }}
            >
              <Text style={styles.confirmButtonText}>확인</Text>
            </TouchableOpacity>
          </View>
        </AnimatedModal>

        {/* 5. [참여자] 업로드 */}
        <AnimatedModal
          visible={isUploadModalVisible}
          onClose={() => setUploadModalVisible(false)}
        >
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>최종 결제 금액 입금 확인</Text>
            <Text style={styles.modalSubtitle}>
              입금 완료 후 화면을 캡처해 업로드 해주세요.
            </Text>
            {/* --- 로직 변수 계산 --- */}
            {(() => {
              const myParticipant = users.find((u) => u.userId === myUserId);
              const hasExisting = !!myParticipant?.paydoneImage; // 기존에 올린 게 있나?
              const isNewSelected = !!uploadedImage; // 방금 새로 골랐나?

              // 화면에 보여줄 이미지 결정 (새거 우선, 없으면 기존거)
              const displayImage = isNewSelected
                ? { uri: uploadedImage }
                : myParticipant?.paydoneImage
                  ? { uri: myParticipant.paydoneImage }
                  : null;

              // 버튼 텍스트 & 기능 결정
              let btnText = "업로드";
              let btnAction = handleUploadSubmit;

              if (isNewSelected) {
                // 1. 새 사진을 골랐으면 -> "완료" 버튼 (저장)
                btnText = hasExisting ? "수정 완료" : "업로드";
                btnAction = handleUploadSubmit;
              } else if (hasExisting) {
                // 2. 기존 사진만 있고, 새거 안 골랐으면 -> "수정하기" 버튼 (갤러리 오픈)
                btnText = "이미지 수정하기";
                btnAction = pickImage; // 버튼 누르면 갤러리 열림
              }
              // 3. 아무것도 없으면 -> "업로드" 버튼 (누르면 에러 메시지)

              return (
                <>
                  {/* 이미지 업로드 영역 */}
                  <TouchableOpacity
                    style={styles.uploadBox}
                    onPress={pickImage} // 박스 눌러도 갤러리 열림
                  >
                    {displayImage ? (
                      <Image
                        source={displayImage}
                        style={{
                          width: "100%",
                          height: "100%",
                          borderRadius: 8,
                        }}
                        resizeMode="cover"
                      />
                    ) : (
                      <>
                        <Ionicons name="image-outline" size={40} color="#ccc" />
                        <Text
                          style={{ fontSize: 12, color: "#aaa", marginTop: 8 }}
                        >
                          터치하여 갤러리 열기
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>

                  {uploadError ? (
                    <Text
                      style={[
                        styles.errorText,
                        { marginBottom: 10, textAlign: "center" },
                      ]}
                    >
                      {uploadError}
                    </Text>
                  ) : null}

                  {/* 액션 버튼 (상황에 따라 기능 변신) */}
                  <TouchableOpacity
                    style={[
                      styles.confirmButton,
                      isUploading && { opacity: 0.6 },
                    ]}
                    onPress={() => {
                      if (isUploading) {
                        return;
                      }
                      void btnAction();
                    }}
                    disabled={isUploading}
                  >
                    {isUploading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.confirmButtonText}>{btnText}</Text>
                    )}
                  </TouchableOpacity>
                </>
              );
            })()}
          </View>
        </AnimatedModal>

        {/* 6. [공통] 대기/완료 팝업 */}
        <AnimatedModal
          visible={isWaitingConfirmModalVisible}
          onClose={() => setWaitingConfirmModalVisible(false)}
        >
          <View style={[styles.modalContainer, { paddingVertical: 20 }]}>
            <Text style={styles.modalTitle}>최종 결제 금액 입금 확인</Text>
            <View style={{ marginVertical: 12, alignItems: "center" }}>
              <Text style={[styles.modalContent, { marginBottom: 4 }]}>
                최종 결제자의 확인이 완료될 때까지
              </Text>
              <Text style={styles.modalContent}>잠시만 기다려주세요</Text>
            </View>
            <TouchableOpacity
              style={styles.confirmButton}
              onPress={() => setWaitingConfirmModalVisible(false)}
            >
              <Text style={styles.confirmButtonText}>확인</Text>
            </TouchableOpacity>
          </View>
        </AnimatedModal>

        <AnimatedModal
          visible={isCompleteModalVisible}
          onClose={() => setCompleteModalVisible(false)}
        >
          <View style={[styles.modalContainer, { paddingVertical: 20 }]}>
            <Text style={styles.modalTitle}>최종 결제 금액 입금 확인</Text>
            <View style={{ marginVertical: 12, alignItems: "center" }}>
              <Text style={styles.modalContentText}>
                입금이 확인되었습니다.
              </Text>
              <Text style={styles.modalContentText}>
                채팅방에서 퇴장하실 수 있습니다.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.confirmButton}
              onPress={() => setCompleteModalVisible(false)}
            >
              <Text style={styles.confirmButtonText}>확인</Text>
            </TouchableOpacity>
          </View>
        </AnimatedModal>

        {/* 8. [예외] 2시간 경과 강제 종료 및 미입금자 리스트 */}
        <AnimatedModal
          visible={isForceExitVisible}
          onClose={() => {}}
          closeOnBackdrop={false}
        >
          <View style={styles.modalContainer}>
            {unpaidUsers.length > 0 ? (
              // Case A: 경고 엔딩 (미입금자 존재)
              <>
                <Ionicons
                  name="alert-circle"
                  size={48}
                  color="#FF2121"
                  style={{ marginBottom: 10 }}
                />
                <Text style={[styles.modalTitle, { color: "#FF2121" }]}>
                  정산 시간 초과 (2시간)
                </Text>
                <Text style={styles.modalSubtitle}>
                  정산 시간이 초과되어 채팅방이 종료됩니다.{"\n"}
                  <Text style={{ fontWeight: "bold" }}>미정산 인원</Text>에게는
                  푸시 알림이 발송되었습니다.
                </Text>

                {/* 미입금자 리스트 표시 */}
                <View
                  style={{
                    width: "100%",
                    backgroundColor: "#FFF2F2",
                    padding: 15,
                    borderRadius: 8,
                    marginBottom: 20,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: "bold",
                      color: "#FF2121",
                      marginBottom: 8,
                    }}
                  >
                    🚨 미입금자 명단
                  </Text>
                  {unpaidUsers.map((u) => (
                    <Text key={u.id} style={{ fontSize: 14, color: "#333" }}>
                      • {u.name} ({u.studentId})
                    </Text>
                  ))}
                </View>

                <TouchableOpacity
                  style={[styles.confirmButton, { backgroundColor: "#FF2121" }]}
                  onPress={() => {
                    void exitAfterSettlementDeadlineModal(true);
                  }}
                >
                  <Text style={styles.confirmButtonText}>확인 및 홈으로</Text>
                </TouchableOpacity>
              </>
            ) : (
              // Case B: 전원 정산 완료
              <>
                <Ionicons
                  name="checkmark-circle"
                  size={48}
                  color="#2A3F96"
                  style={{ marginBottom: 10 }}
                />
                <Text style={[styles.modalTitle, { color: "#2A3F96" }]}>
                  정산 완료 및 종료
                </Text>
                <Text style={styles.modalSubtitle}>
                  모든 인원의 정산이 완료되었습니다.{"\n"}
                  이용해 주셔서 감사합니다!
                </Text>

                <TouchableOpacity
                  style={[styles.confirmButton, { backgroundColor: "#2A3F96" }]}
                  onPress={() => {
                    void exitAfterSettlementDeadlineModal(false);
                  }}
                >
                  <Text style={styles.confirmButtonText}>홈으로 돌아가기</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </AnimatedModal>

        {/* 9. Alert 대체용 공용 모달 */}
        <AnimatedModal visible={alertConfig.visible} onClose={closeAlert}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>{alertConfig.title}</Text>
            <Text style={styles.modalContent}>{alertConfig.content}</Text>

            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                width: "100%",
              }}
            >
              {/* 취소 버튼 (옵션) */}
              {alertConfig.showCancel && (
                <TouchableOpacity
                  style={[
                    styles.confirmButton,
                    { backgroundColor: "#F3F3F5", marginRight: 8, flex: 1 },
                  ]}
                  onPress={alertConfig.onCancel}
                >
                  <Text style={[styles.confirmButtonText, { color: "#666" }]}>
                    취소
                  </Text>
                </TouchableOpacity>
              )}

              {/* 확인 버튼 */}
              <TouchableOpacity
                style={[
                  styles.confirmButton,
                  alertConfig.showCancel && { flex: 1 },
                ]}
                onPress={alertConfig.onConfirm}
              >
                <Text style={styles.confirmButtonText}>
                  {alertConfig.confirmText}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </AnimatedModal>

        {selectedImage && (
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "#000",
              zIndex: 9999,
              elevation: 9999,
              justifyContent: "center",
              alignItems: "center",
              paddingHorizontal: 12,
              paddingTop: insets.top + 8,
              paddingBottom: insets.bottom + 12,
            }}
          >
            <TouchableOpacity
              style={{
                position: "absolute",
                top: insets.top + 8,
                right: 16,
                zIndex: 10000,
                padding: 8,
              }}
              onPress={() => setSelectedImage(null)}
              accessibilityLabel="이미지 닫기"
            >
              <Ionicons name="close" size={36} color="white" />
            </TouchableOpacity>

            <Image
              source={{ uri: String(selectedImage) }}
              style={{
                width: width - 24,
                height: Math.max(120, height - insets.top - insets.bottom - 72),
                borderRadius: 8,
              }}
              resizeMode="contain"
              onError={(e) =>
                console.log("이미지 로드 실패:", e.nativeEvent.error)
              }
            />
          </View>
        )}
      </View>
    </>
  );
}

const screenWidth = Dimensions.get("window").width;

// ====================================================
// 6. 스타일 정의 (Styles)
// ====================================================
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "white" },

  // Header
  header: {
    backgroundColor: "#2A3F96",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: CHAT_LAYOUT.headerPaddingBottom,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  headerTitle: { color: "white", fontSize: 15, fontWeight: "500" },
  iconButton: { padding: 6 },

  // Chat Area
  chatContainer: { flex: 1, backgroundColor: "white" },
  scrollContent: { paddingTop: 16, paddingHorizontal: 17, paddingBottom: 0 },

  noticeBox: {
    backgroundColor: "#E5E5E5",
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginBottom: 16,
    alignSelf: "center",
    maxWidth: "90%",
  },
  accountNoticeAccountText: {
    color: "#1E2941",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
  },
  copyInlineText: {
    color: "#2A3F96",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  noticeText: {
    color: "#1E2941",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },

  // Messages
  systemMessagePill: {
    backgroundColor: "#E5E5E5",
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 12,
    alignSelf: "center",
    width: "55%",
  },
  systemMessageText: {
    color: "rgba(0, 0, 0, 0.60)",
    fontSize: 12,
    textAlign: "center",
  },

  leftMessageWrapper: {
    marginBottom: 16,
    alignSelf: "stretch",
    width: "100%",
    alignItems: "flex-start",
  },
  senderId: {
    color: "#1E2941",
    fontSize: 12,
    marginBottom: 4,
    marginLeft: 4,
    fontWeight: "600",
  },
  messageRow: { flexDirection: "row", alignItems: "flex-end", width: "100%" },
  leftBubble: {
    backgroundColor: "#F0F0F0",
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 14,
    marginRight: 3,
    maxWidth: "75%",
    alignSelf: "flex-start",
  },
  leftMessageText: { fontSize: 14, color: "rgba(0,0,0,0.9)", lineHeight: 20 },

  rightMessageWrapper: {
    marginBottom: 16,
    alignSelf: "stretch",
    width: "100%",
    alignItems: "flex-end",
  },
  senderIdRight: {
    color: "#1E2941",
    fontSize: 12,
    marginBottom: 4,
    marginRight: 4,
  },
  messageRowRight: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "flex-end",
    width: "100%",
  },
  rightBubble: {
    backgroundColor: "#ffeda3",
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 14,
    marginLeft: 3,
    maxWidth: "75%",
    alignSelf: "flex-end",
  },
  messageText: {
    fontSize: 14,
    color: "#1E2941",
    lineHeight: 20,
    flexShrink: 1,
    // 웹에서 긴 단어가 말풍선을 넘지 않도록 양쪽 말풍선 동일하게 줄바꿈
    ...(Platform.OS === "web"
      ? ({ overflowWrap: "break-word", wordBreak: "break-word" } as object)
      : null),
  },
  rightMessageText: { color: "rgba(0,0,0,0.9)", fontSize: 14, lineHeight: 20 },
  timeText: { color: "#828282", marginBottom: 0, fontSize: 11 },

  // Input Bar
  footerBar: {
    backgroundColor: "white",
    paddingTop: CHAT_LAYOUT.footerPaddingTop,
  },
  inputWrapper: {
    backgroundColor: "white",
    paddingHorizontal: CHAT_LAYOUT.inputHorizontalPadding,
    paddingTop: 12,
    paddingBottom: 8,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#1E2941",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: CHAT_LAYOUT.inputContainerPaddingVertical,
    backgroundColor: "white",
  },
  input: {
    flex: 1,
    color: "#333",
    fontSize: 16,
    lineHeight: 22,
    paddingVertical: 0,
    includeFontPadding: false,
    textAlignVertical: "center",
    // 웹: 수동 리사이즈 핸들 숨김 + 포커스 외곽선 제거
    ...(Platform.OS === "web"
      ? ({ resize: "none", outlineStyle: "none" } as object)
      : null),
  },
  cardIconBox: {
    marginRight: 8,
    justifyContent: "center",
    alignSelf: "center",
  },
  sendIconButton: {
    justifyContent: "center",
    alignSelf: "center",
    marginLeft: 4,
  },

  // Buttons
  actionButton: {
    width: "100%",
    height: 40,
    backgroundColor: "#2A3F96",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  actionButtonText: { color: "white", fontSize: 14, fontWeight: "600" },
  departButton: {
    width: "100%",
    height: 44,
    backgroundColor: "#2A3F96",
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  departButtonDisabled: {
    opacity: 0.7,
  },
  departButtonText: {
    color: "white",
    fontSize: 15,
    fontWeight: "700",
  },
  departReminderBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#FEF3C7",
    borderBottomWidth: 1,
    borderBottomColor: "#FCD34D",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  departReminderText: {
    flex: 1,
    color: "#92400E",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  soloStuckBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#FEE2E2",
    borderBottomWidth: 1,
    borderBottomColor: "#FECACA",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  soloStuckContent: {
    flex: 1,
  },
  soloStuckTitle: {
    color: "#991B1B",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 4,
  },
  soloStuckText: {
    color: "#B91C1C",
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },
  soloStuckButton: {
    alignSelf: "flex-start",
    backgroundColor: "#DC2626",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  soloStuckButtonText: {
    color: "white",
    fontSize: 13,
    fontWeight: "700",
  },
  disabledButton: {
    width: "100%",
    height: 40,
    backgroundColor: "#ccc",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  disabledButtonText: { color: "#666", fontSize: 14 },
  confirmButton: {
    width: "100%",
    backgroundColor: "#2A3F96",
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  confirmButtonText: { color: "white", fontSize: 14, fontWeight: "bold" },

  // Modals
  modalOverlay: {
    position: "absolute", // 웹 호환성 유지
    top: 0,
    left: 0,
    backgroundColor: "rgba(0, 0, 0, 0.50)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 999,
  },
  modalContainer: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 24,
    alignItems: "center",
    width: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1E2941",
    marginBottom: 8,
    textAlign: "center",
  },
  modalSubtitle: {
    fontSize: 14,
    color: "rgba(0,0,0,0.7)",
    textAlign: "center",
    marginBottom: 16,
    lineHeight: 21,
  },
  modalContent: {
    fontSize: 15,
    color: "#666",
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 21,
  },
  modalContentText: {
    fontSize: 16,
    color: "#333",
    textAlign: "center",
    marginBottom: 4,
  },

  // Forms
  section: { width: "100%", marginBottom: 16 },
  label: { fontSize: 14, fontWeight: "800", color: "#0A0A0A", marginBottom: 8 },
  inputBox: {
    width: "100%",
    backgroundColor: "#F3F3F5",
    borderRadius: 8,
    paddingHorizontal: 12,
    justifyContent: "center",
    minHeight: 44,
  },
  textInput: {
    fontSize: 16,
    color: "#717182",
    height: 36,
    paddingVertical: 0,
    includeFontPadding: false,
    lineHeight: 20,
  },
  errorText: {
    color: "#FF2121",
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
    fontWeight: "500",
  },

  // Segments
  segmentContainer: {
    flexDirection: "row",
    width: "100%",
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#CDCDCD",
    overflow: "hidden",
    backgroundColor: "white",
  },
  segmentButton: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    borderRightWidth: 1,
    borderColor: "#CDCDCD",
  },
  segmentButtonSelected: { backgroundColor: "#2A3F96" },
  segmentUnselected: { backgroundColor: "white" },
  segmentText: { fontSize: 15, fontWeight: "500" },

  // Yellow Box
  yellowBox: {
    width: "100%",
    backgroundColor: "#FFF2CA",
    borderRadius: 8,
    padding: 16,
    marginBottom: 20,
  },
  yellowTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "rgba(0,0,0,0.6)",
    marginBottom: 4,
  },
  yellowText: {
    fontSize: 16,
    fontWeight: "400",
    color: "#1E2941",
    marginBottom: 2,
  },

  // Checklist
  checkListItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F3F3F5",
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
    width: "100%",
  },
  checkName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0A0A0A",
    marginRight: 6,
  },
  checkId: { fontSize: 14, fontWeight: "700", color: "#0A0A0A" },
  checkButton: {
    paddingVertical: 5,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  checkBtnInactive: { borderColor: "#CDCDCD", backgroundColor: "transparent" },
  checkBtnActive: { borderColor: "#2A3F96", backgroundColor: "#2A3F96" },
  checkBtnText: { fontSize: 12, fontWeight: "400" },

  // Upload
  uploadBox: {
    width: "90%",
    aspectRatio: 1,
    backgroundColor: "#F3F3F5",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },

  // Drawer
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    zIndex: 1,
  },
  drawer: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: "80%",
    backgroundColor: "#F5F6F8",
    zIndex: 2,
    paddingHorizontal: 17,
  },
  drawerHeader: { marginTop: 30, marginBottom: 15 },
  drawerTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#1E2941",
    marginLeft: 8,
  },
  drawerSubtitle: { fontSize: 15, color: "rgba(0,0,0,0.6)", marginTop: 4 },
  closeButton: { position: "absolute", right: 1, top: -40 },
  userCard: {
    backgroundColor: "white",
    borderRadius: 15,
    padding: 15,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: "#f5f5f5",
  },
  userCardRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  userCardMain: {
    flex: 1,
    paddingRight: 10,
  },
  userCardNameRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
  },
  userCardRightColumn: {
    alignItems: "flex-end",
  },
  userCardId: { fontSize: 16, fontWeight: "600", color: "#1E2941" },
  userCardName: { fontSize: 16, color: "#555", marginTop: 4 },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  statusText: { fontSize: 14, fontWeight: "600" },
  joinTime: { fontSize: 14, color: "#888", marginTop: 12, fontWeight: "400" },
  kickButton: {
    marginTop: 30,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: "#FFEDED",
  },
  kickButtonText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#FF2121",
  },
  menuFooter: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "#ddd",
    marginBottom: 40,
  },
  footerTitle: {
    fontSize: 16,
    color: "#555",
    marginBottom: 8,
    fontWeight: "700",
  },
  footerText: { fontSize: 16, color: "#666", lineHeight: 22, marginBottom: 2 },
  headerLeaveButton: {
    backgroundColor: "rgba(0, 0, 0, 0.10)",
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 10,
  },
  headerLeaveText: {
    color: "rgba(0, 0, 0, 0.60)",
    fontSize: 16,
    fontWeight: "400",
    lineHeight: 24,
  },
});
