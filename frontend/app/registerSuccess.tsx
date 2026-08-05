import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Dimensions,
  PixelRatio,
} from "react-native";
import { useRouter, Stack } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { APP_FONT_FAMILY } from "@/constants/typography";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SCALE_BASE_WIDTH = 375;

function normalize(size: number) {
  const rawScale = SCREEN_WIDTH / SCALE_BASE_WIDTH;
  const scale = Math.max(0.9, Math.min(rawScale, 1.15));
  const newSize = size * scale;
  if (Platform.OS === "ios") {
    return Math.round(PixelRatio.roundToNearestPixel(newSize));
  } else {
    return Math.round(PixelRatio.roundToNearestPixel(newSize)) - 1;
  }
}

const RegisterSuccessScreen: React.FC = () => {
  const router = useRouter();

  const handlePressLogin = () => {
    router.replace("/login");
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <View style={styles.container}>
          <View style={styles.headerArea}>
            <Text style={styles.brandText}>ANY-WAY</Text>
          </View>

          <View style={styles.cardWrapper}>
            <View style={styles.modalContainer}>
              <View style={styles.iconCircle}>
                <Ionicons
                  name="checkmark-circle"
                  size={normalize(48)}
                  color="#152980"
                />
              </View>

              <Text style={styles.title}>회원가입이 완료되었습니다!</Text>
              <Text style={styles.subtitle}>
                로그인 후 ANY-WAY를 이용해 주세요
              </Text>

              <TouchableOpacity
                style={styles.button}
                onPress={handlePressLogin}
                activeOpacity={0.85}
              >
                <Text style={styles.buttonText}>로그인하기</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#152980",
  },
  container: {
    flex: 1,
    backgroundColor: "#152980",
  },
  headerArea: {
    paddingTop: normalize(24),
    paddingBottom: normalize(16),
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: {
    color: "white",
    fontSize: normalize(20),
    fontWeight: "700",
    letterSpacing: 0.5,
    fontFamily: APP_FONT_FAMILY,
  },
  cardWrapper: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: normalize(40),
    borderTopRightRadius: normalize(40),
    paddingTop: normalize(48),
    paddingHorizontal: normalize(24),
    alignItems: "center",
    justifyContent: "flex-start",
  },
  modalContainer: {
    width: "100%",
    maxWidth: normalize(340),
    backgroundColor: "white",
    borderRadius: normalize(24),
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.12)",
    paddingVertical: normalize(32),
    paddingHorizontal: normalize(24),
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  iconCircle: {
    width: normalize(72),
    height: normalize(72),
    borderRadius: normalize(36),
    backgroundColor: "rgba(21, 41, 128, 0.08)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: normalize(20),
  },
  title: {
    color: "#000000",
    fontSize: normalize(18),
    fontFamily: APP_FONT_FAMILY,
    fontWeight: "700",
    lineHeight: normalize(26),
    textAlign: "center",
    letterSpacing: -0.2,
  },
  subtitle: {
    color: "#7D7D7D",
    fontSize: normalize(14),
    fontFamily: APP_FONT_FAMILY,
    fontWeight: "500",
    lineHeight: normalize(20),
    textAlign: "center",
    marginTop: normalize(8),
    letterSpacing: -0.1,
  },
  button: {
    width: "100%",
    minHeight: normalize(48),
    backgroundColor: "#152980",
    borderRadius: normalize(14),
    marginTop: normalize(28),
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#152980",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonText: {
    color: "white",
    fontSize: normalize(16),
    fontFamily: APP_FONT_FAMILY,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: -0.2,
  },
});

export default RegisterSuccessScreen;
