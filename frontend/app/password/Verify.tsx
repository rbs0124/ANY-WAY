import React, { useEffect, useState } from "react";
import { TextInput, Button, StyleSheet, Alert, View } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { ThemedView } from "@/components/themed-view";
import { ThemedText } from "@/components/themed-text";
import { useThemeColor } from "@/hooks/use-theme-color";
import { API_BASE_URL } from "@/constants/api";
import {
  APP_FONT_FAMILY,
  TEXT_INPUT_OUTLINE_RESET,
} from "@/constants/typography";

export default function VerifyScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams() as { email?: string };
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputBg = useThemeColor({}, "background");
  const inputColor = useThemeColor({}, "text");
  type ApiResponse = { detail?: string };

  useEffect(() => {
    let timer: number | null = null;
    if (cooldown > 0) {
      timer = setInterval(
        () => setCooldown((c) => c - 1),
        1000,
      ) as unknown as number;
    }
    return () => {
      if (timer !== null) clearInterval(timer as number);
    };
  }, [cooldown]);

  const onVerify = async () => {
    if (!code) {
      Alert.alert("오류", "인증코드를 입력해 주세요.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/users/password/verify/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const json = (await res.json()) as ApiResponse;
      if (res.ok) {
        Alert.alert("성공", json.detail || "인증 성공");
        router.push(
          `/password/Confirm?email=${encodeURIComponent(email ?? "")}` as any,
        );
      } else {
        Alert.alert("오류", json.detail || "인증 실패");
      }
    } catch (err) {
      console.error("[password/Verify] 인증 요청 실패:", err);
      Alert.alert("오류", String(err));
    } finally {
      setLoading(false);
    }
  };

  const onResend = async () => {
    if (cooldown > 0) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/users/password/resend/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = (await res.json()) as ApiResponse;
      Alert.alert(res.ok ? "알림" : "오류", json.detail || "응답 없음");
      if (res.ok) setCooldown(10);
    } catch (err) {
      console.error("[password/Verify] 재발송 실패:", err);
      Alert.alert("오류", String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ThemedText type="title">인증코드 입력</ThemedText>
      <ThemedText type="subtitle">
        발송된 코드(콘솔)를 확인하세요: {email}
      </ThemedText>
      <TextInput
        style={[styles.input, { backgroundColor: inputBg, color: inputColor }]}
        placeholder="인증코드 6자리"
        placeholderTextColor={inputColor}
        keyboardType="number-pad"
        value={code}
        onChangeText={setCode}
      />
      <Button
        title={loading ? "검증 중..." : "검증"}
        onPress={onVerify}
        disabled={loading}
      />
      <View style={{ height: 12 }} />
      <Button
        title={cooldown > 0 ? `재발송 가능 ${cooldown}s` : "인증코드 재발송"}
        onPress={onResend}
        disabled={loading || cooldown > 0}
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
    marginBottom: 8,
    textAlign: "center",
    fontFamily: APP_FONT_FAMILY,
  },
  subtitle: {
    fontSize: 12,
    marginBottom: 12,
    textAlign: "center",
    color: "#666",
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
