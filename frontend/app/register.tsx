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
  Platform,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { DismissKeyboard, ModalShield } from "@/components/DismissKeyboard";
import { BottomNextButton } from "@/components/BottomNextButton";
import { useKeyboardFooterOffset } from "@/hooks/useKeyboardFooterOffset";
import { router, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { API_BASE_URL } from "@/constants/api";
import {
  APP_FONT_FAMILY,
  TEXT_INPUT_OUTLINE_RESET,
} from "@/constants/typography";
import {
  clearSignupDraft,
  loadSignupDraft,
  setSignupDraft,
} from "@/lib/signup-draft";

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

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const keyboardFooterOffset = useKeyboardFooterOffset(insets.bottom);
  const emailRef = useRef<RNTextInput>(null);
  const authCodeRef = useRef<RNTextInput>(null);
  const studentIdRef = useRef<RNTextInput>(null);
  const passwordRef = useRef<RNTextInput>(null);
  const passwordConfirmRef = useRef<RNTextInput>(null);

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [authCode, setAuthCode] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [studentId, setStudentId] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [authCodeError, setAuthCodeError] = useState<string | null>(null);
  const [passwordHelperType, setPasswordHelperType] = useState<
    "helper" | "error"
  >("helper");
  const [passwordConfirmError, setPasswordConfirmError] = useState<
    string | null
  >(null);
  const [studentIdError, setStudentIdError] = useState<string | null>(null);
  const [timer, setTimer] = useState(600);
  const [isResendDisabled, setIsResendDisabled] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  // 정규식: 영문, 숫자 포함 8~12자
  const passwordRegex =
    /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]{8,12}$/;

  useEffect(() => {
    if (step === 1) {
      setTimeout(() => emailRef.current?.focus(), 100);
    } else if (step === 2) {
      setTimeout(() => authCodeRef.current?.focus(), 100);
    } else if (step === 3) {
      setTimeout(() => studentIdRef.current?.focus(), 100);
    }
  }, [step]);

  useEffect(() => {
    if (step !== 2 || timer === 0) return;
    const intervalId = setInterval(() => {
      setTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(intervalId);
  }, [step, timer]);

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
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds < 10 ? "0" : ""}${remainingSeconds}`;
  };

  const sendCodeApi = async () => {
    if (isLoading) return false;
    if (!email || !email.endsWith("@gs.anyang.ac.kr")) {
      setEmailError("학교 이메일(@gs.anyang.ac.kr)을 입력해 주세요.");
      return false;
    }
    setEmailError(null);
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/users/signup/email/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json();

      if (response.ok) {
        return true;
      }

      if (response.status === 429) {
        const cooldownMsg = String(data.error || "");
        setEmailError(cooldownMsg || "잠시 후 다시 시도해 주세요.");
        return false;
      }

      if (response.status >= 500) {
        const serverError = String(data.error || data.detail || "");
        if (serverError.includes("메일 서버 설정")) {
          setEmailError(
            "메일 서버 설정이 완료되지 않았습니다. 관리자에게 문의해 주세요.",
          );
        } else {
          setEmailError(
            "인증코드 발송에 실패했습니다. 잠시 후 다시 시도해 주세요.",
          );
        }
        return false;
      }

      const errorMsg = String(
        data.error || data.detail || (data.email && data.email[0]) || "",
      );
      if (errorMsg.includes("이미 가입")) {
        setEmailError("이미 가입된 이메일입니다.");
      } else if (
        errorMsg.includes("@gs.anyang.ac.kr") ||
        errorMsg.includes("학교 이메일")
      ) {
        setEmailError("학교 이메일(@gs.anyang.ac.kr)을 입력해 주세요.");
      } else {
        setEmailError(errorMsg || "잠시 후 다시 시도해 주세요.");
      }
      return false;
    } catch (error) {
      Alert.alert("오류", "잠시 후 다시 시도해 주세요.");
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendAuthCode = async () => {
    if (isLoading || step !== 1) return;
    const success = await sendCodeApi();
    if (success) {
      setStep(2);
      setTimer(600);
    }
  };

  const handleResendAuthCode = async () => {
    if (isResendDisabled) return;
    const success = await sendCodeApi();
    if (success) {
      setIsResendDisabled(true);
      setResendSeconds(10);
      setTimer(600);
      Alert.alert("알림", "인증코드가 재발송되었습니다.");
    }
  };

  const handleNextPress = async () => {
    if (isLoading) return;

    if (step === 2) {
      if (timer === 0) {
        setAuthCodeError("※ 인증 시간이 만료되었습니다. 재발송을 눌러주세요.");
        return;
      }
      if (!authCode) {
        setAuthCodeError("※ 인증코드를 입력해 주세요.");
        return;
      }

      setIsLoading(true);
      try {
        const response = await fetch(
          `${API_BASE_URL}/users/signup/email/verify/`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: email.trim(),
              code: authCode.trim(),
            }),
          },
        );
        const data = await response.json();
        if (response.ok) {
          setAuthCode("");
          setStep(3);
        } else {
          setAuthCodeError("인증코드가 올바르지 않거나 만료되었습니다.");
        }
      } catch (error) {
        Alert.alert("오류", "잠시 후 다시 시도해 주세요.");
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (step === 3) {
      setPasswordHelperType("helper");
      setPasswordConfirmError(null);
      setStudentIdError(null);

      let hasError = false;

      if (!passwordRegex.test(password)) {
        setPasswordHelperType("error");
        hasError = true;
      }

      if (!passwordConfirm) {
        setPasswordConfirmError("※ 비밀번호 확인을 입력해 주세요.");
        hasError = true;
      } else if (password !== passwordConfirm) {
        setPasswordConfirmError("※ 비밀번호가 일치하지 않습니다.");
        hasError = true;
      }

      const studentIdRegex = /^\d{4}[A-Z]{1}\d{4}$/;
      if (!studentId) {
        setStudentIdError("※ 학번을 입력해 주세요.");
        hasError = true;
      } else if (!studentIdRegex.test(studentId)) {
        setStudentIdError("※ 학번 형식이 올바르지 않습니다.");
        hasError = true;
      }

      if (hasError) return;

      setIsLoading(true);
      try {
        await setSignupDraft({
          email: email.trim(),
          password,
          passwordConfirm,
          nickname: studentId.trim(),
        });
        router.push({
          pathname: "/account",
          params: { fromSignup: "1" },
        });
      } finally {
        setIsLoading(false);
      }
    }
  };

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
          style={[
            styles.textInput,
            !editable && styles.textInputReadOnly,
            Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null,
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#C4C4C4"
          keyboardType={keyboardType}
          editable={editable}
          autoCapitalize="none"
          secureTextEntry={secureTextEntry}
          onSubmitEditing={
            onSubmitEditing || (isLastInputOfStep ? handleNextPress : undefined)
          }
          returnKeyType={
            isLastInputOfStep ? (step === 3 ? "done" : "next") : "next"
          }
          blurOnSubmit={false}
        />
        {rightElement}
      </View>
    </View>
  );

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
                  <Text style={styles.title}>회원가입</Text>
                  <View style={styles.formContainer}>
                    {step === 1 && (
                      <>
                        {renderInput(
                          emailRef,
                          "학교 이메일",
                          email,
                          setEmail,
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
                    {step === 2 && (
                      <>
                        {renderInput(
                          emailRef,
                          "학교 이메일",
                          email,
                          () => {},
                          "",
                          "email-address",
                          false,
                        )}
                        <View style={styles.inputGap} />
                        {renderInput(
                          authCodeRef,
                          "인증코드",
                          authCode,
                          setAuthCode,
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
                    {step === 3 && (
                      <>
                        {renderInput(
                          studentIdRef,
                          "학번",
                          studentId,
                          setStudentId,
                          "예: 2024A1234",
                          "default",
                          !isLoading,
                          undefined,
                          false,
                          false,
                          () => passwordRef.current?.focus(),
                        )}
                        <InfoText message={studentIdError} type="error" />
                        <View style={styles.inputGap} />

                        {renderInput(
                          passwordRef,
                          "비밀번호 설정",
                          password,
                          setPassword,
                          "",
                          "default",
                          !isLoading,
                          <Pressable
                            onPress={() => setShowPassword(!showPassword)}
                            style={styles.passwordToggle}
                          >
                            <Ionicons
                              name={
                                showPassword ? "eye-off-outline" : "eye-outline"
                              }
                              size={16}
                              color={showPassword ? "#2A3F96" : "#ACB5BB"}
                            />
                          </Pressable>,
                          false,
                          !showPassword,
                          () => passwordConfirmRef.current?.focus(),
                        )}
                        <InfoText
                          message={
                            passwordHelperType === "error"
                              ? "비밀번호 조건을 확인해 주세요."
                              : "※ 영문, 숫자를 포함한 8~12자로 입력해 주세요"
                          }
                          type={passwordHelperType}
                        />

                        <View style={styles.inputGap} />
                        {renderInput(
                          passwordConfirmRef,
                          "비밀번호 재확인",
                          passwordConfirm,
                          setPasswordConfirm,
                          "",
                          "default",
                          !isLoading,
                          undefined,
                          true,
                          true,
                        )}
                        <InfoText message={passwordConfirmError} type="error" />
                      </>
                    )}
                  </View>
                </ScrollView>
                <BottomNextButton
                  label="다음"
                  onPress={step === 1 ? handleSendAuthCode : handleNextPress}
                  bottomInset={insets.bottom}
                  keyboardOffset={keyboardFooterOffset}
                  loading={isLoading}
                />
              </View>
            </ModalShield>
          </KeyboardAvoidingView>
        </DismissKeyboard>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "white" },
  contentContainer: { flex: 1 },
  innerContainer: { flex: 1, flexDirection: "column" },
  scrollFlex: { flex: 1, minHeight: 0 },
  scrollContent: { flexGrow: 1, paddingBottom: 24 },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#090A0A",
    marginLeft: 30,
    marginTop: 30,
    marginBottom: 40,
  },
  formContainer: { alignItems: "center" },
  inputWrapper: {
    width: "85%",
    height: 55,
    backgroundColor: "#F8F8F8",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E8E8E8",
    justifyContent: "center",
    paddingHorizontal: 15,
  },
  disabledInput: { backgroundColor: "#F0F0F0" },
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
  textInputReadOnly: {
    color: "#090A0A",
    fontFamily: APP_FONT_FAMILY,
  },
  inputGap: { height: 12 },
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
  passwordToggle: { padding: 5 },
  timerTextExpired: { color: "#D90000" },
  linkContainer: {
    flexDirection: "row",
    marginTop: 15,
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
    fontFamily: APP_FONT_FAMILY,
  },
  errorText: {
    width: "85%",
    marginTop: 4,
    paddingLeft: 5,
    color: "#FF1919",
    fontSize: 10,
    fontFamily: APP_FONT_FAMILY,
  },
  helperText: {
    width: "85%",
    marginTop: 4,
    paddingLeft: 5,
    color: "#969696",
    fontSize: 10,
    fontFamily: APP_FONT_FAMILY,
  },
});
