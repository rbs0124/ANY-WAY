import React, { useState } from "react";
import { TextInput, Button, StyleSheet, Alert } from "react-native";
import { useRouter } from "expo-router";
import { ThemedView } from "@/components/themed-view";
import { ThemedText } from "@/components/themed-text";
import { useThemeColor } from "@/hooks/use-theme-color";
import { API_BASE_URL } from "@/constants/api";
import {
  APP_FONT_FAMILY,
  TEXT_INPUT_OUTLINE_RESET,
} from "@/constants/typography";

export default function RequestScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const inputBg = useThemeColor({}, "background");
  const inputColor = useThemeColor({}, "text");
  type ApiResponse = { detail?: string };

  const validateEmail = (value: string) => {
    const re = /^[\w.-]+@[\w.-]+$/;
    return re.test(value) && value.toLowerCase().endsWith("@gs.anyang.ac.kr");
  };

  const onRequest = async () => {
    if (!validateEmail(email)) {
      Alert.alert("오류", "학교 이메일(@gs.anyang.ac.kr)을 입력해 주세요.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/users/password/request/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const contentType = res.headers.get("content-type") || "";
      console.log(
        "password request res.status=",
        res.status,
        "content-type=",
        contentType,
      );

      if (contentType.includes("application/json")) {
        const json = (await res.json()) as ApiResponse;
        Alert.alert(res.ok ? "성공" : "오류", json.detail || "응답이 없습니다");
        if (res.ok) {
          router.push(
            `/password/Verify?email=${encodeURIComponent(email)}` as any,
          );
        }
      } else {
        const text = await res.text();
        console.warn(
          "Non-JSON response from password request:",
          text.slice(0, 200),
        );
        Alert.alert(
          "오류",
          `서버가 JSON 대신 HTML을 반환했습니다. 상태: ${res.status}\n${text.slice(0, 500)}`,
        );
      }
    } catch (err) {
      Alert.alert("오류", String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ThemedText type="title">비밀번호 재설정 - 이메일 입력</ThemedText>
      <TextInput
        style={[styles.input, { backgroundColor: inputBg, color: inputColor }]}
        placeholder="학교 이메일(@gs.anyang.ac.kr)"
        placeholderTextColor={inputColor}
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      <Button
        title={loading ? "요청 중..." : "인증코드 발송"}
        onPress={onRequest}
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
