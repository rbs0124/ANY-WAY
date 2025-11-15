import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
  ActivityIndicator,
  SafeAreaView,
} from "react-native";
import { useAuth } from "../../context/AuthContext";
import Constants from "expo-constants";

const API_BASE_URL = Constants.expoConfig?.extra?.apiBaseUrl as string;

export default function InfoScreen() {
  const { logout, token, isProcessing } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleLogout = () => {
    Alert.alert("로그아웃", "정말로 로그아웃 하시겠습니까?", [
      {
        text: "취소",
        style: "cancel",
      },
      {
        text: "로그아웃",
        style: "destructive",

        onPress: () => logout(),
      },
    ]);
  };

  const processDeleteAccount = async () => {
    if (!token) {
      Alert.alert("오류", "인증 정보가 유효하지 않습니다.");
      return;
    }

    setIsDeleting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/users/me/`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",

          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        Alert.alert("계정 탈퇴 완료", "계정이 성공적으로 삭제되었습니다.");

        await logout();
      } else {
        const data = await response.json();
        throw new Error(data.detail || "계정 탈퇴에 실패했습니다.");
      }
    } catch (error) {
      console.error("Delete account error:", error);
      Alert.alert(
        "오류",
        (error as Error).message || "요청 중 문제가 발생했습니다."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "계정 탈퇴 확인",
      "정말로 계정을 탈퇴하시겠습니까?\n모든 정보가 영구적으로 삭제되며, 이 작업은 되돌릴 수 없습니다.",
      [
        {
          text: "취소",
          style: "cancel",
        },
        {
          text: "계정 탈퇴",
          style: "destructive",
          onPress: processDeleteAccount,
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeContainer}>
      <View style={styles.container}>
        <Text style={styles.title}>계정 정보</Text>

        <Pressable
          style={({ pressed }) => [
            styles.button,
            styles.logoutButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={handleLogout}
          disabled={isProcessing}
        >
          {isProcessing ? (
            <ActivityIndicator color="#333" />
          ) : (
            <Text style={styles.buttonText}>로그아웃</Text>
          )}
        </Pressable>

        <View style={styles.divider} />

        <Pressable
          style={({ pressed }) => [
            styles.button,
            styles.deleteButton,
            (pressed || isDeleting) && styles.deleteButtonPressed,
          ]}
          onPress={handleDeleteAccount}
          disabled={isDeleting}
        >
          {isDeleting ? (
            <ActivityIndicator color="#d9534f" />
          ) : (
            <Text style={styles.deleteButtonText}>계정 탈퇴</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  container: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 40,
    color: "#333",
  },
  button: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  logoutButton: {
    backgroundColor: "#f0f0f0",
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "500",
    color: "#333",
  },
  buttonPressed: {
    opacity: 0.7,
  },
  divider: {
    height: 1,
    backgroundColor: "#e0e0e0",
    marginVertical: 20,
  },
  deleteButton: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#d9534f",
  },
  deleteButtonText: {
    fontSize: 16,
    fontWeight: "500",
    color: "#d9534f",
  },
  deleteButtonPressed: {
    backgroundColor: "rgba(217, 83, 79, 0.1)",
  },
});
