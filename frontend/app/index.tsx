//import { Redirect } from "expo-router";

import { router } from "expo-router";
import { useState } from "react";
import {
    StyleSheet
} from "react-native";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [autoLogin, setAutoLogin] = useState(false);

  const handleLogin = () => {
    router.replace("/(tabs)");
  };
  const handleSignup = () => router.push("/register");
  const handleFindPassword = () => console.log("비번 찾기");

// [테스트용] 주석 풀면 로그인 없이 바로 채팅방으로 이동(chat기능 테스트 시 필요해서 만듦)
// return <Redirect href="/chat" />;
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
  },
  signupTextBold: {
    fontWeight: "700",
    color: "#4e4e4e",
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
  },
});
