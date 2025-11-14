import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  Dimensions,
  Platform,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Keyboard,
  ActivityIndicator,
} from "react-native";
import { router, Stack } from "expo-router";

const API_BASE_URL = "http://10.0.2.2:8000";

const { width } = Dimensions.get("window");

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
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [authCode, setAuthCode] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [studentId, setStudentId] = useState("");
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

  const [timer, setTimer] = useState(300);
  const [isResendDisabled, setIsResendDisabled] = useState(false);

  useEffect(() => {
    if (step !== 2 || timer === 0) {
      return;
    }
    const intervalId = setInterval(() => {
      setTimer((prevTimer) => (prevTimer > 0 ? prevTimer - 1 : 0));
    }, 1000);
    return () => clearInterval(intervalId);
  }, [step, timer]);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds < 10 ? "0" : ""}${remainingSeconds}`;
  };

  const sendCodeApi = async (isResend = false) => {
    if (!email || !email.endsWith("@gs.anyang.ac.kr")) {
      setEmailError("※ 학교 이메일(@gs.anyang.ac.kr)을 입력해주세요.");
      return false;
    }
    setEmailError(null);

    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/users/signup/email/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email }),
      });
      const data = await response.json();

      if (response.ok) {
        if (!isResend) {
          Alert.alert("알림", data.message || "인증코드가 발송되었습니다.");
        }
        return true;
      } else {
        console.error("1단계 전송 오류. Backend response:", data);
        let errorMessage = "※ 알 수 없는 오류가 발생했습니다.";
        if (data.email && Array.isArray(data.email) && data.email.length > 0) {
          errorMessage = `※ ${data.email[0]}`;
        } else if (data.detail) {
          errorMessage = `※ ${data.detail}`;
        } else if (data.error) {
          errorMessage = `※ ${data.error}`;
        }
        setEmailError(errorMessage);
        return false;
      }
    } catch (error) {
      console.error("1단계 전송 오류:", error);
      Alert.alert("오류", "서버와 통신할 수 없습니다. (네트워크/방화벽 확인)");
      return false;
    } finally {
      setIsLoading(false);
    }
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
    const success = await sendCodeApi(true);

    if (success) {
      setTimer(300);
      Alert.alert("알림", "인증코드가 재발송되었습니다.");
    }

    setTimeout(() => {
      setIsResendDisabled(false);
    }, 10000);
  };

  const handleNextPress = async () => {
    setIsLoading(true);

    if (step === 2) {
      setAuthCodeError(null);

      if (!authCode) {
        setAuthCodeError("※ 인증코드를 입력해주세요.");
        setIsLoading(false);
        return;
      }
      try {
        const response = await fetch(
          `${API_BASE_URL}/users/signup/email/verify/`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: email,
              auth_code: authCode,
            }),
          }
        );
        const data = await response.json();
        if (response.ok) {
          Alert.alert("알림", data.message || "인증에 성공했습니다.");
          setAuthCode("");
          setStep(3);
        } else {
          setAuthCodeError(
            data.error || "※ 인증코드가 올바르지 않거나 만료되었습니다."
          );
        }
      } catch (error) {
        console.error("2단계 인증 오류:", error);
        Alert.alert("오류", "서버와 통신할 수 없습니다.");
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (step === 3) {
      setPasswordHelperType("helper");
      setPasswordConfirmError(null);
      setStudentIdError(null);
      setEmailError(null);
      let hasError = false;

      if (!password || password.length < 4 || password.length > 12) {
        setPasswordHelperType("error");
        hasError = true;
      }

      if (!passwordConfirm) {
        setPasswordConfirmError("※ 비밀번호 확인을 입력해주세요.");
        hasError = true;
      }
      if (!studentId) {
        setStudentIdError("※ 학번을 입력해주세요.");
        hasError = true;
      }

      const studentIdRegex = /^\d{4}[A-Z]{1}\d{4}$/;
      if (studentId && !studentIdRegex.test(studentId)) {
        setStudentIdError("※ 학번 형식이 올바르지 않습니다.");
        hasError = true;
      }

      if (password && passwordConfirm && password !== passwordConfirm) {
        setPasswordConfirmError("※ 비밀번호가 일치하지 않습니다.");
        hasError = true;
      }

      if (hasError) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/users/signup/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email,
            password: password,
            password_confirm: passwordConfirm,
            nickname: studentId,
          }),
        });

        const data = await response.json();

        if (response.ok) {
          router.replace("/registerSuccess");
        } else {
          console.error("Signup failed (HTTP 400). Backend response:", data);
          if (data.nickname) {
            setStudentIdError(`※ ${data.nickname[0]}`);
          } else if (data.email) {
            setEmailError(`※ ${data.email[0]}`);
          } else if (
            data.password &&
            Array.isArray(data.password) &&
            data.password.length > 0
          ) {
            setPasswordHelperType("error");
          } else {
            Alert.alert("오류", data.error || "회원가입에 실패했습니다.");
          }
        }
      } catch (error) {
        console.error("3단계 가입 오류:", error);
        Alert.alert("오류", "서버와 통신할 수 없습니다.");
      } finally {
        setIsLoading(false);
      }
      return;
    }
  };

  const renderInput = (
    label: string,
    value: string,
    onChangeText: (text: string) => void,
    placeholder: string,
    keyboardType: any = "default",
    editable: boolean = true,
    rightElement?: React.ReactNode,
    isLastInputOfStep: boolean = false,
    secureTextEntry: boolean = false
  ) => (
    <View style={[styles.inputWrapper, !editable && styles.disabledInput]}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={styles.inputInnerContainer}>
        <TextInput
          style={[styles.textInput, !editable && { color: "#969696" }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={editable ? placeholder : ""}
          placeholderTextColor="#C4C4C4"
          keyboardType={keyboardType}
          editable={editable}
          autoCapitalize="none"
          secureTextEntry={secureTextEntry}
          onSubmitEditing={isLastInputOfStep ? handleNextPress : undefined}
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
      <SafeAreaView style={styles.safeArea}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.contentContainer}
          >
            <Text style={styles.title}>회원가입</Text>
            <View style={styles.formContainer}>
              {step === 1 && (
                <>
                  {renderInput(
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
                      <Text style={styles.inlineButtonText}>코드 발송</Text>
                    </TouchableOpacity>,
                    true
                  )}
                  <InfoText message={emailError} type="error" />
                </>
              )}
              {step === 2 && (
                <>
                  {renderInput(
                    "학교 이메일",
                    email,
                    () => {},
                    "",
                    "email-address",
                    false
                  )}
                  <InfoText message={emailError} type="error" />
                  <View style={styles.inputGap} />
                  {renderInput(
                    "인증코드",
                    authCode,
                    (text) => {
                      setAuthCode(text);
                      if (authCodeError) setAuthCodeError(null);
                    },
                    "인증코드 6자리",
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
                        {isResendDisabled ? " 10초 후 재시도" : " 재발송"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
              {step === 3 && (
                <>
                  {renderInput(
                    "학교 이메일",
                    email,
                    () => {},
                    "",
                    "email-address",
                    false
                  )}
                  <InfoText message={emailError} type="error" />
                  <View style={styles.inputGap} />
                  {renderInput(
                    "인증코드",
                    authCode,
                    () => {},
                    "인증 완료",
                    "number-pad",
                    false
                  )}
                  <View style={styles.inputGap} />
                  {renderInput(
                    "비밀번호 설정",
                    password,
                    (text) => {
                      setPassword(text);
                      if (passwordHelperType === "error")
                        setPasswordHelperType("helper");
                      if (passwordConfirmError) setPasswordConfirmError(null);
                    },
                    "비밀번호 (4~12자리)",
                    "default",
                    !isLoading,
                    undefined,
                    false,
                    true
                  )}
                  <InfoText
                    message={
                      "※ 비밀번호는 영문, 숫자를 포함한 4~12자로 입력해 주세요"
                    }
                    type={passwordHelperType}
                  />
                  <View style={styles.inputGap} />
                  {renderInput(
                    "비밀번호 재확인",
                    passwordConfirm,
                    (text) => {
                      setPasswordConfirm(text);
                      if (passwordConfirmError) setPasswordConfirmError(null);
                    },
                    "비밀번호 다시 입력",
                    "default",
                    !isLoading,
                    undefined,
                    false,
                    true
                  )}
                  <InfoText message={passwordConfirmError} type="error" />
                  <View style={styles.inputGap} />
                  {renderInput(
                    "학번 (닉네임으로 사용됨)",
                    studentId,
                    (text) => {
                      setStudentId(text);
                      if (studentIdError) setStudentIdError(null);
                    },
                    "학번 (예: 2024A1234)",
                    "default",
                    !isLoading,
                    undefined,
                    true
                  )}
                  <InfoText message={studentIdError} type="error" />
                </>
              )}
            </View>
          </KeyboardAvoidingView>
        </TouchableWithoutFeedback>
        <TouchableOpacity
          style={[styles.nextButton, isLoading && styles.disabledButton]}
          onPress={step === 1 ? handleSendAuthCode : handleNextPress}
          activeOpacity={0.8}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" style={{ marginBottom: 10 }} />
          ) : (
            <Text style={styles.nextButtonText}>
                {step === 3 ? "완료" : "다음"}
            </Text>
          )}
        </TouchableOpacity>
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
    position: "absolute",
    bottom: 0,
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
    marginBottom: 10,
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
