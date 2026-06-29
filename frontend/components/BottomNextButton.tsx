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

  return (
    <View
      style={[
        styles.footer,
        {
          paddingBottom: keyboardOffset > 0 ? 0 : Math.max(bottomInset, 0),
          marginBottom: keyboardOffset,
        },
      ]}
    >
      <TouchableOpacity
        style={[styles.button, isDisabled && styles.buttonDisabled]}
        onPress={onPress}
        activeOpacity={0.8}
        disabled={isDisabled}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.label} numberOfLines={1}>
            {label}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    backgroundColor: "#2A3F96",
    alignSelf: "stretch",
    flexShrink: 0,
    width: "100%",
  },
  button: {
    width: "100%",
    height: BOTTOM_NEXT_BUTTON_HEIGHT,
    backgroundColor: "#2A3F96",
    justifyContent: "center",
    alignItems: "center",
  },
  buttonDisabled: {
    backgroundColor: "#A9A9A9",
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
