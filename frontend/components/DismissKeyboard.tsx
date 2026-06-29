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
  /**
   * false: 자식 높이에 맞춤(화면 중앙 카드 팝업 등).
   * true: 부모 레이아웃에서 flex:1로 채움(폼/전체 화면 모달).
   */
  fill?: boolean;
}>;

/**
 * 모달/팝업 안쪽 래퍼 — 웹에서는 TouchableWithoutFeedback 없이 View만 사용합니다.
 */
export function ModalShield({
  children,
  dismissKeyboard = false,
  fill = true,
}: ModalShieldProps) {
  const innerStyle: ViewStyle = fill ? { flex: 1 } : {};

  if (Platform.OS === "web") {
    return <View style={innerStyle}>{children}</View>;
  }
  if (dismissKeyboard) {
    return (
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <View style={innerStyle}>{children}</View>
      </TouchableWithoutFeedback>
    );
  }
  return (
    <TouchableWithoutFeedback accessible={false}>
      <View style={innerStyle}>{children}</View>
    </TouchableWithoutFeedback>
  );
}
