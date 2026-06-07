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
  Alert,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { DismissKeyboard } from "@/components/DismissKeyboard";
import { ThemedText } from "@/components/themed-text";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useAuth } from "../context/AuthContext";
import {
  API_ORIGIN,
  getApiDebugInfo,
  getLoginRequestUrl,
} from "@/constants/api";
import {
  APP_FONT_FAMILY,
  TEXT_INPUT_OUTLINE_RESET,
} from "@/constants/typography";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [autoLogin, setAutoLogin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loginErrorText, setLoginErrorText] = useState<string | null>(null);
  const { login, isProcessing } = useAuth();

  const loginBusy = isProcessing || submitting;

  const handleLogin = async () => {
    if (loginBusy) return;

    if (!email.trim() || !password) {
      Alert.alert("알림", "이메일과 비밀번호를 입력해주세요.");
      return;
    }

    setLoginErrorText(null);
    setSubmitting(true);
    const finalLoginUrl = getLoginRequestUrl();
    console.log("[login] 최종 요청 엔드포인트 URL (화면):", finalLoginUrl);
    console.log("[login screen] submit", {
      ...getApiDebugInfo(),
      loginUrl: finalLoginUrl,
      phase: "handleLogin_before_auth_login",
    });
    try {
      const result = await login(email, password, autoLogin);

      if (result.success) {
        router.replace("/(tabs)");
        return;
      }

      const message =
        result.error?.trim() || "로그인에 실패했습니다. 정보를 확인해주세요.";
      setLoginErrorText(message);
      Alert.alert("로그인 실패", message);
    } catch (error) {
      console.error("[login screen] 예외 (화면 catch)", error);
      const message =
        error instanceof Error
          ? error.message
          : "잠시 후 다시 시도해주세요.";
      setLoginErrorText(message);
      Alert.alert("통신 오류", message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignup = () => router.push("/agreement");
  const handleFindPassword = () => router.push("/password?mode=find");

  return (
    <View style={styles.container}>
      <RNStatusBar barStyle="light-content" hidden={true} />
      <DismissKeyboard>
        <View style={styles.mainLayout}>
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

          <View style={styles.bottomSection}>
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : undefined}
              style={styles.keyboardAvoidingContainer}
            >
              <View style={styles.contentContainer}>
                <View style={styles.loginForm}>
                  <View style={styles.titleContainer}>
                    <ThemedText type="title" style={styles.title}>
                      계정에 로그인하세요!
                    </ThemedText>
                  </View>

                  <View style={styles.inputContainer}>
                    <View style={[styles.inputWrapper, styles.inputSpacing]}>
                      <TextInput
                        style={styles.input}
                        placeholder="이메일 아이디"
                        placeholderTextColor="#828282"
                        value={email}
                        onChangeText={(t) => {
                          setEmail(t);
                          if (loginErrorText) setLoginErrorText(null);
                        }}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                    </View>

                    <View style={styles.inputWrapper}>
                      <TextInput
                        style={[styles.input, styles.passwordInput]}
                        placeholder="비밀번호"
                        placeholderTextColor="#828282"
                        value={password}
                        onChangeText={(t) => {
                          setPassword(t);
                          if (loginErrorText) setLoginErrorText(null);
                        }}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <Pressable
                        style={styles.passwordToggle}
                        onPress={() => setShowPassword(!showPassword)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Ionicons
                          name={
                            showPassword ? "eye-off-outline" : "eye-outline"
                          }
                          size={16}
                          color={showPassword ? "#2a3f96" : "#ACB5BB"}
                        />
                      </Pressable>
                    </View>
                  </View>

                  {loginErrorText ? (
                    <Text style={styles.inlineErrorText}>{loginErrorText}</Text>
                  ) : null}

                  <Pressable
                    style={({ pressed }) => [
                      styles.loginButton,
                      (pressed || loginBusy) && styles.loginButtonPressed,
                    ]}
                    onPress={handleLogin}
                    disabled={loginBusy}
                  >
                    {loginBusy ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.loginButtonText}>로그인</Text>
                    )}
                  </Pressable>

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

                    <Pressable
                      style={styles.optionButton}
                      onPress={handleFindPassword}
                    >
                      <Text style={styles.optionText}>비밀번호 찾기</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={styles.dividerContainer}>
                  <View style={styles.divider} />
                </View>

                <View style={styles.signupSection}>
                  <View
                    style={[styles.signupTextContainer, styles.signupSpacing]}
                  >
                    <Text style={styles.signupText}>
                      아이디가 없으신가요? 그러면
                      <Text style={styles.signupTextBold}> 회원가입</Text>{" "}
                      버튼을 눌러
                    </Text>
                    <Text style={styles.signupText}>
                      ANY-WAY에 가입해보세요!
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
      </DismissKeyboard>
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
    width: "100%",
  },
  logoWrapper: {
    width: "70%",
    aspectRatio: 1,
    marginTop: 20,
    maxWidth: 350,
    maxHeight: 350,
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
    width: "100%",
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
    fontFamily: APP_FONT_FAMILY,
  },
  inputContainer: {
    width: "80%",
    marginBottom: 24,
    maxWidth: 400,
  },
  inputWrapper: {
    position: "relative",
    width: "100%",
  },
  inlineErrorText: {
    width: "80%",
    maxWidth: 400,
    marginBottom: 12,
    fontSize: 13,
    color: "#c62828",
    textAlign: "center",
    fontFamily: APP_FONT_FAMILY,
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
    fontFamily: APP_FONT_FAMILY,
    ...TEXT_INPUT_OUTLINE_RESET,
  },
  passwordInput: {
    paddingRight: 40,
  },
  passwordToggle: {
    position: "absolute",
    right: 4,
    top: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    width: 36,
  },
  loginButton: {
    width: "80%",
    maxWidth: 400,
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
    fontFamily: APP_FONT_FAMILY,
  },
  optionsContainer: {
    width: "80%",
    maxWidth: 400,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  optionButton: {
    flexDirection: "row",
    alignItems: "center",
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
    fontFamily: APP_FONT_FAMILY,
  },
  dividerContainer: {
    width: "100%",
    alignItems: "center",
    marginTop: 40,
  },
  divider: {
    width: "80%",
    maxWidth: 400,
    height: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  signupSection: {
    width: "100%",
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
    fontFamily: APP_FONT_FAMILY,
  },
  signupTextBold: {
    fontWeight: "700",
    color: "#4e4e4e",
    fontFamily: APP_FONT_FAMILY,
  },
  signupButton: {
    width: "80%",
    maxWidth: 400,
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
    fontFamily: APP_FONT_FAMILY,
  },
});
