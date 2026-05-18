import React, { type PropsWithChildren } from "react";
import {
  Keyboard,
  Platform,
  TouchableWithoutFeedback,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

type DismissKeyboardProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
}>;

/**
 * 화면 최상단 래퍼 — 웹에서는 터치로 키보드를 닫는 래퍼를 쓰지 않아 TextInput 입력이 유지됩니다.
 */
export function DismissKeyboard({ children, style }: DismissKeyboardProps) {
  if (Platform.OS === "web") {
    return <View style={[{ flex: 1 }, style]}>{children}</View>;
  }
  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={[{ flex: 1 }, style]}>{children}</View>
    </TouchableWithoutFeedback>
  );
}

type ModalShieldProps = PropsWithChildren<{
  /** true면 네이티브에서 바깥 탭 시 Keyboard.dismiss (모달 안에 TextInput이 있을 때) */
  dismissKeyboard?: boolean;
}>;

/**
 * 모달/팝업 안쪽 래퍼 — 웹에서는 TouchableWithoutFeedback 없이 View만 사용합니다.
 */
export function ModalShield({
  children,
  dismissKeyboard = false,
}: ModalShieldProps) {
  if (Platform.OS === "web") {
    return <View style={{ flex: 1 }}>{children}</View>;
  }
  if (dismissKeyboard) {
    return (
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <View style={{ flex: 1 }}>{children}</View>
      </TouchableWithoutFeedback>
    );
  }
  return (
    <TouchableWithoutFeedback accessible={false}>
      <View style={{ flex: 1 }}>{children}</View>
    </TouchableWithoutFeedback>
  );
}
