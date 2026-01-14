import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput as RNTextInput,
  TouchableOpacity,
  Alert,
  Dimensions,
  Platform,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Keyboard,
  ActivityIndicator,
  Pressable,
  ScrollView,
  BackHandler,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";

// API URL 설정
const API_BASE_URL = Constants.expoConfig?.extra?.apiBaseUrl;

if (!API_BASE_URL) {
  throw new Error("API_BASE_URL is not set in app.json");
}

const { width } = Dimensions.get("window");

// 안내 메시지 컴포넌트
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

  // Timer
  const [timer, setTimer] = useState(300);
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
      backAction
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

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const rem = seconds % 60;
    return `${minutes}:${rem < 10 ? "0" : ""}${rem}`;
  };

  // --- [TEST MODE] API Logics ---

  // 0. 현재 비밀번호 검증 (테스트 모드: 무조건 성공)
  const verifyCurrentPasswordApi = async () => {
    if (!currentPassword) {
      setCurrentPasswordError("※ 비밀번호를 입력해주세요.");
      return;
    }
    setIsLoading(true);

    // [TEST] 가짜 지연 후 성공 처리
    console.log("[TEST] 현재 비밀번호 검증 시도:", currentPassword);
    setTimeout(() => {
      setIsLoading(false);
      setCurrentPasswordError(null);
      setStep(3); // 바로 3단계로 이동
    }, 500);

    /* [실제 서버 통신 주석 처리]
    try {
      const response = await fetch(`${API_BASE_URL}/users/password/verify/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: currentPassword }),
      });
      if (response.ok) {
        setCurrentPasswordError(null);
        setStep(3); 
      } else {
        const data = await response.json();
        setCurrentPasswordError(data.error || "※ 비밀번호가 일치하지 않습니다.");
      }
    } catch (error) {
      Alert.alert("오류", "서버와 통신할 수 없습니다.");
    } finally {
      setIsLoading(false);
    }
    */
  };

  // 1. 이메일 인증코드 발송 (테스트 모드: 무조건 성공)
  const sendCodeApi = async (isResend = false) => {
    // 유효성 검사는 유지
    if (!email || !email.endsWith("@gs.anyang.ac.kr")) {
      setEmailError("※ 학교 이메일(@gs.anyang.ac.kr)을 입력해주세요.");
      return false;
    }
    setEmailError(null);
    setIsLoading(true);

    // [TEST] 가짜 지연 후 성공 처리
    console.log("[TEST] 인증코드 발송 시도:", email);
    return new Promise<boolean>((resolve) => {
      setTimeout(() => {
        setIsLoading(false);
        resolve(true);
      }, 500);
    });

    /* [실제 서버 통신 주석 처리]
    try {
      const response = await fetch(`${API_BASE_URL}/users/password/reset/email/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email }),
      });
      const data = await response.json();

      if (response.ok) {
        return true;
      } else {
        let errorMessage = "※ 오류가 발생했습니다.";
        if (data.email) errorMessage = `※ ${data.email[0]}`;
        // ... 에러 처리
        setEmailError(errorMessage);
        return false;
      }
    } catch (error) {
      Alert.alert("오류", "서버와 통신할 수 없습니다.");
      return false;
    } finally {
      setIsLoading(false);
    }
    */
  };

  const handleSendAuthCode = async () => {
    const success = await sendCodeApi(false);
    if (success) {
      setStep(2);
      setTimer(300);
    }
  };

  const handleResendAuthCode = async () => {
    if (isResendDisabled) return;
    setIsResendDisabled(true);
    setResendSeconds(10);
    const success = await sendCodeApi(true);
    if (success) {
      setTimer(300);
      Alert.alert("알림", "인증코드가 재발송되었습니다.");
    }
  };

  // 2. 인증코드 검증 & 3. 비밀번호 변경 핸들러 (테스트 모드)
  const handleNextPress = async () => {
    setIsLoading(true);

    // [Step 0]
    if (step === 0) {
      await verifyCurrentPasswordApi();
      return;
    }

    // [Step 2] 인증코드 확인 (테스트: 무조건 성공)
    if (step === 2) {
      setAuthCodeError(null);
      if (!authCode) {
        setAuthCodeError("※ 인증코드를 입력해주세요.");
        setIsLoading(false);
        return;
      }

      // [TEST]
      console.log("[TEST] 인증코드 확인:", authCode);
      setTimeout(() => {
        setIsLoading(false);
        setAuthCode("");
        setStep(3);
      }, 500);
      return;

      /* [실제 서버 통신 주석 처리]
      try {
        const response = await fetch(`${API_BASE_URL}/users/password/reset/verify/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, auth_code: authCode }),
        });
        const data = await response.json();
        if (response.ok) {
          setAuthCode("");
          setStep(3);
        } else {
          setAuthCodeError(data.error || "※ 인증코드가 올바르지 않습니다.");
        }
      } catch (error) {
        Alert.alert("오류", "서버와 통신할 수 없습니다.");
      } finally {
        setIsLoading(false);
      }
      return;
      */
    }

    // [Step 3] 새 비밀번호 설정 (테스트: 무조건 성공)
    if (step === 3) {
      setPasswordHelperType("helper");
      setPasswordConfirmError(null);
      let hasError = false;

      // 유효성 검사 (테스트 모드여도 이건 켜두는 게 좋음)
      if (!newPassword || newPassword.length < 4 || newPassword.length > 12) {
        setPasswordHelperType("error");
        hasError = true;
      }
      if (!newPasswordConfirm) {
        setPasswordConfirmError("※ 새 비밀번호 확인을 입력해주세요.");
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

      // [TEST]
      console.log("[TEST] 비밀번호 변경 요청:", newPassword);
      setTimeout(() => {
        setIsLoading(false);
        Alert.alert("완료(TEST)", "비밀번호가 성공적으로 변경되었습니다.", [
          {
            text: "확인",
            onPress: () => {
              if (router.canGoBack()) router.back();
              else router.replace("/login");
            },
          },
        ]);
      }, 800);
      return;

      /* [실제 서버 통신 주석 처리]
      try {
        const endpoint = mode === 'change' 
            ? `${API_BASE_URL}/users/password/change/` 
            : `${API_BASE_URL}/users/password/reset/confirm/`;
        // ... (payload 구성 및 fetch) ...
      } catch (error) {
        Alert.alert("오류", "서버와 통신할 수 없습니다.");
      } finally {
        setIsLoading(false);
      }
      return;
      */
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
    onSubmitEditing?: () => void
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
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.contentContainer}
          >
            <TouchableWithoutFeedback
              onPress={Keyboard.dismiss}
              accessible={false}
            >
              <View style={styles.innerContainer}>
                <ScrollView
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
                            if (currentPasswordError)
                              setCurrentPasswordError(null);
                          },
                          "현재 비밀번호를 입력해주세요",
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
                          !showCurrentPassword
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
                          true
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
                          false // editable false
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
                          true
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
                    {step === 3 && (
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
                            onPress={() => setShowNewPassword(!showNewPassword)}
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
                          () => newPasswordConfirmRef.current?.focus()
                        )}
                        <InfoText
                          message="※ 비밀번호는 영문, 숫자를 포함한 4~12자로 입력해 주세요"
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
                          true
                        )}
                        <InfoText message={passwordConfirmError} type="error" />
                      </>
                    )}
                  </View>
                </ScrollView>

                {/* 하단 버튼 */}
                <TouchableOpacity
                  style={[
                    styles.nextButton,
                    isLoading && styles.disabledButton,
                  ]}
                  onPress={step === 1 ? handleSendAuthCode : handleNextPress}
                  activeOpacity={0.8}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <ActivityIndicator
                      color="#FFFFFF"
                      style={{ marginBottom: 10 }}
                    />
                  ) : (
                    <Text style={styles.nextButtonText}>
                      {step === 3 ? "완료" : "다음"}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </TouchableWithoutFeedback>
      </SafeAreaView>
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
    justifyContent: "space-between",
  },
  disabledButton: {
    backgroundColor: "#A9A9A9",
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
  },
  timerText: {
    fontSize: 14,
    color: "#2A3F96",
    fontWeight: "500",
    marginRight: 5,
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
  },
  linkTextBold: {
    color: "#090A0A",
    fontSize: 13,
    fontWeight: "bold",
  },
  linkTextDisabled: {
    color: "#A9A9A9",
  },
  nextButton: {
    width: width,
    height: 86,
    backgroundColor: "#2A3F96",
    justifyContent: "center",
    alignItems: "center",
  },
  nextButtonText: {
    color: "white",
    fontSize: 20,
    fontFamily: "Inter",
    fontWeight: "500",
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
    wordWrap: "break-word",
  },
  helperText: {
    width: "85%",
    maxWidth: 400,
    marginTop: 4,
    paddingLeft: 5,
    color: "black",
    fontSize: 9,
    fontFamily: "Inter",
    fontWeight: "400",
    wordWrap: "break-word",
  },
});
