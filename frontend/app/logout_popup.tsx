import React, { useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Animated,
  useWindowDimensions,
} from "react-native";
import { ModalShield } from "@/components/DismissKeyboard";
import { APP_FONT_FAMILY } from "@/constants/typography";

interface LogoutPopupProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function LogoutPopup({
  visible,
  onClose,
  onConfirm,
}: LogoutPopupProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const popupWidth = Math.min(windowWidth * 0.75, 300);
  const popupMinHeight = Math.max(
    Math.round(windowHeight * 0.21),
    148,
  );
  const popupPadding = Math.max(12, Math.round(windowWidth * 0.04));

  const animValue = useRef(new Animated.Value(0)).current;

  // [1] 모달 열릴 때: Spring 애니메이션 (띠용~ 효과)
  useEffect(() => {
    if (visible) {
      animValue.setValue(0);
      Animated.spring(animValue, {
        toValue: 1,
        friction: 5, // 튕김 정도
        tension: 40, // 속도
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  // [2] 닫기/확인 버튼 클릭 시: Fade Out 후 함수 실행
  const handleAction = (callback: () => void) => {
    Animated.timing(animValue, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      // 애니메이션이 끝난 후 실제 부모 함수(닫기/확인) 호출
      callback();
    });
  };

  return (
    <Modal
      transparent
      visible={visible}
      // 안드로이드 뒤로가기 버튼 대응
      onRequestClose={() => handleAction(onClose)}
      animationType="none"
    >
      <Pressable
        style={styles.modalOverlay}
        onPress={() => handleAction(onClose)}
      >
        <ModalShield fill={false}>
          <Animated.View
            style={[
              styles.popupContainer,
              {
                width: popupWidth,
                minHeight: popupMinHeight,
                padding: popupPadding,
                opacity: animValue,
                transform: [
                  {
                    scale: animValue.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.8, 1], // 0.8배 -> 1배
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.popupTitle}>로그아웃</Text>
            <Text style={styles.popupDescription}>
              정말 로그아웃 하시겠습니까?
            </Text>

            <View style={styles.buttonRow}>
              {/* 취소 버튼 */}
              <Pressable
                style={styles.cancelButton}
                onPress={() => handleAction(onClose)}
              >
                <Text style={styles.buttonText}>취소</Text>
              </Pressable>

              {/* 확인 버튼 */}
              <Pressable
                style={styles.confirmButton}
                onPress={() => handleAction(onConfirm)}
              >
                <Text style={styles.buttonText}>확인</Text>
              </Pressable>
            </View>
          </Animated.View>
        </ModalShield>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  popupContainer: {
    backgroundColor: "#F8F8F8",
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  popupTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "black",
    marginTop: 10,
    fontFamily: APP_FONT_FAMILY,
  },
  popupDescription: {
    fontSize: 11,
    fontWeight: "500",
    color: "rgba(0, 0, 0, 0.60)",
    marginTop: 10,
    marginBottom: 25,
    fontFamily: APP_FONT_FAMILY,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 22,
  },
  cancelButton: {
    width: 99,
    height: 45,
    backgroundColor: "#8E8E93",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  confirmButton: {
    width: 99,
    height: 45,
    backgroundColor: "#152980",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  buttonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
    fontFamily: APP_FONT_FAMILY,
  },
});
