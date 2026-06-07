import { Platform, Text, TextInput, type TextStyle } from "react-native";
import { APP_FONT_FAMILY, TEXT_INPUT_OUTLINE_RESET } from "@/constants/typography";

let isTypographySetup = false;

export function setupGlobalTypography() {
  if (isTypographySetup) {
    return;
  }
  isTypographySetup = true;

  const textComponent = Text as typeof Text & {
    defaultProps?: { style?: TextStyle };
  };
  textComponent.defaultProps = textComponent.defaultProps ?? {};
  textComponent.defaultProps.style = {
    fontFamily: APP_FONT_FAMILY,
  };

  const textInputComponent = TextInput as typeof TextInput & {
    defaultProps?: { style?: TextStyle };
  };
  textInputComponent.defaultProps = textInputComponent.defaultProps ?? {};
  textInputComponent.defaultProps.style = {
    fontFamily: APP_FONT_FAMILY,
    ...TEXT_INPUT_OUTLINE_RESET,
  };

  if (Platform.OS === "web" && typeof document !== "undefined") {
    const styleElement = document.createElement("style");
    styleElement.setAttribute("data-any-way-typography", "true");
    styleElement.textContent = `
      input,
      textarea,
      select {
        outline: none !important;
        font-family: ${APP_FONT_FAMILY};
      }
      input:focus,
      textarea:focus,
      select:focus {
        outline: none !important;
        box-shadow: none;
      }
    `;
    document.head.appendChild(styleElement);
  }
}
