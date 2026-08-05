import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  BackHandler,
  Platform,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Modal,
  Animated,
  Image,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import BottomMenuBar from "@/components/BottomMenuBar";
import { ModalShield } from "@/components/DismissKeyboard";
import { API_BASE_URL } from "@/constants/api";
import { useAuth } from "@/context/AuthContext";
import {
  supportNormalize,
  supportScreenStyles,
} from "@/constants/supportLayout";
import {
  APP_FONT_FAMILY,
  TEXT_INPUT_OUTLINE_RESET,
} from "@/constants/typography";

interface SuccessPopupProps {
  visible: boolean;
  onConfirm: () => void;
}

function SuccessPopup({ visible, onConfirm }: SuccessPopupProps) {
  const animValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      animValue.setValue(0);
      Animated.spring(animValue, {
        toValue: 1,
        friction: 5,
        tension: 40,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, animValue]);

  const handleConfirm = () => {
    Animated.timing(animValue, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onConfirm();
    });
  };

  return (
    <Modal transparent visible={visible} animationType="none">
      <View style={popupStyles.modalOverlay}>
        <ModalShield fill={false}>
          <Animated.View
            style={[
              popupStyles.popupContainer,
              {
                opacity: animValue,
                transform: [
                  {
                    scale: animValue.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.8, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={popupStyles.popupTitle}>문의가 전송되었습니다</Text>
            <Text style={popupStyles.popupDescription}>
              문의가 정상적으로 등록되었습니다.{"\n"}
              빠른처리를 위해 최선을 다하겠습니다!
            </Text>

            <TouchableOpacity
              style={popupStyles.confirmButton}
              onPress={handleConfirm}
            >
              <Text style={popupStyles.buttonText}>확인</Text>
            </TouchableOpacity>
          </Animated.View>
        </ModalShield>
      </View>
    </Modal>
  );
}

export default function WriteQuestionScreen() {
  const router = useRouter();
  const { ensureAccessToken } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [titleError, setTitleError] = useState(false);
  const [contentError, setContentError] = useState(false);

  useEffect(() => {
    const backAction = () => {
      if (modalVisible) return true;
      router.push("/questions");
      return true;
    };
    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction,
    );
    return () => backHandler.remove();
  }, [modalVisible, router]);

  const pickImage = async () => {
    const permissionResult =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (permissionResult.granted === false) {
      Alert.alert(
        "권한 필요",
        "사진을 선택하려면 갤러리 접근 권한이 필요합니다.",
      );
      return;
    }

    const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled) {
      const asset = result.assets[0];
      if (asset.fileSize != null && asset.fileSize > MAX_ATTACHMENT_BYTES) {
        Alert.alert(
          "알림",
          "이미지 용량이 15MB를 넘습니다. 더 작은 사진을 선택해 주세요.",
        );
        return;
      }
      setSelectedImage(asset.uri);
    }
  };

  const removeImage = () => {
    setSelectedImage(null);
  };

  const submitInquiry = async () => {
    setIsSubmitting(true);

    try {
      const access = await ensureAccessToken();
      if (!access) {
        Alert.alert("알림", "전송에 실패했습니다. 다시 시도해 주세요.");
        return;
      }

      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("content", content.trim());

      if (selectedImage) {
        const filename = selectedImage.split("/").pop() || "attachment.jpg";
        const extensionMatch = /\.(\w+)$/.exec(filename);
        const extension = extensionMatch
          ? extensionMatch[1].toLowerCase()
          : "jpg";
        const mimeType =
          extension === "png"
            ? "image/png"
            : extension === "jpg" || extension === "jpeg"
              ? "image/jpeg"
              : "image/jpeg";

        formData.append("attachments", {
          uri: selectedImage,
          name: filename,
          type: mimeType,
        } as unknown as Blob);
      }

      const response = await fetch(`${API_BASE_URL}/support/inquiries/`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${access}`,
        },
        body: formData,
      });

      if (!response.ok) {
        Alert.alert("알림", "전송에 실패했습니다. 다시 시도해 주세요.");
        return;
      }

      setModalVisible(true);
    } catch {
      Alert.alert("알림", "전송에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = () => {
    let hasError = false;

    if (title.trim().length === 0) {
      setTitleError(true);
      hasError = true;
    } else {
      setTitleError(false);
    }

    if (content.trim().length === 0) {
      setContentError(true);
      hasError = true;
    } else {
      setContentError(false);
    }

    if (hasError) return;

    void submitInquiry();
  };

  const handlePopupConfirm = () => {
    setModalVisible(false);
    router.push("/questions");
  };

  const handleTitleChange = (text: string) => {
    setTitle(text);
    if (titleError && text.trim().length > 0) setTitleError(false);
  };

  const handleContentChange = (text: string) => {
    setContent(text);
    if (contentError && text.trim().length > 0) setContentError(false);
  };

  return (
    <SafeAreaView
      style={supportScreenStyles.container}
      edges={["top", "left", "right"]}
    >
      <View style={supportScreenStyles.header}>
        <TouchableOpacity
          style={supportScreenStyles.backButton}
          onPress={() => router.push("/questions")}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={26} color="white" />
        </TouchableOpacity>
        <Text style={supportScreenStyles.headerTitle}>문의사항 작성</Text>
      </View>

      <View style={supportScreenStyles.contentWrapper}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.keyboardAvoidingView}
        >
          <ScrollView
            contentContainerStyle={supportScreenStyles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.inputGroup}>
              <Text style={styles.label}>제목</Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.textInput}
                  placeholder="제목을 입력해 주세요"
                  placeholderTextColor="#8E8E93"
                  value={title}
                  onChangeText={handleTitleChange}
                  editable={!isSubmitting}
                />
              </View>
              {titleError && (
                <Text style={styles.errorText}>※ 제목을 입력해 주세요.</Text>
              )}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>내용</Text>
              <View style={[styles.inputBox, styles.textAreaBox]}>
                <TextInput
                  style={[styles.textInput, styles.textAreaInput]}
                  placeholder="문의 내용을 자세히 작성해 주세요."
                  placeholderTextColor="#8E8E93"
                  multiline
                  textAlignVertical="top"
                  value={content}
                  onChangeText={handleContentChange}
                  editable={!isSubmitting}
                />
              </View>
              {contentError && (
                <Text style={styles.errorText}>※ 내용을 입력해 주세요.</Text>
              )}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>사진 첨부</Text>
              {selectedImage ? (
                <View style={styles.photoBox}>
                  <Image
                    source={{ uri: selectedImage }}
                    style={styles.previewImage}
                    resizeMode="contain"
                  />
                  <TouchableOpacity
                    style={styles.removeImageButton}
                    onPress={removeImage}
                    hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
                    disabled={isSubmitting}
                  >
                    <Ionicons name="close-circle" size={24} color="#FF3B30" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.photoBox}
                  onPress={pickImage}
                  disabled={isSubmitting}
                >
                  <Ionicons name="camera-outline" size={30} color="#8E8E93" />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.scrollBottomSpacer} />
          </ScrollView>

          <View style={styles.submitButtonContainer}>
            <TouchableOpacity
              style={[
                styles.submitButton,
                isSubmitting && styles.submitButtonDisabled,
              ]}
              onPress={handleSubmit}
              activeOpacity={0.8}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitButtonText}>문의 등록하기</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>

      <BottomMenuBar />
      <SuccessPopup visible={modalVisible} onConfirm={handlePopupConfirm} />
    </SafeAreaView>
  );
}

const popupStyles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  popupContainer: {
    width: 340,
    backgroundColor: "#F8F8F8",
    borderRadius: 12,
    paddingVertical: 25,
    paddingHorizontal: 20,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  popupTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "black",
    marginBottom: 15,
    textAlign: "center",
    fontFamily: APP_FONT_FAMILY,
  },
  popupDescription: {
    fontSize: 12,
    fontWeight: "500",
    color: "rgba(0, 0, 0, 0.60)",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 20,
    fontFamily: APP_FONT_FAMILY,
  },
  confirmButton: {
    width: 100,
    height: 45,
    backgroundColor: "#152980",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  buttonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
    fontFamily: APP_FONT_FAMILY,
  },
});

const styles = StyleSheet.create({
  keyboardAvoidingView: {
    flex: 1,
    width: "100%",
  },
  inputGroup: {
    marginBottom: supportNormalize(18),
  },
  label: {
    fontSize: supportNormalize(16),
    fontWeight: "600",
    color: "black",
    marginBottom: supportNormalize(8),
    marginLeft: supportNormalize(4),
    fontFamily: APP_FONT_FAMILY,
  },
  inputBox: {
    backgroundColor: "white",
    borderRadius: supportNormalize(10),
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.30)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
    justifyContent: "center",
    paddingHorizontal: supportNormalize(11),
    height: supportNormalize(50),
  },
  textInput: {
    fontSize: supportNormalize(16),
    color: "black",
    height: "100%",
    fontFamily: APP_FONT_FAMILY,
    ...TEXT_INPUT_OUTLINE_RESET,
  },
  textAreaBox: {
    height: supportNormalize(120),
    justifyContent: "flex-start",
    paddingTop: supportNormalize(10),
    paddingBottom: supportNormalize(10),
  },
  textAreaInput: {
    height: "100%",
  },
  photoBox: {
    width: supportNormalize(120),
    height: supportNormalize(120),
    backgroundColor: "#F3F3F5",
    borderRadius: supportNormalize(10),
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.30)",
    justifyContent: "center",
    alignItems: "center",
    overflow: "visible",
    position: "relative",
  },
  previewImage: {
    width: "100%",
    height: "100%",
    borderRadius: supportNormalize(10),
  },
  removeImageButton: {
    position: "absolute",
    top: supportNormalize(-8),
    right: supportNormalize(-8),
    backgroundColor: "white",
    borderRadius: supportNormalize(12),
  },
  scrollBottomSpacer: {
    height: supportNormalize(100),
  },
  submitButtonContainer: {
    position: "absolute",
    bottom: supportNormalize(110),
    left: supportNormalize(22),
    right: supportNormalize(22),
  },
  submitButton: {
    backgroundColor: "#152980",
    borderRadius: supportNormalize(10),
    height: supportNormalize(50),
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 3,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: "white",
    fontSize: supportNormalize(16),
    fontWeight: "700",
    fontFamily: APP_FONT_FAMILY,
  },
  errorText: {
    marginTop: supportNormalize(10),
    color: "#FF1919",
    fontSize: supportNormalize(9),
    fontFamily: APP_FONT_FAMILY,
    fontWeight: "400",
  },
});
