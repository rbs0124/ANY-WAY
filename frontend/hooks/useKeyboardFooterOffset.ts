import { useEffect, useState } from "react";
import { Keyboard, LayoutAnimation, Platform } from "react-native";

/**
 * 하단 고정 CTA를 키보드 바로 위로 맞추기 위한 하단 여백(px).
 * `app/chat.tsx` 입력 영역과 동일하게 `endCoordinates.height - bottomInset` 기준.
 */
export function useKeyboardFooterOffset(bottomInset: number): number {
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (Platform.OS === "web") {
      return;
    }

    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const onShow = Keyboard.addListener(showEvent, (e) => {
      LayoutAnimation.configureNext({
        duration: e.duration ?? 250,
        update: {
          duration: e.duration ?? 250,
          type:
            LayoutAnimation.Types.keyboard ||
            LayoutAnimation.Types.easeInEaseOut,
        },
      });
      setOffset(Math.max(0, e.endCoordinates.height - bottomInset));
    });

    const onHide = Keyboard.addListener(hideEvent, (e) => {
      LayoutAnimation.configureNext({
        duration: e.duration ?? 250,
        update: {
          duration: e.duration ?? 250,
          type:
            LayoutAnimation.Types.keyboard ||
            LayoutAnimation.Types.easeInEaseOut,
        },
      });
      setOffset(0);
    });

    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, [bottomInset]);

  return offset;
}
