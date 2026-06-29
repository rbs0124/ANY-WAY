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

export type ConfirmModalProps = {
  visible: boolean;
  title: string;
  message: string;
  cancelText: string;
  confirmText: string;
  onClose: () => void;
  onConfirm: () => void;
  /** 로그아웃 확인과 동일 #152980, 탈퇴 등 경고는 danger(#B71313) */
  confirmVariant?: "primary" | "danger";
  /** true면 취소 버튼 없이 확인 버튼만 노출 (성공 알림 등 단일 동작용) */
  singleAction?: boolean;
};

export default function ConfirmModal({
  visible,
  title,
  message,
  cancelText,
  confirmText,
  onClose,
  onConfirm,
  confirmVariant = "primary",
  singleAction = false,
}: ConfirmModalProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const popupWidth = Math.min(windowWidth * 0.75, 300);
  const popupMinHeight = Math.max(Math.round(windowHeight * 0.21), 148);
  const popupPadding = Math.max(12, Math.round(windowWidth * 0.04));

  const animValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      animValue.setValue(0);
      Animated.spring(animValue, {
        toValue: 1,
        friction: 5,
        tension: 40,
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  const runAfterHide = (callback: () => void) => {
    Animated.timing(animValue, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => callback());
  };

  const confirmBtnStyle =
    confirmVariant === "danger" ? styles.dangerButton : styles.confirmButton;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={() => runAfterHide(singleAction ? onConfirm : onClose)}
    >
      <Pressable
        style={styles.modalOverlay}
        onPress={() => runAfterHide(singleAction ? onConfirm : onClose)}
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
                      outputRange: [0.8, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.popupTitle}>{title}</Text>
            <Text style={styles.popupDescription}>{message}</Text>

            <View style={styles.buttonRow}>
              {!singleAction && (
                <Pressable
                  style={styles.cancelButton}
                  onPress={() => runAfterHide(onClose)}
                >
                  <Text style={styles.buttonText}>{cancelText}</Text>
                </Pressable>
              )}

              <Pressable
                style={confirmBtnStyle}
                onPress={() => runAfterHide(onConfirm)}
              >
                <Text style={styles.buttonText}>{confirmText}</Text>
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
    textAlign: "center",
    fontFamily: APP_FONT_FAMILY,
  },
  popupDescription: {
    fontSize: 11,
    fontWeight: "500",
    color: "rgba(0, 0, 0, 0.60)",
    marginTop: 10,
    marginBottom: 25,
    textAlign: "center",
    lineHeight: 16,
    fontFamily: APP_FONT_FAMILY,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 22,
    justifyContent: "center",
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
  dangerButton: {
    width: 99,
    height: 45,
    backgroundColor: "#B71313",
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
