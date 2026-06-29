// components/ExitPopup.tsx
import React, { useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Animated,
  BackHandler,
} from "react-native";
import { ModalShield } from "@/components/DismissKeyboard";

interface ExitPopupProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function ExitPopup({
  visible,
  onClose,
  onConfirm,
}: ExitPopupProps) {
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

  const handleAction = (callback: () => void) => {
    Animated.timing(animValue, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => callback());
  };

  return (
    <Modal
      transparent
      visible={visible}
      onRequestClose={() => handleAction(onClose)}
      animationType="none"
    >
      <Pressable
        style={styles.exitModalOverlay}
        onPress={() => handleAction(onClose)}
      >
        <ModalShield fill={false}>
          <Animated.View
            style={[
              styles.exitPopupContainer,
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
            <Text style={styles.exitPopupTitle}>앱 종료</Text>
            <Text style={styles.exitPopupDescription}>
              정말 앱을 종료하시겠습니까?
            </Text>

            <View style={styles.exitButtonRow}>
              <Pressable
                style={styles.exitCancelButton}
                onPress={() => handleAction(onClose)}
              >
                <Text style={styles.exitButtonText}>취소</Text>
              </Pressable>
              <Pressable
                style={styles.exitConfirmButton}
                onPress={() => handleAction(onConfirm)}
              >
                <Text style={styles.exitButtonText}>종료</Text>
              </Pressable>
            </View>
          </Animated.View>
        </ModalShield>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  exitModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  exitPopupContainer: {
    width: "75%",
    height: 160,
    backgroundColor: "#F8F8F8",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  exitPopupTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "black",
    marginTop: 5,
  },
  exitPopupDescription: {
    fontSize: 12,
    fontWeight: "500",
    color: "rgba(0, 0, 0, 0.60)",
    marginTop: 10,
    marginBottom: 25,
  },
  exitButtonRow: {
    flexDirection: "row",
    gap: 15,
  },
  exitCancelButton: {
    width: 100,
    height: 45,
    backgroundColor: "#8E8E93",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  exitConfirmButton: {
    width: 100,
    height: 45,
    backgroundColor: "#152980",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  exitButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
  },
});
