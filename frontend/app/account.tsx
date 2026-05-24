import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput as RNTextInput,
  TouchableOpacity,
  Alert,
  Dimensions,
  KeyboardAvoidingView,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  ActivityIndicator,
  BackHandler,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { DismissKeyboard, ModalShield } from "@/components/DismissKeyboard";
import { BottomNextButton } from "@/components/BottomNextButton";
import { useKeyboardFooterOffset } from "@/hooks/useKeyboardFooterOffset";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "@/lib/api";
import { matchBankId, parseBankAccount } from "@/lib/bank-account";
import {
  clearSignupDraft,
  loadSignupDraft,
} from "@/lib/signup-draft";
import { API_BASE_URL } from "@/constants/api";

const { height } = Dimensions.get("window");

// --- 데이터: 은행 목록 ---
// 실제 로고 이미지가 없으므로 브랜드 컬러와 텍스트로 대체합니다.
const BANK_LIST = [
  { id: "nh", name: "NH농협", color: "#00AC00", short: "NH" },
  { id: "ibk", name: "IBK기업", color: "#164D9B", short: "IBK" },
  {
    id: "kb",
    name: "KB국민",
    color: "#FFBC00",
    textColor: "#574836",
    short: "KB",
  },
  { id: "woori", name: "우리", color: "#0067AC", short: "우리" },
  { id: "toss", name: "토스뱅크", color: "#3182F6", short: "토스" },
  {
    id: "kakao",
    name: "카카오뱅크",
    color: "#FEE500",
    textColor: "#3C1E1E",
    short: "카카오",
  },
  { id: "hana", name: "하나", color: "#008485", short: "하나" },
  { id: "shinhan", name: "신한", color: "#2B5AC9", short: "신한" },
  { id: "saemaul", name: "새마을", color: "#005BA5", short: "새마을" },
  { id: "shinhyeop", name: "신협", color: "#3E3E3E", short: "신협" },
  { id: "post", name: "우체국", color: "#EB3D2F", short: "우체국" },
  { id: "etc", name: "기타 시중은행", color: "#9E9E9E", short: "..." },
];

// --- 컴포넌트: 안내 메시지 ---
const InfoText: React.FC<{
  message: string | null;
  type: "error" | "helper";
}> = ({ message, type }) => {
  if (!message) return null;
  return (
    <Text style={type === "error" ? styles.errorText : styles.helperText}>
      {message}
    </Text>
  );
};

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const { token, login } = useAuth();
  const params = useLocalSearchParams();
  const fromSignupParam = (() => {
    const raw = params.fromSignup;
    const value = Array.isArray(raw) ? raw[0] : raw;
    return String(value ?? "") === "1";
  })();
  const [isSignupFlow, setIsSignupFlow] = useState(fromSignupParam);
  const keyboardFooterOffset = useKeyboardFooterOffset(insets.bottom);
  // Refs
  const accountNumberRef = useRef<RNTextInput>(null);

  // States
  const [accountNumber, setAccountNumber] = useState("");
  const [selectedBank, setSelectedBank] = useState<{
    id: string;
    name: string;
  } | null>(null);

  // UI States
  const [isBankModalVisible, setBankModalVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(!fromSignupParam);
  const [isSignupDraftReady, setIsSignupDraftReady] = useState(!fromSignupParam);

  // Errors
  const [accountError, setAccountError] = useState<string | null>(null);

  useEffect(() => {
    if (fromSignupParam) {
      setIsSignupFlow(true);
    }
  }, [fromSignupParam]);

  useEffect(() => {
    if (token && !fromSignupParam) {
      setIsSignupDraftReady(true);
      return;
    }

    let cancelled = false;
    void (async () => {
      const draft = await loadSignupDraft();
      if (cancelled) return;

      if (draft) {
        setIsSignupFlow(true);
        setIsSignupDraftReady(true);
        return;
      }

      if (fromSignupParam && !token) {
        router.replace("/register");
        return;
      }

      setIsSignupDraftReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [fromSignupParam, token]);

  useEffect(() => {
    if (!token || isSignupFlow) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await apiClient.get("users/profile/", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (cancelled) return;

        const { bank, accountNumber: savedAccount } = parseBankAccount(
          res.data.bank_account,
        );
        if (savedAccount) setAccountNumber(savedAccount);
        if (bank) {
          const bankId = matchBankId(bank, BANK_LIST);
          if (bankId) {
            const matched = BANK_LIST.find((b) => b.id === bankId);
            if (matched) setSelectedBank(matched);
          } else {
            setSelectedBank({ id: "custom", name: bank });
          }
        }
      } catch (error) {
        console.warn("[account] 기존 계좌 정보 로드 실패:", error);
      } finally {
        if (!cancelled) setIsLoadingProfile(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, isSignupFlow]);

  // Focus Effect
  useEffect(() => {
    // 화면 진입 시 계좌번호 입력창에 포커스
    setTimeout(() => {
      accountNumberRef.current?.focus();
    }, 100);
  }, []);

  // BackHandler (선택사항: 뒤로가기 시 앱 종료 방지 로직 필요하면 추가)
  useEffect(() => {
    const backAction = () => {
      if (isBankModalVisible) {
        setBankModalVisible(false);
        return true;
      }
      if (router.canGoBack()) {
        router.back();
        return true;
      }
      return false;
    };
    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction
    );
    return () => backHandler.remove();
  }, [isBankModalVisible]);

  // --- Actions ---

  const handleBankSelect = (bank: (typeof BANK_LIST)[0]) => {
    setSelectedBank({ id: bank.id, name: bank.name });
    setBankModalVisible(false);
    if (accountError) setAccountError(null);
    // 은행 선택 후 계좌번호로 포커스 이동 (사용자 경험 향상)
    setTimeout(() => accountNumberRef.current?.focus(), 300);
  };

  const handleNextPress = async () => {
    setAccountError(null);
    Keyboard.dismiss();

    let hasError = false;

    if (!selectedBank) {
      // 은행을 먼저 선택하지 않은 경우, 계좌번호 에러보다는 은행 선택 유도
      setAccountError("※ 은행을 선택해주세요.");
      hasError = true;
    }

    if (!accountNumber) {
      setAccountError("※ 계좌번호를 입력해주세요.");
      hasError = true;
    } else if (accountNumber.length < 10) {
      setAccountError("※ 계좌번호를 다시 확인해주세요.");
      hasError = true;
    }

    if (hasError) return;

    setIsLoading(true);
    try {
      let authToken = token;

      if (isSignupFlow && !authToken) {
        const draft = await loadSignupDraft();
        if (!draft) {
          Alert.alert(
            "알림",
            "회원가입 정보가 없습니다. 처음부터 다시 진행해주세요.",
            [{ text: "확인", onPress: () => router.replace("/register") }],
          );
          return;
        }

        const signupRes = await fetch(`${API_BASE_URL}/users/signup/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: draft.email,
            password: draft.password,
            password_confirm: draft.passwordConfirm,
            nickname: draft.nickname,
          }),
        });
        const signupData = await signupRes.json().catch(() => ({}));

        if (!signupRes.ok) {
          const errMsg =
            signupData.nickname?.[0] ||
            signupData.email?.[0] ||
            signupData.password?.[0] ||
            signupData.error ||
            signupData.detail ||
            "회원가입에 실패했습니다.";
          setAccountError(`※ ${errMsg}`);
          return;
        }

        const loginResult = await login(draft.email, draft.password, true);
        if (!loginResult.success) {
          Alert.alert(
            "회원가입 완료",
            "계좌 등록을 위해 다시 로그인해주세요.",
            [{ text: "확인", onPress: () => router.replace("/login") }],
          );
          return;
        }

        authToken = loginResult.accessToken ?? null;
        await clearSignupDraft();
      }

      if (!authToken) {
        Alert.alert(
          "알림",
          isSignupFlow
            ? "로그인 정보가 없습니다. 다시 로그인해주세요."
            : "로그인이 필요합니다.",
          [{ text: "확인", onPress: () => router.replace("/login") }],
        );
        return;
      }

      await apiClient.patch(
        "users/settings/account/",
        {
          bank_name: selectedBank!.name,
          account_number: accountNumber,
        },
        { headers: { Authorization: `Bearer ${authToken}` } },
      );

      if (isSignupFlow) {
        router.replace("/registerSuccess");
      } else if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/(tabs)/settings");
      }
    } catch (error: any) {
      const errMsg =
        error.response?.data?.error ||
        error.response?.data?.detail ||
        "계좌 정보 저장에 실패했습니다.";
      setAccountError(`※ ${errMsg}`);
    } finally {
      setIsLoading(false);
    }
  };

  // --- Render Helpers ---

  // 공통 입력 필드 렌더러
  const renderInput = (
    label: string,
    value: string,
    placeholder: string,
    onChangeText?: (text: string) => void,
    ref?: React.RefObject<RNTextInput | null>,
    editable: boolean = true,
    keyboardType: any = "default",
    onPress?: () => void, // 입력창 클릭 시 동작 (은행 선택용)
    rightElement?: React.ReactNode
  ) => (
    <Pressable
      style={[styles.inputWrapper, !editable && styles.disabledInput]}
      onPress={onPress} // Pressable로 감싸서 클릭 영역 확보
      disabled={!onPress} // onPress가 없으면 터치 무시
    >
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={styles.inputInnerContainer}>
        <RNTextInput
          ref={ref}
          style={[styles.textInput, !editable && { color: "#090A0A" }]} // editable false여도 검은색 유지
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#C4C4C4"
          keyboardType={keyboardType}
          editable={editable && !onPress} // onPress가 있으면 직접 입력 방지
          autoCapitalize="none"
          // pointerEvents를 onPress가 있을 때는 'none'으로 하여 부모 Pressable이 이벤트를 받게 함
          pointerEvents={onPress ? "none" : "auto"}
        />
        {rightElement}
      </View>
    </Pressable>
  );

  if (isSignupFlow && !isSignupDraftReady) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#2A3F96" />
          </View>
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
        <DismissKeyboard>
          <KeyboardAvoidingView style={styles.contentContainer}>
            <ModalShield dismissKeyboard>
              <View style={styles.innerContainer}>
                <ScrollView
                  style={styles.scrollFlex}
                  contentContainerStyle={styles.scrollContent}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                <Text style={styles.title}>
                  {isSignupFlow ? "계좌 정보 등록" : "계좌 정보 입력"}
                </Text>
                {isSignupFlow ? (
                  <Text style={styles.subtitle}>
                    정산을 위해 계좌 정보를 등록해주세요.
                  </Text>
                ) : null}

                <View style={styles.formContainer}>
                  {/* 1. 계좌번호 입력 */}
                  {renderInput(
                    "계좌번호 입력",
                    accountNumber,
                    "계좌번호 입력",
                    (text) => {
                      // 숫자만 입력받기
                      setAccountNumber(text.replace(/[^0-9]/g, ""));
                      if (accountError) setAccountError(null);
                    },
                    accountNumberRef,
                    true,
                    "number-pad"
                  )}

                  {/* 에러 메시지는 계좌번호 아래에 표시 */}
                  <InfoText message={accountError} type="error" />

                  <View style={styles.inputGap} />

                  {/* 2. 은행 선택 (클릭 시 모달 오픈) */}
                  {renderInput(
                    "은행 선택",
                    selectedBank ? selectedBank.name : "",
                    "은행 선택",
                    undefined,
                    undefined,
                    true, // UI 상으로는 활성화된 것처럼 보임
                    "default",
                    () => {
                      Keyboard.dismiss();
                      setBankModalVisible(true);
                    },
                    <Ionicons name="chevron-down" size={20} color="#C4C4C4" />
                  )}
                </View>
                </ScrollView>

                <BottomNextButton
                  label={isSignupFlow ? "등록 완료" : "다음"}
                  onPress={handleNextPress}
                  bottomInset={insets.bottom}
                  keyboardOffset={keyboardFooterOffset}
                  loading={isLoading}
                />
              </View>
            </ModalShield>
          </KeyboardAvoidingView>
        </DismissKeyboard>

        {/* --- [Account 3] 은행 선택 모달 (Bottom Sheet 스타일) --- */}
        <Modal
          visible={isBankModalVisible}
          transparent={true}
          animationType="fade" // 배경은 fade, 내용은 slide(직접구현) or layout animation
          onRequestClose={() => setBankModalVisible(false)}
        >
          {/* 배경을 누르면 닫힘 */}
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setBankModalVisible(false)}
          >
            {/* 내부 콘텐츠 (터치 이벤트 전파 방지) */}
            <Pressable
              style={[styles.modalContent]}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>은행을 선택해주세요</Text>
                {/* 닫기 바 (디자인 요소) */}
                <View style={styles.dragIndicator} />
              </View>

              <View style={styles.bankGrid}>
                {BANK_LIST.map((bank) => (
                  <TouchableOpacity
                    key={bank.id}
                    style={styles.bankItem}
                    onPress={() => handleBankSelect(bank)}
                    activeOpacity={0.7}
                  >
                    {/* 은행 아이콘 대용 (원형 배경 + 텍스트) */}
                    <View
                      style={[styles.bankIcon, { backgroundColor: bank.color }]}
                    >
                      {/* 로고 대신 텍스트로 표현 */}
                      <Text
                        style={[
                          styles.bankIconText,
                          { color: bank.textColor || "white" },
                        ]}
                      >
                        {bank.short}
                      </Text>
                    </View>
                    <Text style={styles.bankName}>{bank.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "white",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  contentContainer: {
    flex: 1,
  },
  innerContainer: {
    flex: 1,
    flexDirection: "column",
  },
  scrollFlex: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 24,
  },
  title: {
    fontSize: 24,
    fontFamily: "Inter",
    fontWeight: "bold",
    color: "#090A0A",
    marginLeft: 30,
    marginTop: 30,
    marginBottom: 40,
  },
  subtitle: {
    fontSize: 14,
    color: "#969696",
    marginLeft: 30,
    marginTop: -28,
    marginBottom: 28,
  },
  formContainer: {
    alignItems: "center",
  },
  // 입력창 스타일 (RegisterScreen과 동일)
  inputWrapper: {
    width: "85%",
    maxWidth: 400,
    height: 55,
    backgroundColor: "#F2F2F2", // Account 디자인의 배경색 (#F2F2F2)
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#B3B3B3",
    justifyContent: "center",
    paddingHorizontal: 15,
  },
  disabledInput: {
    backgroundColor: "#F2F2F2", // Disabled 상태도 동일하게 처리
  },
  inputInnerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 15,
  },
  inputLabel: {
    position: "absolute",
    top: 8,
    left: 15,
    color: "#969696",
    fontSize: 12,
    fontFamily: "Inter",
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: "#090A0A",
    paddingVertical: 0,
    height: 24,
  },
  inputGap: {
    height: 12,
  },
  errorText: {
    width: "85%",
    maxWidth: 400,
    marginTop: 4,
    paddingLeft: 5,
    color: "#FF1919",
    fontSize: 9,
    fontFamily: "Inter",
    fontWeight: "400",
  },
  helperText: {
    width: "85%",
    maxWidth: 400,
    marginTop: 4,
    paddingLeft: 5,
    color: "black",
    fontSize: 9,
    fontFamily: "Inter",
  },

  // --- Modal Styles (Bottom Sheet) ---
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)", // 반투명 검정 배경
    justifyContent: "flex-end", // 바닥 정렬
  },
  modalContent: {
    width: "100%",
    backgroundColor: "white",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    maxHeight: height * 0.7, // 화면 높이의 70%까지만 차지
  },
  modalHeader: {
    alignItems: "flex-start",
    marginBottom: 20,
    position: "relative",
    width: "100%",
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#090A0A",
    marginLeft: 10,
  },
  dragIndicator: {
    // 디자인 시안에는 없지만 UX상 있으면 좋은 핸들 바 (선택사항)
    position: "absolute",
    top: -10,
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E0E0E0",
  },
  // 은행 그리드 스타일
  bankGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between", // 아이템 간 균등 배치
  },
  bankItem: {
    width: "31%", // 3열 배치 (여백 포함)
    aspectRatio: 1, // 정사각형
    backgroundColor: "#F8F8F8", // 연한 회색 박스
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  bankIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  bankIconText: {
    fontSize: 10,
    fontWeight: "bold",
  },
  bankName: {
    fontSize: 12,
    color: "#333333",
    fontWeight: "500",
  },
});
