import React, { useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Animated,
  useWindowDimensions,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { ModalShield } from "@/components/DismissKeyboard";
import {
  APP_FONT_FAMILY,
  TEXT_INPUT_OUTLINE_RESET,
} from "@/constants/typography";

type DeleteAccountPopupProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  password: string;
  onChangePassword: (text: string) => void;
  isDeleting: boolean;
  confirmLabel?: string;
};

export default function DeleteAccountPopup({
  visible,
  onClose,
  onConfirm,
  password,
  onChangePassword,
  isDeleting,
  confirmLabel = "다음",
}: DeleteAccountPopupProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const popupWidth = Math.min(windowWidth * 0.75, 300);
  const popupMinHeight = Math.max(Math.round(windowHeight * 0.21), 200);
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
  }, [visible, animValue]);

  const runClose = () => {
    if (isDeleting) return;
    Animated.timing(animValue, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onClose();
    });
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={() => {
        if (!isDeleting) runClose();
      }}
    >
      <KeyboardAvoidingView
        style={styles.keyboardRoot}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => runClose()}
            disabled={isDeleting}
            accessibilityLabel="닫기"
          />
          <ModalShield dismissKeyboard fill={false}>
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
              <View style={styles.popupInner}>
                <Text style={styles.popupTitle}>비밀번호 확인</Text>
                <Text style={styles.popupDescription}>
                  탈퇴를 진행하려면 현재 비밀번호를 입력해 주세요.
                </Text>

                <TextInput
                  style={[
                    styles.passwordInput,
                    Platform.OS === "web"
                      ? ({ outlineStyle: "none" } as object)
                      : null,
                  ]}
                  placeholder="비밀번호"
                  placeholderTextColor="#8E8E93"
                  secureTextEntry
                  value={password}
                  onChangeText={onChangePassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isDeleting}
                />

                <View style={styles.buttonRow}>
                  <Pressable
                    style={styles.cancelButton}
                    onPress={() => runClose()}
                    disabled={isDeleting}
                  >
                    <Text style={styles.buttonText}>취소</Text>
                  </Pressable>

                  <Pressable
                    style={styles.dangerButton}
                    onPress={() => void onConfirm()}
                    disabled={isDeleting}
                  >
                    {isDeleting ? (
                      <ActivityIndicator color="white" />
                    ) : (
                      <Text style={styles.buttonText}>{confirmLabel}</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            </Animated.View>
          </ModalShield>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  keyboardRoot: {
    flex: 1,
  },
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
    zIndex: 2,
  },
  popupInner: {
    alignSelf: "stretch",
    width: "100%",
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
    marginBottom: 14,
    textAlign: "center",
    lineHeight: 16,
    fontFamily: APP_FONT_FAMILY,
  },
  passwordInput: {
    width: "100%",
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.15)",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === "ios" ? 12 : 10,
    fontSize: 15,
    backgroundColor: "white",
    marginBottom: 22,
    color: "black",
    fontFamily: APP_FONT_FAMILY,
    ...TEXT_INPUT_OUTLINE_RESET,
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
