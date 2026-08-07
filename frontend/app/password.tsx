import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput as RNTextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Keyboard,
  Pressable,
  ScrollView,
  BackHandler,
  Platform,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { DismissKeyboard, ModalShield } from "@/components/DismissKeyboard";
import { BottomNextButton } from "@/components/BottomNextButton";
import ConfirmModal from "./confirm_modal";
import { useKeyboardFooterOffset } from "@/hooks/useKeyboardFooterOffset";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { API_BASE_URL } from "@/constants/api";
import { useAuth } from "@/context/AuthContext";
import {
  APP_FONT_FAMILY,
  TEXT_INPUT_OUTLINE_RESET,
} from "@/constants/typography";

/** DRF 등 API JSON의 `detail` / `error` / 필드 오류에서 메시지 추출 */
function extractApiErrorMessage(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;

  const detail = d.detail;
  if (typeof detail === "string" && detail.trim()) return detail.trim();
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0];
    if (typeof first === "string" && first.trim()) return first.trim();
  }

  const err = d.error;
  if (typeof err === "string" && err.trim()) return err.trim();

  const emailField = d.email;
  if (Array.isArray(emailField) && emailField.length > 0) {
    const first = emailField[0];
    if (typeof first === "string" && first.trim()) return first.trim();
  }

  const nfe = d.non_field_errors;
  if (Array.isArray(nfe) && nfe.length > 0) {
    const first = nfe[0];
    if (typeof first === "string" && first.trim()) return first.trim();
  }

  return null;
}

function withFieldErrorPrefix(message: string): string {
  const t = message.trim();
  if (!t) return "※ 오류가 발생했습니다.";
  return t.startsWith("※") ? t : `※ ${t}`;
}

async function parseResponseJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}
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

export default function PasswordScreen() {
  const params = useLocalSearchParams();
  const mode = (params.mode as string) || "find"; // 'find' | 'change'
  const { ensureAccessToken } = useAuth();
  const insets = useSafeAreaInsets();
  const keyboardFooterOffset = useKeyboardFooterOffset(insets.bottom);

  // Refs
  const currentPasswordRef = useRef<RNTextInput>(null);
  const emailRef = useRef<RNTextInput>(null);
  const authCodeRef = useRef<RNTextInput>(null);
  const newPasswordRef = useRef<RNTextInput>(null);
  const newPasswordConfirmRef = useRef<RNTextInput>(null);

  // State
  // Step 0: 현재 비번 확인(change모드용), 1: 이메일, 2: 인증코드, 3: 재설정
  const [step, setStep] = useState(mode === "change" ? 0 : 1);

  const [currentPassword, setCurrentPassword] = useState("");
  const [email, setEmail] = useState("");
  const [authCode, setAuthCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isCurrentPasswordVerified, setIsCurrentPasswordVerified] =
    useState(false);

  // Errors
  const [currentPasswordError, setCurrentPasswordError] = useState<
    string | null
  >(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [authCodeError, setAuthCodeError] = useState<string | null>(null);
  const [passwordHelperType, setPasswordHelperType] = useState<
    "helper" | "error"
  >("helper");
  const [passwordConfirmError, setPasswordConfirmError] = useState<
    string | null
  >(null);

  // 성공 알림 모달 (Alert가 웹에서 표시되지 않는 문제 회피)
  const [successModalVisible, setSuccessModalVisible] = useState(false);

  // 정규식: 영문, 숫자 포함 8~12자
  const passwordRegex =
    /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]{8,12}$/;

  // Timer
  const [timer, setTimer] = useState(600);
  const [isResendDisabled, setIsResendDisabled] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  // [중요] 뒤로가기 이벤트 가로채기 (종료 팝업 방지)
  useEffect(() => {
    const backAction = () => {
      if (router.canGoBack()) {
        router.back();
        return true; // 이벤트를 여기서 소비함 (상위 탭 레이아웃으로 전파 안 됨)
      }
      return false;
    };
    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction,
    );
    return () => backHandler.remove();
  }, []);

  // Focus Effect
  useEffect(() => {
    const focusTimeout = setTimeout(() => {
      if (step === 0) currentPasswordRef.current?.focus();
      else if (step === 1) emailRef.current?.focus();
      else if (step === 2) authCodeRef.current?.focus();
      else if (step === 3) newPasswordRef.current?.focus();
    }, 100);
    return () => clearTimeout(focusTimeout);
  }, [step]);

  // Timer Effect
  useEffect(() => {
    if (step !== 2 || timer === 0) return;
    const intervalId = setInterval(() => {
      setTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(intervalId);
  }, [step, timer]);

  // Resend Cooldown Effect
  useEffect(() => {
    if (isResendDisabled && resendSeconds > 0) {
      const intervalId = setInterval(() => {
        setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
      return () => clearInterval(intervalId);
    } else if (resendSeconds === 0) {
      setIsResendDisabled(false);
    }
  }, [isResendDisabled, resendSeconds]);

  useEffect(() => {
    if (mode === "change" && step === 3 && !isCurrentPasswordVerified) {
      setStep(0);
    }
  }, [mode, step, isCurrentPasswordVerified]);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const rem = seconds % 60;
    return `${minutes}:${rem < 10 ? "0" : ""}${rem}`;
  };

  const verifyCurrentPasswordApi = async () => {
    if (!currentPassword.trim()) {
      setCurrentPasswordError("※ 비밀번호를 입력해 주세요.");
      return;
    }

    setCurrentPasswordError(null);
    setIsLoading(true);

    try {
      if (mode === "change") {
        const access = await ensureAccessToken();
        if (!access) {
          Alert.alert("오류", "로그인이 필요합니다.");
          return;
        }

        const response = await fetch(
          `${API_BASE_URL}/users/password/verify-current/`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${access}`,
            },
            body: JSON.stringify({ current_password: currentPassword }),
          },
        );
        const data = await parseResponseJson(response);

        if (response.ok) {
          setIsCurrentPasswordVerified(true);
          setStep(3);
          return;
        }

        Alert.alert("알림", "현재 비밀번호가 일치하지 않습니다.");
        setCurrentPasswordError("※ 현재 비밀번호가 일치하지 않습니다.");
        setIsCurrentPasswordVerified(false);
        return;
      }

      const response = await fetch(`${API_BASE_URL}/users/password/verify/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: currentPassword }),
      });
      if (response.ok) {
        setCurrentPasswordError(null);
        setStep(3);
      } else {
        const data = await parseResponseJson(response);
        const raw = extractApiErrorMessage(data);
        setCurrentPasswordError(
          raw ? withFieldErrorPrefix(raw) : "※ 비밀번호가 일치하지 않습니다.",
        );
      }
    } catch (error) {
      Alert.alert("오류", "서버와 통신할 수 없습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const sendCodeApi = async (isResend = false) => {
    if (!email || !email.endsWith("@gs.anyang.ac.kr")) {
      setEmailError("※ 학교 이메일(@gs.anyang.ac.kr)을 입력해 주세요.");
      return false;
    }
    setEmailError(null);
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/users/password/request/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email }),
      });
      const data = await parseResponseJson(response);

      if (response.ok) {
        return true;
      } else {
        const raw = extractApiErrorMessage(data);
        setEmailError(
          raw ? withFieldErrorPrefix(raw) : "※ 오류가 발생했습니다.",
        );
        return false;
      }
    } catch (error) {
      Alert.alert("오류", "서버와 통신할 수 없습니다.");
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendAuthCode = async () => {
    const success = await sendCodeApi(false);
    if (success) {
      setStep(2);
      setTimer(600);
    }
  };

  const handleResendAuthCode = async () => {
    if (isResendDisabled) return;
    setIsResendDisabled(true);
    setResendSeconds(10);
    const success = await sendCodeApi(true);
    if (success) {
      setTimer(600);
      Alert.alert("알림", "인증코드가 재발송되었습니다.");
    }
  };

  const isStepActionDisabled = () => {
    if (isLoading) return true;

    if (step === 0) {
      return !currentPassword.trim();
    }

    if (step === 1) {
      return !email.trim() || !email.endsWith("@gs.anyang.ac.kr");
    }

    if (step === 2) {
      return !authCode.trim() || timer === 0;
    }

    if (step === 3) {
      if (mode === "change" && !isCurrentPasswordVerified) {
        return true;
      }
      return (
        !passwordRegex.test(newPassword) ||
        !newPasswordConfirm.trim() ||
        newPassword !== newPasswordConfirm
      );
    }

    return false;
  };

  const handleNextPress = async () => {
    if (isStepActionDisabled()) {
      return;
    }

    // [Step 0]
    if (step === 0) {
      await verifyCurrentPasswordApi();
      return;
    }

    setIsLoading(true);

    if (step === 2) {
      setAuthCodeError(null);
      if (!authCode) {
        setAuthCodeError("※ 인증코드를 입력해 주세요.");
        setIsLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/users/password/verify/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), code: authCode.trim() }),
        });
        const data = await parseResponseJson(response);
        if (response.ok) {
          setAuthCode("");
          setStep(3);
        } else {
          const raw = extractApiErrorMessage(data);
          setAuthCodeError(
            raw ? withFieldErrorPrefix(raw) : "※ 인증코드가 올바르지 않습니다.",
          );
        }
      } catch (error) {
        Alert.alert("오류", "서버와 통신할 수 없습니다.");
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (step === 3) {
      if (mode === "change" && !isCurrentPasswordVerified) {
        setStep(0);
        setIsLoading(false);
        return;
      }

      setPasswordHelperType("helper");
      setPasswordConfirmError(null);
      let hasError = false;

      if (!passwordRegex.test(newPassword)) {
        setPasswordHelperType("error");
        hasError = true;
      }
      if (!newPasswordConfirm) {
        setPasswordConfirmError("※ 새 비밀번호 재확인을 입력해 주세요.");
        hasError = true;
      }
      if (
        newPassword &&
        newPasswordConfirm &&
        newPassword !== newPasswordConfirm
      ) {
        setPasswordConfirmError("※ 비밀번호가 일치하지 않습니다.");
        hasError = true;
      }

      if (hasError) {
        setIsLoading(false);
        return;
      }

      try {
        const endpoint =
          mode === "change"
            ? `${API_BASE_URL}/users/password/change/`
            : `${API_BASE_URL}/users/password/confirm/`;
        const payload =
          mode === "change"
            ? {
                current_password: currentPassword,
                new_password: newPassword,
                new_password_confirm: newPasswordConfirm,
              }
            : {
                email: email.trim(),
                new_password: newPassword,
              };

        const access = mode === "change" ? await ensureAccessToken() : null;
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (access) {
          headers.Authorization = `Bearer ${access}`;
        }

        const response = await fetch(endpoint, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        });

        const data = await parseResponseJson(response);

        if (response.ok) {
          setSuccessModalVisible(true);
        } else {
          const errorMsg =
            extractApiErrorMessage(data) || "비밀번호 조건을 확인해 주세요.";
          if (mode === "change" && response.status === 400) {
            setIsCurrentPasswordVerified(false);
            setCurrentPasswordError(withFieldErrorPrefix(errorMsg));
            Alert.alert("알림", "현재 비밀번호가 일치하지 않습니다.");
            setStep(0);
          } else {
            Alert.alert("오류", errorMsg);
          }
        }
      } catch (error) {
        console.error("Password change error:", error);
        Alert.alert("오류", "잠시 후 다시 시도해 주세요.");
      } finally {
        setIsLoading(false);
      }
      return;
    }
  };

  // Input Render Helper
  const renderInput = (
    ref: React.RefObject<RNTextInput | null>,
    label: string,
    value: string,
    onChangeText: (text: string) => void,
    placeholder: string,
    keyboardType: any = "default",
    editable: boolean = true,
    rightElement?: React.ReactNode,
    isLastInputOfStep: boolean = false,
    secureTextEntry: boolean = false,
    onSubmitEditing?: () => void,
  ) => (
    <View style={[styles.inputWrapper, !editable && styles.disabledInput]}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={styles.inputInnerContainer}>
        <RNTextInput
          ref={ref}
          style={[styles.textInput, !editable && { color: "#969696" }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={editable ? placeholder : ""}
          placeholderTextColor="#C4C4C4"
          keyboardType={keyboardType}
          editable={editable}
          autoCapitalize="none"
          secureTextEntry={secureTextEntry}
          onSubmitEditing={
            onSubmitEditing
              ? onSubmitEditing
              : isLastInputOfStep
                ? handleNextPress
                : undefined
          }
          returnKeyType={
            onSubmitEditing ? "next" : isLastInputOfStep ? "done" : "next"
          }
          blurOnSubmit={false}
        />
        {rightElement}
      </View>
    </View>
  );

  const getTitle = () => {
    if (step === 0) return "비밀번호 확인";
    if (step === 3) return "비밀번호 재설정";
    return "비밀번호 찾기";
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <DismissKeyboard>
          <KeyboardAvoidingView
            style={styles.contentContainer}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            enabled={Platform.OS !== "web"}
          >
            <ModalShield dismissKeyboard>
              <View style={styles.innerContainer}>
                <ScrollView
                  style={styles.scrollFlex}
                  contentContainerStyle={styles.scrollContent}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  <Text style={styles.title}>{getTitle()}</Text>

                  <View style={styles.formContainer}>
                    {/* Step 0: 현재 비밀번호 확인 (설정 탭 진입) */}
                    {step === 0 && (
                      <>
                        {renderInput(
                          currentPasswordRef,
                          "현재 비밀번호",
                          currentPassword,
                          (text) => {
                            setCurrentPassword(text);
                            setIsCurrentPasswordVerified(false);
                            if (currentPasswordError)
                              setCurrentPasswordError(null);
                          },
                          "현재 비밀번호를 입력해 주세요",
                          "default",
                          !isLoading,
                          <Pressable
                            onPress={() =>
                              setShowCurrentPassword(!showCurrentPassword)
                            }
                            style={styles.passwordToggle}
                            hitSlop={10}
                          >
                            <Ionicons
                              name={
                                showCurrentPassword
                                  ? "eye-off-outline"
                                  : "eye-outline"
                              }
                              size={16}
                              color={
                                showCurrentPassword ? "#2A3F96" : "#ACB5BB"
                              }
                            />
                          </Pressable>,
                          true,
                          !showCurrentPassword,
                        )}
                        <InfoText message={currentPasswordError} type="error" />
                      </>
                    )}

                    {/* Step 1: 이메일 입력 */}
                    {step === 1 && (
                      <>
                        {renderInput(
                          emailRef,
                          "학교 이메일",
                          email,
                          (text) => {
                            setEmail(text);
                            if (emailError) setEmailError(null);
                          },
                          "example@gs.anyang.ac.kr",
                          "email-address",
                          !isLoading,
                          <TouchableOpacity
                            style={styles.inlineButton}
                            onPress={handleSendAuthCode}
                          >
                            <Text style={styles.inlineButtonText}>
                              코드 발송
                            </Text>
                          </TouchableOpacity>,
                          true,
                        )}
                        <InfoText message={emailError} type="error" />
                      </>
                    )}

                    {/* Step 2: 인증코드 입력 */}
                    {step === 2 && (
                      <>
                        {/* 이메일 (Read Only) */}
                        {renderInput(
                          emailRef,
                          "학교 이메일",
                          email,
                          () => {},
                          "",
                          "email-address",
                          false, // editable false
                        )}
                        <InfoText message={emailError} type="error" />
                        <View style={styles.inputGap} />

                        {/* 인증코드 */}
                        {renderInput(
                          authCodeRef,
                          "인증코드",
                          authCode,
                          (text) => {
                            setAuthCode(text);
                            if (authCodeError) setAuthCodeError(null);
                          },
                          "",
                          "number-pad",
                          !isLoading,
                          <Text
                            style={[
                              styles.timerText,
                              timer === 0 && styles.timerTextExpired,
                            ]}
                          >
                            {formatTime(timer)}
                          </Text>,
                          true,
                        )}
                        <InfoText message={authCodeError} type="error" />

                        {/* 재발송 링크 */}
                        <View style={styles.linkContainer}>
                          <Text style={styles.linkTextLabel}>
                            인증코드가 오지 않았다면?
                          </Text>
                          <TouchableOpacity
                            onPress={handleResendAuthCode}
                            disabled={isResendDisabled || isLoading}
                          >
                            <Text
                              style={[
                                styles.linkTextBold,
                                (isResendDisabled || isLoading) &&
                                  styles.linkTextDisabled,
                              ]}
                            >
                              {isResendDisabled
                                ? ` ${resendSeconds}초 후 재시도`
                                : " 재발송"}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </>
                    )}

                    {/* Step 3: 비밀번호 재설정 */}
                    {step === 3 &&
                      (mode !== "change" || isCurrentPasswordVerified) && (
                        <>
                          {renderInput(
                            newPasswordRef,
                            "새 비밀번호 입력",
                            newPassword,
                            (text) => {
                              setNewPassword(text);
                              if (passwordHelperType === "error")
                                setPasswordHelperType("helper");
                              if (passwordConfirmError)
                                setPasswordConfirmError(null);
                            },
                            "",
                            "default",
                            !isLoading,
                            <Pressable
                              onPress={() =>
                                setShowNewPassword(!showNewPassword)
                              }
                              style={styles.passwordToggle}
                              hitSlop={10}
                            >
                              <Ionicons
                                name={
                                  showNewPassword
                                    ? "eye-off-outline"
                                    : "eye-outline"
                                }
                                size={16}
                                color={showNewPassword ? "#2A3F96" : "#ACB5BB"}
                              />
                            </Pressable>,
                            false,
                            !showNewPassword,
                            () => newPasswordConfirmRef.current?.focus(),
                          )}
                          <InfoText
                            message="※ 비밀번호는 영문, 숫자를 포함한 8~12자로 입력해 주세요"
                            type={passwordHelperType}
                          />
                          <View style={styles.inputGap} />

                          {renderInput(
                            newPasswordConfirmRef,
                            "새 비밀번호 재확인",
                            newPasswordConfirm,
                            (text) => {
                              setNewPasswordConfirm(text);
                              if (passwordConfirmError)
                                setPasswordConfirmError(null);
                            },
                            "",
                            "default",
                            !isLoading,
                            undefined,
                            true,
                            true,
                          )}
                          <InfoText
                            message={passwordConfirmError}
                            type="error"
                          />
                        </>
                      )}
                  </View>
                </ScrollView>

                <BottomNextButton
                  label={step === 3 ? "완료" : "다음"}
                  onPress={step === 1 ? handleSendAuthCode : handleNextPress}
                  bottomInset={insets.bottom}
                  keyboardOffset={keyboardFooterOffset}
                  loading={isLoading}
                  disabled={isStepActionDisabled()}
                />
              </View>
            </ModalShield>
          </KeyboardAvoidingView>
        </DismissKeyboard>
      </SafeAreaView>

      <ConfirmModal
        visible={successModalVisible}
        title="성공"
        message="비밀번호 변경이 완료되었습니다."
        cancelText=""
        confirmText="확인"
        singleAction
        onClose={() => setSuccessModalVisible(false)}
        onConfirm={() => {
          setSuccessModalVisible(false);
          router.replace(mode === "change" ? "/(tabs)/settings" : "/login");
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "white",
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
  formContainer: {
    alignItems: "center",
  },
  inputWrapper: {
    width: "85%",
    maxWidth: 400,
    height: 55,
    backgroundColor: "#F8F8F8",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E8E8E8",
    justifyContent: "center",
    paddingHorizontal: 15,
  },
  disabledInput: {
    backgroundColor: "#F0F0F0",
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
  inlineButton: {
    backgroundColor: "#2A3F96",
    borderRadius: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  inlineButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "bold",
    fontFamily: APP_FONT_FAMILY,
  },
  timerText: {
    fontSize: 14,
    color: "#2A3F96",
    fontWeight: "500",
    marginRight: 5,
    fontFamily: APP_FONT_FAMILY,
  },
  passwordToggle: {
    padding: 5,
  },
  timerTextExpired: {
    color: "#D90000",
  },
  linkContainer: {
    flexDirection: "row",
    marginTop: 15,
    width: "85%",
    maxWidth: 400,
    alignSelf: "center",
    justifyContent: "center",
  },
  linkTextLabel: {
    color: "#969696",
    fontSize: 13,
    fontFamily: APP_FONT_FAMILY,
  },
  linkTextBold: {
    color: "#090A0A",
    fontSize: 13,
    fontWeight: "bold",
    fontFamily: APP_FONT_FAMILY,
  },
  linkTextDisabled: {
    color: "#A9A9A9",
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
    wordWrap: "break-word",
  },
  helperText: {
    width: "85%",
    maxWidth: 400,
    marginTop: 4,
    paddingLeft: 5,
    color: "black",
    fontSize: 9,
    fontFamily: APP_FONT_FAMILY,
    fontWeight: "400",
    wordWrap: "break-word",
  },
});
