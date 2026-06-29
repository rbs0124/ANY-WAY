import React, { useState } from "react";
import { TextInput, Button, StyleSheet, Alert } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { ThemedView } from "@/components/themed-view";
import { ThemedText } from "@/components/themed-text";
import { useThemeColor } from "@/hooks/use-theme-color";
import { API_BASE_URL } from "@/constants/api";
import {
  APP_FONT_FAMILY,
  TEXT_INPUT_OUTLINE_RESET,
} from "@/constants/typography";

const passwordRegex =
  /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]{8,12}$/;

export default function ConfirmScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams() as { email?: string };
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  type ApiResponse = { detail?: string };
  const inputBg = useThemeColor({}, "background");
  const inputColor = useThemeColor({}, "text");

  const onConfirm = async () => {
    if (!passwordRegex.test(password)) {
      Alert.alert("오류", "비밀번호는 영문, 숫자를 포함한 8~12자여야 합니다.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/users/password/confirm/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, new_password: password }),
      });
      const json = (await res.json()) as ApiResponse;
      if (res.ok) {
        Alert.alert("성공", json.detail || "비밀번호가 변경되었습니다.", [
          { text: "홈으로 이동", onPress: () => router.replace("/") },
        ]);
      } else {
        Alert.alert("오류", json.detail || "비밀번호 변경 실패");
      }
    } catch (err) {
      Alert.alert("오류", String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ThemedText type="title">새 비밀번호 입력</ThemedText>
      <TextInput
        style={[styles.input, { backgroundColor: inputBg, color: inputColor }]}
        placeholder="새 비밀번호"
        placeholderTextColor={inputColor}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      <Button
        title={loading ? "처리중..." : "비밀번호 변경"}
        onPress={onConfirm}
        disabled={loading}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    justifyContent: "center",
  },
  title: {
    fontSize: 18,
    marginBottom: 12,
    textAlign: "center",
    fontFamily: APP_FONT_FAMILY,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    padding: 8,
    marginBottom: 12,
    borderRadius: 4,
    fontFamily: APP_FONT_FAMILY,
    ...TEXT_INPUT_OUTLINE_RESET,
  },
});
