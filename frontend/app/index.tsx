import { router } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [autoLogin, setAutoLogin] = useState(false);

  const handleLogin = () => {
    // router.replace("/(tabs)");
    router.push("/chat");// 채팅방 테스트를 위해 이동
  };
  const handleSignup = () => router.push("/register");
  const handleFindPassword = () => console.log("비번 찾기");

  return (
        <View style={styles.container}>
            {/* 상단 섹션 (로고 영역) */}
            <View style={styles.topSection}>
                <View style={styles.logoContainer}>
                    <View style={styles.logoWrapper}>
                        {/* 로고 이미지가 들어갈 자리 (빈 박스로 표시) */}
                        <View style={{ width: '100%', height: '100%', backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 20 }} />
                    </View>
                </View>
            </View>

            {/* 하단 섹션 (입력 폼 영역) */}
            <View style={styles.bottomSection}>
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.keyboardAvoidingContainer}>
                    <ScrollView contentContainerStyle={styles.contentContainer}>
                        
                        <View style={styles.loginForm}>
                            <View style={styles.titleContainer}>
                                <Text style={styles.title}>로그인</Text>
                            </View>

                            {/* 이메일 입력창 */}
                            <View style={styles.inputContainer}>
                                <TextInput 
                                    style={styles.input}
                                    placeholder="이메일"
                                    value={email}
                                    onChangeText={setEmail}
                                    autoCapitalize="none"
                                />
                            </View>

                            {/* 비밀번호 입력창 */}
                            <View style={styles.inputContainer}>
                                <View style={styles.inputWrapper}>
                                    <TextInput 
                                        style={[styles.input, styles.passwordInput]}
                                        placeholder="비밀번호"
                                        secureTextEntry={!showPassword}
                                        value={password}
                                        onChangeText={setPassword}
                                    />
                                    {/* 눈 모양 아이콘 자리 (텍스트로 대체) */}
                                    <TouchableOpacity style={styles.passwordToggle} onPress={() => setShowPassword(!showPassword)}>
                                        <Text style={{fontSize: 12, color: '#888'}}>{showPassword ? "숨김" : "보기"}</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>

                            {/* 로그인 버튼 */}
                            <TouchableOpacity style={styles.loginButton} onPress={handleLogin}>
                                <Text style={styles.loginButtonText}>로그인</Text>
                            </TouchableOpacity>

                            {/* 회원가입 버튼 */}
                            <View style={styles.signupSection}>
                                <TouchableOpacity onPress={handleSignup}>
                                    <Text style={styles.signupText}>계정이 없으신가요? <Text style={styles.signupTextBold}>회원가입</Text></Text>
                                </TouchableOpacity>
                            </View>

                            {/* [개발자용 임시 버튼]  */}
                            <View style={{ marginTop: 30, alignItems: 'center', borderTopWidth: 1, borderColor: '#eee', paddingTop: 20, width: '100%' }}>
                                <Text style={{ fontSize: 12, color: '#FF5722', fontWeight: 'bold', marginBottom: 5 }}>
                                    ⚠️ 개발자 테스트용 (삭제 예정)
                                </Text>
                                <TouchableOpacity 
                                    onPress={() => router.push("/chat")}
                                    style={{ 
                                        backgroundColor: '#FFF3E0', 
                                        borderColor: '#FF5722', 
                                        borderWidth: 2, 
                                        borderStyle: 'dashed',
                                        paddingHorizontal: 24, 
                                        paddingVertical: 12, 
                                        borderRadius: 8,
                                    }}
                                >
                                    <Text style={{ color: '#FF5722', fontWeight: 'bold' }}>
                                        채팅방 바로가기
                                    </Text>
                                </TouchableOpacity>
                            </View>

                          </View>
                    </ScrollView>
                </KeyboardAvoidingView>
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
