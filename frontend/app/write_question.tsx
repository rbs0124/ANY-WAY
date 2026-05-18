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
  Pressable,
  Animated,
  Image, // React Native Image 사용
  Alert, // 권한 거부 시 알림용
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker"; // [추가] 이미지 피커 임포트
import BottomMenuBar from "@/components/BottomMenuBar";
import { ModalShield } from "@/components/DismissKeyboard";

// -------------------------------------------------------------------------
// [1] 성공 팝업 컴포넌트
// -------------------------------------------------------------------------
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
  }, [visible]);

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

// -------------------------------------------------------------------------
// [2] 메인 화면 컴포넌트
// -------------------------------------------------------------------------
export default function WriteQuestionScreen() {
  const router = useRouter();
  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedImage, setSelectedImage] = useState<string | null>(null); // [추가] 이미지 상태

  // 에러 상태 관리
  const [titleError, setTitleError] = useState(false);
  const [contentError, setContentError] = useState(false);

  // 시스템 뒤로가기 제어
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
  }, [modalVisible]);

  // [추가] 이미지 선택 함수
  const pickImage = async () => {
    // 갤러리 접근 권한 요청 (필요 시 자동으로 뜸)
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
          "이미지 용량이 15MB를 넘습니다. 더 작은 사진을 선택해주세요.",
        );
        return;
      }
      setSelectedImage(asset.uri);
    }
  };

  // [추가] 이미지 삭제 함수
  const removeImage = () => {
    setSelectedImage(null);
  };

  // 등록 버튼 핸들러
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

    // 실제 전송 로직에는 selectedImage(uri)도 포함해서 보내면 됩니다.
    setModalVisible(true);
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
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/questions")}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={26} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>문의사항 작성</Text>
      </View>

      <View style={styles.contentWrapper}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 1. 제목 입력 */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>제목</Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.textInput}
                  placeholder="제목을 입력해 주세요"
                  placeholderTextColor="#8E8E93"
                  value={title}
                  onChangeText={handleTitleChange}
                />
              </View>
              {titleError && (
                <Text style={styles.errorText}>※ 제목을 입력해 주세요.</Text>
              )}
            </View>

            {/* 2. 내용 입력 */}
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
                />
              </View>
              {contentError && (
                <Text style={styles.errorText}>※ 내용을 입력해 주세요.</Text>
              )}
            </View>

            {/* 3. 사진 첨부 (수정됨) */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>사진 첨부</Text>
              {selectedImage ? (
                // 이미지가 있을 때: 미리보기 + 삭제 버튼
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
                  >
                    <Ionicons name="close-circle" size={24} color="#FF3B30" />
                  </TouchableOpacity>
                </View>
              ) : (
                // 이미지가 없을 때: 카메라 아이콘 (선택 버튼)
                <TouchableOpacity style={styles.photoBox} onPress={pickImage}>
                  <Ionicons name="camera-outline" size={30} color="#8E8E93" />
                </TouchableOpacity>
              )}
            </View>

            <View style={{ height: 100 }} />
          </ScrollView>

          <View style={styles.submitButtonContainer}>
            <TouchableOpacity
              style={styles.submitButton}
              onPress={handleSubmit}
              activeOpacity={0.8}
            >
              <Text style={styles.submitButtonText}>문의 등록하기</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>

      <BottomMenuBar />
      <SuccessPopup visible={modalVisible} onConfirm={handlePopupConfirm} />
    </SafeAreaView>
  );
}

// -------------------------------------------------------------------------
// [3] 스타일 정의
// -------------------------------------------------------------------------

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
  },
  popupDescription: {
    fontSize: 12,
    fontWeight: "500",
    color: "rgba(0, 0, 0, 0.60)",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 20,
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
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: Platform.OS === "android" ? "10%" : 0,
    backgroundColor: "#152980",
  },
  header: {
    height: "7%",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  backButton: {
    position: "absolute",
    left: "5%",
    paddingTop: "1%",
    zIndex: 10,
  },
  headerTitle: {
    color: "white",
    fontSize: 20,
    fontWeight: "700",
  },
  contentWrapper: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    marginTop: 20,
    overflow: "hidden",
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 42,
  },
  inputGroup: {
    marginBottom: 18,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "black",
    marginBottom: 8,
    marginLeft: 4,
  },
  inputBox: {
    backgroundColor: "white",
    borderRadius: 10,
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.30)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
    justifyContent: "center",
    paddingHorizontal: 11,
    height: 50,
  },
  textInput: {
    fontSize: 16,
    color: "black",
    height: "100%",
  },
  textAreaBox: {
    height: 120,
    justifyContent: "flex-start",
    paddingTop: 10,
    paddingBottom: 10,
  },
  textAreaInput: {
    height: "100%",
  },

  // [수정] 사진 관련 스타일
  photoBox: {
    width: 120,
    height: 120,
    backgroundColor: "#F3F3F5",
    borderRadius: 10,
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.30)",
    justifyContent: "center",
    alignItems: "center",
    overflow: "visible", // 삭제 버튼이 튀어나오게 하려면 visible
    position: "relative", // 자식 absolute 배치를 위해
  },
  previewImage: {
    width: "100%",
    height: "100%",
    borderRadius: 10,
  },
  removeImageButton: {
    position: "absolute",
    top: -8,
    right: -8,
    backgroundColor: "white", // 아이콘 뒤 배경
    borderRadius: 12,
  },

  submitButtonContainer: {
    position: "absolute",
    bottom: 110,
    left: 22,
    right: 22,
  },
  submitButton: {
    backgroundColor: "#152980",
    borderRadius: 10,
    height: 50,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 3,
  },
  submitButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "700",
  },
  errorText: {
    marginTop: 10,
    color: "#FF1919",
    fontSize: 9,
    fontFamily: "Inter",
    fontWeight: "400",
  },
});
