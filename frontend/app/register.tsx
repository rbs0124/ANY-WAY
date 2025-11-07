import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Platform,
  Pressable,
  StatusBar as RNStatusBar,
  LayoutAnimation,
  UIManager,
  Keyboard,
} from "react-native";
import { Stack, router } from "expo-router";
import { Image } from "expo-image";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function RegisterScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pwCheck, setPwCheck] = useState("");
  const [studentId, setStudentId] = useState("");
  const [phone, setPhone] = useState("");
  const [birth, setBirth] = useState("");
  const [department, setDepartment] = useState("");
  const [currentStep, setCurrentStep] = useState(0);

  const passwordRef = useRef<TextInput>(null);
  const pwCheckRef = useRef<TextInput>(null);
  const studentIdRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);
  const birthRef = useRef<TextInput>(null);
  const departmentRef = useRef<TextInput>(null);

  useEffect(() => {
    if (currentStep === 1) passwordRef.current?.focus();
    if (currentStep === 2) pwCheckRef.current?.focus();
    if (currentStep === 3) studentIdRef.current?.focus();
    if (currentStep === 4) phoneRef.current?.focus();
    if (currentStep === 5) birthRef.current?.focus();
    if (currentStep === 6) departmentRef.current?.focus();

    if (currentStep === 7) {
      Keyboard.dismiss();
    }
  }, [currentStep]);

  const nextStep = (step: number) => {
    if (currentStep < step) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setCurrentStep(step);
    }
  };

  const handleRegister = () => {
    console.log("회원가입 시도");
    // router.back(); // 가입 완료 후 뒤로가기
  };

  return (
    <View style={styles.container}>
      <RNStatusBar
        barStyle="dark-content"
        backgroundColor="transparent"
        translucent={true}
      />
      {/* 상단 헤더 (뒤로가기 버튼용) */}
      <Stack.Screen
        options={{
          headerShown: true,
          headerTransparent: true,
          headerTitle: "",
          headerTintColor: "#000", // 뒤로가기 화살표 색상
        }}
      />

      <View style={styles.mainLayout}>
        {/* Top Section (1/3) - Logo */}
        <View style={styles.topSection}>
          <View style={styles.logoContainer}>
            <View style={styles.logoWrapper}>
              {/* 로고 이미지 경로 확인 필요 */}
              <Image
                source={require("@/assets/images/logo.png")}
                style={styles.logo}
                contentFit="contain"
              />
            </View>
          </View>
        </View>

        {/* Bottom White Section (2/3) - Register Form */}
        <View style={styles.bottomSection}>
          <View style={styles.formContainer}>
            {/* Title */}
            <View style={styles.titleContainer}>
              <Text style={styles.title}>회원가입</Text>
            </View>

            {/* Input Fields Container (Width 327) */}
            <View style={styles.inputContainer}>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.input}
                  placeholder="학교 이메일"
                  placeholderTextColor="#828282"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  onSubmitEditing={() => nextStep(1)}
                  blurOnSubmit={false}
                />
              </View>
              {currentStep >= 1 && (
                <View style={styles.inputWrapper}>
                  <TextInput
                    ref={passwordRef}
                    style={styles.input}
                    placeholder="비밀번호"
                    placeholderTextColor="#828282"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoCapitalize="none"
                    onSubmitEditing={() => nextStep(2)}
                    blurOnSubmit={false}
                  />
                </View>
              )}
              {currentStep >= 2 && (
                <View style={styles.inputWrapper}>
                  <TextInput
                    ref={pwCheckRef}
                    style={styles.input}
                    placeholder="비밀번호 확인"
                    placeholderTextColor="#828282"
                    value={pwCheck}
                    onChangeText={setPwCheck}
                    secureTextEntry
                    autoCapitalize="none"
                    onSubmitEditing={() => nextStep(3)}
                    blurOnSubmit={false}
                  />
                </View>
              )}
              {currentStep >= 3 && (
                <View style={styles.inputWrapper}>
                  <TextInput
                    ref={studentIdRef}
                    style={styles.input}
                    placeholder="학번"
                    placeholderTextColor="#828282"
                    value={studentId}
                    onChangeText={setStudentId}
                    onSubmitEditing={() => nextStep(4)}
                    blurOnSubmit={false}
                  />
                </View>
              )}
              {currentStep >= 4 && (
                <View style={styles.inputWrapper}>
                  <TextInput
                    ref={phoneRef}
                    style={styles.input}
                    placeholder="전화번호"
                    placeholderTextColor="#828282"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    onSubmitEditing={() => nextStep(5)}
                    blurOnSubmit={false}
                  />
                </View>
              )}
              {currentStep >= 5 && (
                <View style={styles.inputWrapper}>
                  <TextInput
                    ref={birthRef}
                    style={styles.input}
                    placeholder="생년월일"
                    placeholderTextColor="#828282"
                    value={birth}
                    onChangeText={setBirth}
                    keyboardType="number-pad"
                    onSubmitEditing={() => nextStep(6)}
                    blurOnSubmit={false}
                  />
                </View>
              )}
              {currentStep >= 6 && (
                <View style={[styles.inputWrapper, { marginBottom: 30 }]}>
                  <TextInput
                    ref={departmentRef}
                    style={styles.input}
                    placeholder="학과"
                    placeholderTextColor="#828282"
                    value={department}
                    onChangeText={setDepartment}
                    returnKeyType="done"
                    onSubmitEditing={() => nextStep(7)}
                    blurOnSubmit={true}
                  />
                </View>
              )}
            </View>

            {currentStep >= 7 && (
              <Pressable
                style={({ pressed }) => [
                  styles.registerButton,
                  pressed && styles.registerButtonPressed,
                ]}
                onPress={handleRegister}
              >
                <Text style={styles.registerButtonText}>가입하기</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#2a3f96",
  },
  mainLayout: {
    flex: 1,
    flexDirection: "column",
  },
  topSection: {
    flex: 1,
    backgroundColor: "#2a3f96",
    alignItems: "center",
    justifyContent: "center",
  },
  logoContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  logoWrapper: {
    width: 300,
    height: 300,
    marginTop: 20,
  },
  logo: {
    width: "100%",
    height: "100%",
  },
  bottomSection: {
    flex: 2,
    backgroundColor: "#fff",
    borderTopLeftRadius: 63,
    borderTopRightRadius: 63,
    overflow: "hidden",
  },
  keyboardAvoidingContainer: {
    flex: 1,
  },
  formContainer: {
    flexDirection: "column",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 40,
  },
  titleContainer: {
    marginBottom: 28,
  },
  title: {
    fontSize: 20,
    fontWeight: "600",
    color: "#000",
    textAlign: "center",
  },
  inputContainer: {
    width: 327,
    marginBottom: -18,
  },
  inputWrapper: {
    marginBottom: 12,
  },
  input: {
    width: "100%",
    height: 40,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 8,
    paddingHorizontal: 16,
    fontSize: 14,
    color: "#000",
  },
  registerButton: {
    width: 327,
    height: 40,
    backgroundColor: "#2a3f96",
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  registerButtonPressed: {
    opacity: 0.8,
  },
  registerButtonText: {
    fontSize: 14,
    fontWeight: "500",
    color: "rgba(255,255,255,0.9)",
  },
});
