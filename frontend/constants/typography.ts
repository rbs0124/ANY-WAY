import { Platform, TextStyle } from "react-native";
import { Fonts } from "./theme";

export const APP_FONT_FAMILY = Fonts.sans;

export const TEXT_INPUT_OUTLINE_RESET: TextStyle =
  Platform.OS === "web"
    ? ({
        outlineStyle: "none",
        outlineWidth: 0,
      } as unknown as TextStyle)
    : {};
