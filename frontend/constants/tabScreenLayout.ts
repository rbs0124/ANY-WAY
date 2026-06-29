import { Dimensions, PixelRatio, Platform, StyleSheet } from "react-native";
import { APP_FONT_FAMILY } from "./typography";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SCALE_BASE_WIDTH = 375;

export function tabScreenNormalize(size: number) {
  const rawScale = SCREEN_WIDTH / SCALE_BASE_WIDTH;
  const scale = Math.max(0.9, Math.min(rawScale, 1.15));
  const newSize = size * scale;
  if (Platform.OS === "ios") {
    return Math.round(PixelRatio.roundToNearestPixel(newSize));
  }
  return Math.round(PixelRatio.roundToNearestPixel(newSize)) - 1;
}

export const tabScreenHeaderTitleStyle = StyleSheet.create({
  title: {
    color: "#FFFFFF",
    fontSize: tabScreenNormalize(22),
    fontWeight: "700",
    fontFamily: APP_FONT_FAMILY,
  },
});
