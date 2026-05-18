import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Dimensions,
  Platform,
  PixelRatio,
  Modal,
  TextInput,
  KeyboardAvoidingView,
} from "react-native";
import LogoutPopup from "../logout_popup";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "../../context/AuthContext";
import { SafeAreaView } from "react-native-safe-area-context";
import { API_BASE_URL } from "@/constants/api";

// --- [Refactoring] 반응형 유틸리티 함수 ---
const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SCALE_BASE_WIDTH = 375; // 디자인 기준 너비

function normalize(size: number) {
  const rawScale = SCREEN_WIDTH / SCALE_BASE_WIDTH;
  const scale = Math.max(0.9, Math.min(rawScale, 1.15));
  const newSize = size * scale;
  if (Platform.OS === "ios") {
    return Math.round(PixelRatio.roundToNearestPixel(newSize));
  } else {
    return Math.round(PixelRatio.roundToNearestPixel(newSize)) - 1;
  }
}

const SettingItem = ({
  title,
  onPress,
  textColor = "black",
  isProcessing = false,
}: {
  title: string;
  onPress?: () => void;
  textColor?: string;
  isProcessing?: boolean;
}) => (
  <TouchableOpacity
    style={styles.itemContainer}
    onPress={onPress}
    disabled={isProcessing}
    activeOpacity={0.7}
  >
    {isProcessing ? (
      <ActivityIndicator size="small" color={textColor} />
    ) : (
      <Text style={[styles.itemText, { color: textColor }]}>{title}</Text>
    )}
    <Ionicons
      name="chevron-forward"
      size={normalize(18)} // 아이콘 크기도 반응형 적용
      color="#8E8E93"
    />
  </TouchableOpacity>
);

const SectionTitle = ({ title }: { title: string }) => (
  <Text style={styles.sectionTitle}>{title}</Text>
);

export default function SettlementScreen() {
  const router = useRouter();
  const { logout, ensureAccessToken, isProcessing: isLoggingOut } = useAuth();
  const [isPopupVisible, setIsPopupVisible] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);

  // 1. 로그아웃 확정 로직
  const handleLogoutConfirm = async () => {
    setIsPopupVisible(false);
    try {
      await logout();
      router.replace("/login");
    } catch (error) {
      Alert.alert("오류", "로그아웃 중 문제가 발생했습니다.");
    }
  };

  // 2. 회원탈퇴 실제 API 통신 로직
  const processDeleteAccount = async () => {
    if (!deletePassword.trim()) {
      Alert.alert("알림", "비밀번호를 입력해주세요.");
      return;
    }

    setIsDeleting(true);
    try {
      const access = await ensureAccessToken();
      if (!access) {
        Alert.alert(
          "로그인 만료",
          "세션이 만료되었습니다. 다시 로그인한 뒤 시도해주세요.",
        );
        return;
      }

      const response = await fetch(`${API_BASE_URL}/users/account/delete/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${access}`,
        },
        body: JSON.stringify({
          password: deletePassword, // 사용자가 입력한 비번 전송
        }),
      });

      if (response.ok) {
        setIsDeleteModalVisible(false);
        setDeletePassword("");
        Alert.alert("계정 탈퇴 완료", "이용해 주셔서 감사합니다.");
        await logout();
        router.replace("/");
      } else {
        let message = "비밀번호가 올바르지 않습니다.";
        try {
          const data = (await response.json()) as { detail?: string };
          if (data.detail) message = data.detail;
        } catch {
          /* non-JSON */
        }
        Alert.alert("탈퇴 실패", message);
      }
    } catch (error) {
      Alert.alert("오류", "서버 통신 실패");
    } finally {
      setIsDeleting(false);
    }
  };

  // 3. 회원탈퇴 확인 (2단계: 안내 → 최종 확인)
  const handleDeleteAccount = () => {
    Alert.alert(
      "계정 탈퇴 확인",
      "모든 정보가 영구적으로 삭제되며 이 작업은 되돌릴 수 없습니다.",
      [
        { text: "취소", style: "cancel" },
        {
          text: "다음",
          style: "destructive",
          onPress: () => {
            Alert.alert("최종 확인", "정말 탈퇴하시겠습니까?", [
              { text: "취소", style: "cancel" },
              {
                text: "탈퇴하기",
                style: "destructive",
                onPress: () => setIsDeleteModalVisible(true),
              },
            ]);
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>환경설정</Text>
      </View>

      <View style={styles.contentWrapper}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <SectionTitle title="계정 관리" />
          <SettingItem
            title="비밀번호 변경"
            onPress={() => router.push("/password?mode=change")}
          />
          <SettingItem
            title="계좌 정보 변경"
            onPress={() => router.push("/account")}
          />

          <View style={styles.divider} />

          <SectionTitle title="앱 설정" />
          <SettingItem
            title="푸쉬 알림 설정"
            onPress={() => router.push("/notification_settings")}
          />

          <View style={styles.divider} />

          <SectionTitle title="기타" />

          {/* 로그아웃 아이템 */}
          <SettingItem
            title="로그아웃"
            onPress={() => setIsPopupVisible(true)}
            isProcessing={isLoggingOut}
          />
          <LogoutPopup
            visible={isPopupVisible}
            onClose={() => setIsPopupVisible(false)}
            onConfirm={handleLogoutConfirm}
          />

          {/* 회원탈퇴 아이템 */}
          <SettingItem
            title="회원탈퇴"
            textColor="#B71313"
            onPress={handleDeleteAccount}
            isProcessing={isDeleting}
          />
        </ScrollView>
      </View>

      <Modal
        visible={isDeleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isDeleting) {
            setIsDeleteModalVisible(false);
            setDeletePassword("");
          }
        }}
      >
        <KeyboardAvoidingView
          style={styles.deleteModalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.deleteModalCard}>
            <Text style={styles.deleteModalTitle}>비밀번호 확인</Text>
            <Text style={styles.deleteModalHint}>
              탈퇴를 완료하려면 현재 비밀번호를 입력해주세요.
            </Text>
            <TextInput
              style={styles.deletePasswordInput}
              placeholder="비밀번호"
              placeholderTextColor="#8E8E93"
              secureTextEntry
              value={deletePassword}
              onChangeText={setDeletePassword}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isDeleting}
            />
            <View style={styles.deleteModalActions}>
              <TouchableOpacity
                style={[styles.deleteModalBtn, styles.deleteModalBtnCancel]}
                onPress={() => {
                  if (isDeleting) return;
                  setIsDeleteModalVisible(false);
                  setDeletePassword("");
                }}
                disabled={isDeleting}
              >
                <Text style={styles.deleteModalBtnCancelText}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.deleteModalBtn, styles.deleteModalBtnDanger]}
                onPress={() => void processDeleteAccount()}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.deleteModalBtnDangerText}>탈퇴하기</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: normalize(20),
    backgroundColor: "#152980",
  },
  header: {
    height: normalize(40),
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    color: "white",
    fontSize: normalize(20),
    fontWeight: "700",
  },
  contentWrapper: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: normalize(40),
    borderTopRightRadius: normalize(40),
    marginTop: normalize(20),
    overflow: "hidden",
  },
  scrollContent: {
    paddingHorizontal: normalize(22),
    paddingTop: normalize(40),
    paddingBottom: normalize(100), // 하단 탭바 높이에 맞춰 여유 공간 확보
  },
  sectionTitle: {
    fontSize: normalize(14),
    fontWeight: "700",
    color: "black",
    marginBottom: normalize(16),
    marginLeft: normalize(4),
  },
  itemContainer: {
    width: "100%",
    height: normalize(50),
    backgroundColor: "white",
    borderRadius: normalize(20),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: normalize(17),
    marginBottom: normalize(16),
    // 그림자 설정 (iOS)
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    // 그림자 설정 (Android)
    elevation: 3,
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  itemText: {
    fontSize: normalize(14),
    fontWeight: "700",
  },
  divider: {
    height: normalize(10),
  },
  deleteModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: normalize(24),
  },
  deleteModalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "white",
    borderRadius: normalize(16),
    padding: normalize(20),
  },
  deleteModalTitle: {
    fontSize: normalize(18),
    fontWeight: "700",
    color: "#1a1a1a",
    marginBottom: normalize(8),
  },
  deleteModalHint: {
    fontSize: normalize(14),
    color: "#666",
    marginBottom: normalize(16),
    lineHeight: normalize(20),
  },
  deletePasswordInput: {
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.15)",
    borderRadius: normalize(12),
    paddingHorizontal: normalize(14),
    paddingVertical: Platform.OS === "ios" ? normalize(12) : normalize(10),
    fontSize: normalize(16),
    marginBottom: normalize(20),
  },
  deleteModalActions: {
    flexDirection: "row",
    gap: normalize(12),
    justifyContent: "flex-end",
  },
  deleteModalBtn: {
    minWidth: normalize(100),
    paddingVertical: normalize(12),
    paddingHorizontal: normalize(16),
    borderRadius: normalize(12),
    alignItems: "center",
    justifyContent: "center",
  },
  deleteModalBtnCancel: {
    backgroundColor: "#E8E8E8",
  },
  deleteModalBtnCancelText: {
    fontSize: normalize(15),
    fontWeight: "600",
    color: "#333",
  },
  deleteModalBtnDanger: {
    backgroundColor: "#B71313",
  },
  deleteModalBtnDangerText: {
    fontSize: normalize(15),
    fontWeight: "600",
    color: "white",
  },
});
