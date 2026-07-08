import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { APP_FONT_FAMILY } from "@/constants/typography";

export const BOTTOM_NEXT_BUTTON_HEIGHT = 86;

const BUTTON_COLOR_ACTIVE = "#2A3F96";
const BUTTON_COLOR_DISABLED = "#A9A9A9";

type BottomNextButtonProps = {
  label: string;
  onPress: () => void;
  bottomInset?: number;
  keyboardOffset?: number;
  loading?: boolean;
  disabled?: boolean;
};

export function BottomNextButton({
  label,
  onPress,
  bottomInset = 0,
  keyboardOffset = 0,
  loading = false,
  disabled = false,
}: BottomNextButtonProps) {
  const isDisabled = disabled || loading;
  const safeBottomPadding =
    keyboardOffset > 0 ? 0 : Math.max(bottomInset, 0);

  return (
    <View
      style={[
        styles.footer,
        {
          marginBottom: keyboardOffset,
        },
      ]}
    >
      <TouchableOpacity
        style={[
          styles.button,
          {
            backgroundColor: isDisabled
              ? BUTTON_COLOR_DISABLED
              : BUTTON_COLOR_ACTIVE,
            paddingBottom: safeBottomPadding,
          },
        ]}
        onPress={onPress}
        activeOpacity={0.8}
        disabled={isDisabled}
      >
        <View style={styles.buttonContent}>
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.label} numberOfLines={1}>
              {label}
            </Text>
          )}
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    alignSelf: "stretch",
    flexShrink: 0,
    width: "100%",
  },
  button: {
    width: "100%",
    backgroundColor: BUTTON_COLOR_ACTIVE,
  },
  buttonContent: {
    height: BOTTOM_NEXT_BUTTON_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  label: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "500",
    lineHeight: 24,
    textAlign: "center",
    includeFontPadding: false,
    fontFamily: APP_FONT_FAMILY,
  },
});
