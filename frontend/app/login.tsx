import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StatusBar as RNStatusBar,
} from "react-native";
import { router } from "expo-router";
import { ThemedText } from "@/components/themed-text";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [autoLogin, setAutoLogin] = useState(false);

  const handleLogin = () => {
    console.log("로그인:", { email, password, autoLogin });
    // TODO: 실제 로그인 API 호출
    // router.replace('/(tabs)');
  };

  const handleSignup = () => {
    console.log("회원가입 클릭");
    router.push("/register");
  };

  const handleFindId = () => {
    console.log("아이디 찾기 클릭");
    // TODO: 아이디 찾기 페이지로 이동
  };

  const handleFindPassword = () => {
    console.log("비밀번호 찾기 클릭");
    // TODO: 비밀번호 찾기 페이지로 이동
  };

  return (
    <View style={styles.container}>
      <RNStatusBar barStyle="light-content" hidden={true} />
      <View style={styles.mainLayout}>
        {/* Top Blue Section (1/3) - Logo */}
        <View style={styles.topSection}>
          <View style={styles.logoContainer}>
            <View style={styles.logoWrapper}>
              <Image
                source={require("@/assets/images/logo.png")}
                style={styles.logo}
                contentFit="contain"
              />
            </View>
          </View>
        </View>

        {/* Bottom White Section (2/3) - Login Form */}
        <View style={styles.bottomSection}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.keyboardAvoidingContainer}
            keyboardVerticalOffset={0}
          >
            <View style={styles.contentContainer}>
              {/* Login Form Section */}
              <View style={styles.loginForm}>
                {/* Title */}
                <View style={styles.titleContainer}>
                  <ThemedText type="title" style={styles.title}>
                    계정에 로그인하세요!
                  </ThemedText>
                </View>

                {/* Input Fields */}
                <View style={styles.inputContainer}>
                  {/* Email Input */}
                  <View style={[styles.inputWrapper, styles.inputSpacing]}>
                    <TextInput
                      style={styles.input}
                      placeholder="이메일 아이디"
                      placeholderTextColor="#828282"
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoComplete="email"
                      autoCorrect={false}
                    />
                  </View>

                  {/* Password Input */}
                  <View style={styles.inputWrapper}>
                    <TextInput
                      style={[styles.input, styles.passwordInput]}
                      placeholder="비밀번호"
                      placeholderTextColor="#828282"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoComplete="password"
                      autoCorrect={false}
                    />
                    <Pressable
                      style={styles.passwordToggle}
                      onPress={() => setShowPassword(!showPassword)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Ionicons
                        name={showPassword ? "eye-off-outline" : "eye-outline"}
                        size={16}
                        color={showPassword ? "#2a3f96" : "#ACB5BB"}
                      />
                    </Pressable>
                  </View>
                </View>

                {/* Login Button */}
                <Pressable
                  style={({ pressed }) => [
                    styles.loginButton,
                    pressed && styles.loginButtonPressed,
                  ]}
                  onPress={handleLogin}
                >
                  <Text style={styles.loginButtonText}>로그인</Text>
                </Pressable>

                {/* Bottom Options */}
                <View style={styles.optionsContainer}>
                  <Pressable
                    style={styles.optionButton}
                    onPress={() => setAutoLogin(!autoLogin)}
                  >
                    <View style={styles.optionButtonContent}>
                      <View
                        style={[
                          styles.checkbox,
                          autoLogin && styles.checkboxChecked,
                        ]}
                      >
                        {autoLogin && (
                          <Ionicons name="checkmark" size={9} color="white" />
                        )}
                      </View>
                      <View style={{ marginLeft: 6 }} />
                      <Text style={styles.optionText}>자동로그인</Text>
                    </View>
                  </Pressable>

                  <Pressable style={styles.optionButton} onPress={handleFindId}>
                    <Text style={styles.optionText}>아이디 찾기</Text>
                  </Pressable>

                  <Pressable
                    style={styles.optionButton}
                    onPress={handleFindPassword}
                  >
                    <Text style={styles.optionText}>비밀번호 찾기</Text>
                  </Pressable>
                </View>
              </View>

              {/* Divider Line */}
              <View style={styles.dividerContainer}>
                <View style={styles.divider} />
              </View>

              {/* Signup Section */}
              <View style={styles.signupSection}>
                <View
                  style={[styles.signupTextContainer, styles.signupSpacing]}
                >
                  <Text style={styles.signupText}>
                    아이디가 없으신가요? 그러면{" "}
                    <Text style={styles.signupTextBold}>회원가입</Text> 버튼을
                    눌러
                  </Text>
                  <Text style={styles.signupText}>
                    'ANY-WAY'에 가입해보세요!
                  </Text>
                </View>

                <Pressable
                  style={({ pressed }) => [
                    styles.signupButton,
                    pressed && styles.signupButtonPressed,
                  ]}
                  onPress={handleSignup}
                >
                  <Text style={styles.signupButtonText}>회원가입</Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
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
  contentContainer: {
    flex: 1,
    paddingBottom: 20,
  },
  loginForm: {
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
    marginBottom: 24,
  },
  inputWrapper: {
    position: "relative",
  },
  inputSpacing: {
    marginBottom: 22,
  },
  input: {
    width: "100%",
    height: 40,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    fontSize: 14,
    color: "#000",
  },
  passwordInput: {
    paddingRight: 40,
  },
  passwordToggle: {
    position: "absolute",
    right: 4,
    top: "50%",
    transform: [{ translateY: -18 }],
    width: 36,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
  },
  loginButton: {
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
    marginBottom: 16,
  },
  loginButtonPressed: {
    backgroundColor: "#1f2f70",
    opacity: 0.9,
  },
  loginButtonText: {
    fontSize: 14,
    fontWeight: "500",
    color: "rgba(255,255,255,0.9)",
  },
  optionsContainer: {
    width: 327,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  optionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  optionButtonContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  checkbox: {
    width: 13,
    height: 13,
    borderWidth: 1,
    borderColor: "#828282",
    backgroundColor: "#ededed",
    borderRadius: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  checkboxChecked: {
    backgroundColor: "#2a3f96",
    borderColor: "#2a3f96",
  },
  optionText: {
    fontSize: 11,
    fontWeight: "500",
    color: "rgba(0,0,0,0.7)",
    textAlign: "center",
  },
  dividerContainer: {
    paddingHorizontal: 4,
    marginTop: 40,
  },
  divider: {
    width: "100%",
    height: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  signupSection: {
    paddingHorizontal: 24,
    flexDirection: "column",
    alignItems: "center",
    paddingBottom: 20,
    marginTop: 32,
  },
  signupSpacing: {
    marginBottom: 10,
  },
  signupTextContainer: {
    alignItems: "center",
  },
  signupText: {
    fontSize: 12,
    color: "#828282",
    textAlign: "center",
  },
  signupTextBold: {
    fontWeight: "700",
    color: "#4e4e4e",
  },
  signupButton: {
    width: 327,
    height: 40,
    backgroundColor: "#2a3f96",
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  signupButtonPressed: {
    backgroundColor: "#1f2f70",
    opacity: 0.9,
  },
  signupButtonText: {
    fontSize: 14,
    fontWeight: "500",
    color: "rgba(255,255,255,0.9)",
  },
});
