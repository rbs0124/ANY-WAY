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
  Platform,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { DismissKeyboard, ModalShield } from "@/components/DismissKeyboard";
import { BottomNextButton } from "@/components/BottomNextButton";
import { useKeyboardFooterOffset } from "@/hooks/useKeyboardFooterOffset";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "@/lib/api";
import { matchBankId, parseBankAccount } from "@/lib/bank-account";
import { clearSignupDraft, loadSignupDraft } from "@/lib/signup-draft";
import { API_BASE_URL } from "@/constants/api";
import {
  APP_FONT_FAMILY,
  TEXT_INPUT_OUTLINE_RESET,
} from "@/constants/typography";

const { height } = Dimensions.get("window");

const BANK_MODAL_SHEET_MAX_HEIGHT = height * 0.75;

/** DB 매칭용 별칭 포함 (표시명은 시중은행 공식명 기준) */
type BankOption = {
  id: string;
  name: string;
  aliases?: string[];
};

const BANK_LIST: BankOption[] = [
  { id: "kakao", name: "카카오뱅크" },
  { id: "kb", name: "KB국민은행", aliases: ["KB국민", "국민은행"] },
  { id: "shinhan", name: "신한은행", aliases: ["신한"] },
  { id: "woori", name: "우리은행", aliases: ["우리"] },
  { id: "nh", name: "NH농협은행", aliases: ["NH농협", "농협은행"] },
  { id: "hana", name: "하나은행", aliases: ["하나"] },
  { id: "toss", name: "토스뱅크" },
  { id: "ibk", name: "IBK기업은행", aliases: ["IBK기업", "기업은행"] },
  { id: "kbank", name: "케이뱅크" },
  { id: "sc", name: "SC제일은행", aliases: ["SC제일"] },
  { id: "citi", name: "한국씨티은행", aliases: ["씨티은행"] },
  { id: "kdb", name: "KDB산업은행", aliases: ["산업은행"] },
  { id: "suhyup", name: "수협은행", aliases: ["수협"] },
  { id: "busan", name: "부산은행" },
  { id: "daegu", name: "iM뱅크", aliases: ["대구은행"] },
  { id: "gwangju", name: "광주은행" },
  { id: "jeonbuk", name: "전북은행" },
  { id: "gyeongnam", name: "경남은행" },
  { id: "jeju", name: "제주은행" },
  { id: "saemaul", name: "새마을금고", aliases: ["새마을"] },
  { id: "shinhyeop", name: "신협" },
  { id: "post", name: "우체국" },
  { id: "sanrim", name: "산림조합" },
];

type AccountFeedbackAlert = {
  title: string;
  message: string;
  onConfirm?: () => void;
};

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
  const { height: windowHeight } = useWindowDimensions();
  const { token } = useAuth();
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
  const [showCustomBankInput, setShowCustomBankInput] = useState(false);
  const [customBankDraft, setCustomBankDraft] = useState("");
  const customBankInputRef = useRef<RNTextInput>(null);
  const isBankModalKeyboardActive =
    showCustomBankInput && keyboardFooterOffset > 0;
  const bankModalHeight = isBankModalKeyboardActive
    ? Math.min(BANK_MODAL_SHEET_MAX_HEIGHT, windowHeight - 24)
    : BANK_MODAL_SHEET_MAX_HEIGHT;
  const mainKeyboardOffset = isBankModalVisible ? 0 : keyboardFooterOffset;
  const [feedbackAlert, setFeedbackAlert] =
    useState<AccountFeedbackAlert | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(!fromSignupParam);
  const [isSignupDraftReady, setIsSignupDraftReady] =
    useState(!fromSignupParam);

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
        closeBankModal();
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
      backAction,
    );
    return () => backHandler.remove();
  }, [isBankModalVisible]);

  // --- Actions ---

  const showAccountAlert = (
    title: string,
    message: string,
    onConfirm?: () => void,
  ) => {
    if (Platform.OS === "web") {
      setFeedbackAlert({ title, message, onConfirm });
      return;
    }
    Alert.alert(title, message, [{ text: "확인", onPress: onConfirm }]);
  };

  const dismissFeedbackAlert = () => {
    const onConfirm = feedbackAlert?.onConfirm;
    setFeedbackAlert(null);
    onConfirm?.();
  };

  const closeBankModal = () => {
    setBankModalVisible(false);
    setShowCustomBankInput(false);
    setCustomBankDraft("");
  };

  const handleBankSelect = (bank: BankOption) => {
    setSelectedBank({ id: bank.id, name: bank.name });
    closeBankModal();
    if (accountError) setAccountError(null);
    setTimeout(() => accountNumberRef.current?.focus(), 300);
  };

  const handleCustomBankOpen = () => {
    setShowCustomBankInput(true);
    setTimeout(() => customBankInputRef.current?.focus(), 100);
  };

  const handleCustomBankConfirm = () => {
    const name = customBankDraft.trim();
    if (!name) {
      setAccountError("※ 은행명을 입력해주세요.");
      return;
    }
    setSelectedBank({ id: "custom", name });
    closeBankModal();
    if (accountError) setAccountError(null);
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
      setAccountError("계좌번호를 입력해주세요.");
      hasError = true;
    } else if (accountNumber.length < 10) {
      setAccountError("계좌번호를 다시 확인해주세요.");
      hasError = true;
    }

    if (hasError) {
      if (!isSignupFlow) {
        showAccountAlert("알림", "계좌 정보가 올바르지 않습니다.");
      }
      return;
    }

    setIsLoading(true);
    try {
      if (isSignupFlow && !token) {
        const draft = await loadSignupDraft();
        if (!draft) {
          showAccountAlert(
            "알림",
            "회원가입 정보가 없습니다. 처음부터 다시 진행해주세요.",
            () => router.replace("/register"),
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
            bank_name: selectedBank!.name,
            account_number: accountNumber,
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

        await clearSignupDraft();
        router.replace("/registerSuccess");
        return;
      }

      if (!token) {
        showAccountAlert("알림", "로그인이 필요합니다.", () =>
          router.replace("/login"),
        );
        return;
      }

      await apiClient.patch("users/settings/account/", {
        bank_name: selectedBank!.name,
        account_number: accountNumber,
      });

      showAccountAlert("성공", "계좌 정보가 성공적으로 변경되었습니다.", () =>
        router.back(),
      );
    } catch (error: any) {
      if (isSignupFlow) {
        const errMsg =
          error.response?.data?.error ||
          error.response?.data?.detail ||
          "계좌 정보 저장에 실패했습니다.";
        if (String(errMsg).includes("계좌번호를 입력")) {
          setAccountError("계좌번호를 입력해주세요.");
        } else if (String(errMsg).includes("다시 확인")) {
          setAccountError("계좌번호를 다시 확인해주세요.");
        } else {
          setAccountError(String(errMsg));
        }
      } else {
        showAccountAlert(
          "오류",
          "계좌 정보 변경에 실패했습니다. 다시 시도해주세요.",
        );
      }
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
    rightElement?: React.ReactNode,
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
                    {isSignupFlow ? "계좌 정보 등록" : "계좌 정보 변경"}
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
                      "number-pad",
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
                      <Ionicons
                        name="chevron-down"
                        size={20}
                        color="#C4C4C4"
                      />,
                    )}
                    <InfoText
                      message="※ 정확히 입력하지 않으면 정산 시 문제가 발생할 수 있습니다."
                      type="helper"
                    />
                  </View>
                </ScrollView>

                <BottomNextButton
                  label={isSignupFlow ? "등록 완료" : "저장"}
                  onPress={handleNextPress}
                  bottomInset={insets.bottom}
                  keyboardOffset={mainKeyboardOffset}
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
          animationType="fade"
          onRequestClose={closeBankModal}
        >
          <View style={styles.modalOverlay}>
            <Pressable style={styles.modalBackdrop} onPress={closeBankModal} />
            <View style={[styles.modalContent, { height: bankModalHeight }]}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>은행을 선택해주세요</Text>
                <View style={styles.dragIndicator} />
              </View>

              <View style={styles.bankListScrollContainer}>
                <ScrollView
                  style={styles.bankListScroll}
                  contentContainerStyle={styles.bankListContent}
                  showsVerticalScrollIndicator={true}
                  keyboardShouldPersistTaps="handled"
                  nestedScrollEnabled={true}
                >
                  {BANK_LIST.map((bank) => {
                    const isSelected = selectedBank?.id === bank.id;
                    return (
                      <TouchableOpacity
                        key={bank.id}
                        style={[
                          styles.bankOptionButton,
                          isSelected && styles.bankOptionButtonSelected,
                        ]}
                        onPress={() => handleBankSelect(bank)}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.bankOptionText,
                            isSelected && styles.bankOptionTextSelected,
                          ]}
                        >
                          {bank.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.customBankSection}>
                {showCustomBankInput ? (
                  <View style={styles.customBankInputRow}>
                    <RNTextInput
                      ref={customBankInputRef}
                      style={[styles.customBankInput, TEXT_INPUT_OUTLINE_RESET]}
                      value={customBankDraft}
                      onChangeText={setCustomBankDraft}
                      placeholder="은행명 직접 입력"
                      placeholderTextColor="#C4C4C4"
                      autoCapitalize="none"
                      returnKeyType="done"
                      onSubmitEditing={handleCustomBankConfirm}
                    />
                    <TouchableOpacity
                      style={styles.customBankConfirmButton}
                      onPress={handleCustomBankConfirm}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.customBankConfirmText}>완료</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.customBankTrigger}
                    onPress={handleCustomBankOpen}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.customBankTriggerText}>직접 입력</Text>
                    <Ionicons name="create-outline" size={18} color="#2A3F96" />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </Modal>

        <Modal
          visible={feedbackAlert !== null}
          transparent={true}
          animationType="fade"
          onRequestClose={dismissFeedbackAlert}
        >
          <View style={styles.feedbackOverlay}>
            <View style={styles.feedbackBox}>
              <Text style={styles.feedbackTitle}>{feedbackAlert?.title}</Text>
              <Text style={styles.feedbackMessage}>
                {feedbackAlert?.message}
              </Text>
              <TouchableOpacity
                style={styles.feedbackButton}
                onPress={dismissFeedbackAlert}
                activeOpacity={0.8}
              >
                <Text style={styles.feedbackButtonText}>확인</Text>
              </TouchableOpacity>
            </View>
          </View>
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
    fontWeight: "700",
    color: "#090A0A",
    marginLeft: 30,
    marginTop: 30,
    marginBottom: 40,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: APP_FONT_FAMILY,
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
    fontFamily: APP_FONT_FAMILY,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: "#090A0A",
    paddingVertical: 0,
    height: 24,
    fontFamily: APP_FONT_FAMILY,
    ...TEXT_INPUT_OUTLINE_RESET,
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
    fontFamily: APP_FONT_FAMILY,
    fontWeight: "400",
  },
  helperText: {
    width: "85%",
    maxWidth: 400,
    marginTop: 4,
    paddingLeft: 5,
    color: "#969696",
    fontSize: 10,
    fontFamily: APP_FONT_FAMILY,
  },

  // --- Modal Styles (Bottom Sheet) ---
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalContent: {
    width: "100%",
    backgroundColor: "white",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
    overflow: "hidden",
    flexDirection: "column",
    zIndex: 1,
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
    fontFamily: APP_FONT_FAMILY,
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
  bankListScrollContainer: {
    flex: 1,
    minHeight: 120,
    overflow: "hidden",
    width: "100%",
  },
  bankListScroll: {
    flex: 1,
    width: "100%",
    ...(Platform.OS === "web"
      ? ({
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
        } as object)
      : {}),
  },
  bankListContent: {
    paddingBottom: 12,
    gap: 8,
  },
  bankOptionButton: {
    width: "100%",
    minHeight: 48,
    backgroundColor: "#F8F8F8",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E8E8E8",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  bankOptionButtonSelected: {
    backgroundColor: "#EEF2FF",
    borderColor: "#2A3F96",
  },
  bankOptionText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#090A0A",
    fontFamily: APP_FONT_FAMILY,
  },
  bankOptionTextSelected: {
    color: "#2A3F96",
    fontWeight: "700",
  },
  customBankSection: {
    borderTopWidth: 1,
    borderTopColor: "#E8E8E8",
    paddingTop: 16,
    marginTop: 8,
  },
  customBankTrigger: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "white",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#2A3F96",
    borderStyle: "dashed",
  },
  customBankTriggerText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#2A3F96",
    fontFamily: APP_FONT_FAMILY,
  },
  customBankInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  customBankInput: {
    flex: 1,
    height: 48,
    backgroundColor: "#F2F2F2",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#B3B3B3",
    paddingHorizontal: 14,
    fontSize: 15,
    color: "#090A0A",
    fontFamily: APP_FONT_FAMILY,
  },
  customBankConfirmButton: {
    height: 48,
    paddingHorizontal: 18,
    backgroundColor: "#2A3F96",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  customBankConfirmText: {
    fontSize: 15,
    fontWeight: "600",
    color: "white",
    fontFamily: APP_FONT_FAMILY,
  },

  feedbackOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  feedbackBox: {
    width: "100%",
    maxWidth: 320,
    backgroundColor: "white",
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 20,
    alignItems: "center",
  },
  feedbackTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#090A0A",
    fontFamily: APP_FONT_FAMILY,
    marginBottom: 12,
  },
  feedbackMessage: {
    fontSize: 14,
    color: "#333333",
    fontFamily: APP_FONT_FAMILY,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
  },
  feedbackButton: {
    width: "100%",
    height: 44,
    backgroundColor: "#2A3F96",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  feedbackButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "white",
    fontFamily: APP_FONT_FAMILY,
  },
});
