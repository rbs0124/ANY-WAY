import { Dimensions, PixelRatio, Platform, StyleSheet } from "react-native";
import { tabScreenNormalize } from "./tabScreenLayout";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SCALE_BASE_WIDTH = 375;

export function supportNormalize(size: number) {
  const rawScale = SCREEN_WIDTH / SCALE_BASE_WIDTH;
  const scale = Math.max(0.9, Math.min(rawScale, 1.15));
  const newSize = size * scale;
  if (Platform.OS === "ios") {
    return Math.round(PixelRatio.roundToNearestPixel(newSize));
  }
  return Math.round(PixelRatio.roundToNearestPixel(newSize)) - 1;
}

export const supportScreenStyles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: supportNormalize(20),
    backgroundColor: "#152980",
  },
  header: {
    height: supportNormalize(40),
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  backButton: {
    position: "absolute",
    left: supportNormalize(18),
    height: supportNormalize(40),
    justifyContent: "center",
    zIndex: 10,
  },
  headerTitle: {
    color: "#FFFFFF",
    fontSize: tabScreenNormalize(22),
    fontWeight: "700",
  },
  contentWrapper: {
    flex: 1,
    width: "100%",
    alignSelf: "stretch",
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: supportNormalize(40),
    borderTopRightRadius: supportNormalize(40),
    marginTop: supportNormalize(20),
    overflow: "hidden",
  },
  scrollContent: {
    flexGrow: 1,
    width: "100%",
    paddingHorizontal: supportNormalize(22),
    paddingTop: supportNormalize(40),
    paddingBottom: supportNormalize(100),
  },
  listItem: {
    width: "100%",
    height: supportNormalize(50),
    backgroundColor: "white",
    borderRadius: supportNormalize(20),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: supportNormalize(17),
    marginBottom: supportNormalize(16),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 3,
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  listItemText: {
    fontSize: supportNormalize(14),
    fontWeight: "700",
    color: "black",
    flex: 1,
    marginRight: supportNormalize(10),
  },
  bodyText: {
    fontSize: supportNormalize(14),
    fontWeight: "400",
    color: "black",
    lineHeight: supportNormalize(22),
  },
  secondaryText: {
    fontSize: supportNormalize(16),
    fontWeight: "500",
    color: "#8E8E93",
  },
  leftSection: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  iconWrapper: {
    width: supportNormalize(36),
    height: supportNormalize(36),
    borderRadius: supportNormalize(10),
    justifyContent: "center",
    alignItems: "center",
    marginRight: supportNormalize(15),
  },
  iconImage: {
    width: supportNormalize(30),
    height: supportNormalize(30),
  },
});
