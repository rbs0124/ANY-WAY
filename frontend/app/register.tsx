import React, { useState } from "react";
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
} from "react-native";
import { router, Stack } from "expo-router";

const { width } = Dimensions.get("window");

export default function RegisterScreen() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [authCode, setAuthCode] = useState("");
  const [studentId, setStudentId] = useState("");

  const handleNextPress = () => {
    if (step === 1) {
      console.log(`Step 1 완료: 이메일(${email})`);
      setStep(2);
    } else if (step === 2) {
      console.log(`Step 2 완료: 인증코드(${authCode})`);
      setStep(3);
    } else {
      console.log(`Step 3 완료: 학번(${studentId}), 이메일(${email})`);
      Alert.alert("알림", "회원가입이 완료되었습니다.", [
        {
          text: "확인",
          onPress: () => router.push("/login"),
        },
      ]);
    }
  };

  const handleSendAuthCode = () => {
    Alert.alert("알림", "인증코드가 전송되었습니다.");
    if (step === 1) setStep(2);
  };

  const handleResendAuthCode = () => {
    Alert.alert("알림", "인증코드가 재발송되었습니다.");
  };

  const renderInput = (
    label: string,
    value: string,
    onChangeText: (text: string) => void,
    placeholder: string,
    keyboardType: any = "default",
    editable: boolean = true,
    rightElement?: React.ReactNode,
    isLastInputOfStep: boolean = false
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
      {/* expo-router 방식의 헤더 숨김 처리 */}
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
                    setEmail,
                    "example@univ.ac.kr",
                    "email-address",
                    true,
                    undefined,
                    true
                  )}
                  <View style={styles.linkContainer}>
                    <TouchableOpacity onPress={handleSendAuthCode}>
                      <Text style={styles.linkTextBold}>인증코드 전송</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}

              {step === 2 && (
                <>
                  {renderInput(
                    "인증코드",
                    authCode,
                    setAuthCode,
                    "인증코드 6자리",
                    "number-pad",
                    true,
                    <Text style={styles.timerText}>5:00</Text>,
                    true
                  )}
                  <View style={styles.inputGap} />
                  {renderInput(
                    "학교 이메일",
                    email,
                    setEmail,
                    "",
                    "email-address",
                    false
                  )}

                  <View style={styles.linkContainer}>
                    <Text style={styles.linkTextLabel}>
                      인증코드가 오지 않았다면?{" "}
                    </Text>
                    <TouchableOpacity onPress={handleResendAuthCode}>
                      <Text style={styles.linkTextBold}>재발송</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}

              {step === 3 && (
                <>
                  {renderInput(
                    "학번",
                    studentId,
                    setStudentId,
                    "학번을 입력하세요",
                    "default",
                    true,
                    undefined,
                    true
                  )}
                  <View style={styles.inputGap} />

                  {renderInput(
                    "인증코드",
                    authCode,
                    setAuthCode,
                    "",
                    "number-pad",
                    false
                  )}
                  <View style={styles.inputGap} />

                  {renderInput(
                    "학교 이메일",
                    email,
                    setEmail,
                    "",
                    "email-address",
                    false
                  )}
                </>
              )}
            </View>
          </KeyboardAvoidingView>
        </TouchableWithoutFeedback>

        <TouchableOpacity
          style={styles.nextButton}
          onPress={handleNextPress}
          activeOpacity={0.8}
        >
          <Text style={styles.nextButtonText}>
            {step === 3 ? "완료" : "다음"}
          </Text>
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
  timerText: {
    fontSize: 14,
    color: "#090A0A",
    fontWeight: "500",
    marginRight: 5,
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
});
