import React, { useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Animated,
  Easing,
} from "react-native";

interface LogoutPopupProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void; // 백엔드 로그아웃 통신용
}

export default function LogoutPopup({
  visible,
  onClose,
  onConfirm,
}: LogoutPopupProps) {
  const animValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.timing(animValue, {
        toValue: 1,
        duration: 300,
        easing: Easing.out(Easing.back(1.5)),
        useNativeDriver: true,
      }).start();
    } else {
      animValue.setValue(0);
    }
  }, [visible]);

  return (
    <Modal
      transparent
      visible={visible}
      onRequestClose={onClose}
      animationType="none"
    >
      <View style={styles.modalOverlay}>
        <Animated.View
          style={[
            styles.popupContainer,
            {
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
          <Text style={styles.popupTitle}>로그아웃</Text>
          <Text style={styles.popupDescription}>
            정말 로그아웃 하시겠습니까?
          </Text>
          <View style={styles.buttonRow}>
            <Pressable style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.buttonText}>취소</Text>
            </Pressable>
            <Pressable style={styles.confirmButton} onPress={onConfirm}>
              <Text style={styles.buttonText}>확인</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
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
    width: "75%", // Figma 기준 비율 반영
    height: "21%",
    backgroundColor: "#F8F8F8",
    borderRadius: 12,
    padding: "4%",
    alignItems: "center",
    // 그림자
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
  },
  popupDescription: {
    fontSize: 11,
    fontWeight: "500",
    color: "rgba(0, 0, 0, 0.60)",
    marginTop: 10,
    marginBottom: 25,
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
  },
});
