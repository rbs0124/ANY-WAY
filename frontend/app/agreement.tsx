import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  BackHandler,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Markdown from "react-native-markdown-display";

// 약관 데이터 가져오기
import { TERMS_DATA, TermsType } from "@/constants/TermsData";

const { width } = Dimensions.get("window");
const NEXT_BUTTON_HEIGHT = 86;

const TERMS_LIST: { key: TermsType; title: string; required: boolean }[] = [
  { key: "service", title: "서비스 이용 약관", required: true },
  { key: "privacy", title: "개인정보 처리 방침", required: true },
  { key: "consent", title: "개인정보 수집 및 이용 동의", required: true },
  { key: "youth", title: "청소년 보호정책", required: true },
];

export default function AgreementScreen() {
  const insets = useSafeAreaInsets();

  const [agreements, setAgreements] = useState<Record<string, boolean>>(
    TERMS_LIST.reduce((acc, term) => ({ ...acc, [term.key]: false }), {}),
  );
  const [viewingTerm, setViewingTerm] = useState<TermsType | null>(null);
  const [showError, setShowError] = useState(false);

  const isAllChecked = TERMS_LIST.every((term) => agreements[term.key]);

  const handleAllCheck = () => {
    const newValue = !isAllChecked;
    const newAgreements = { ...agreements };
    TERMS_LIST.forEach((term) => {
      newAgreements[term.key] = newValue;
    });
    setAgreements(newAgreements);
    if (newValue) setShowError(false);
  };

  const handleSingleCheck = (key: string) => {
    setAgreements((prev) => {
      const newState = { ...prev, [key]: !prev[key] };
      const allRequiredChecked = TERMS_LIST.every(
        (term) => !term.required || newState[term.key],
      );
      if (allRequiredChecked) setShowError(false);
      return newState;
    });
  };

  const handleMainNext = () => {
    if (isAllChecked) {
      router.push("/register");
    } else {
      setShowError(true);
    }
  };

  useEffect(() => {
    const backAction = () => {
      if (viewingTerm) {
        setViewingTerm(null);
        return true;
      }
      if (router.canGoBack()) {
        router.back();
        return true;
      }
      return false;
    };
    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction,
    );
    return () => backHandler.remove();
  }, [viewingTerm]);

  // 1. 상세 화면 렌더링
  if (viewingTerm) {
    const termData = TERMS_DATA[viewingTerm];
    const termTitle = TERMS_LIST.find((t) => t.key === viewingTerm)?.title;

    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={() => setViewingTerm(null)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={24} color="black" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{termTitle}</Text>
        </View>

        <View style={styles.divider} />

        <ScrollView
          style={[styles.markdownScroll, styles.flexScroll]}
          contentContainerStyle={styles.markdownContent}
        >
          <Markdown style={markdownStyles}>
            {termData ? termData.content : "약관 내용을 불러올 수 없습니다."}
          </Markdown>
        </ScrollView>

        <View
          style={[
            styles.nextButtonFooter,
            { paddingBottom: Math.max(insets.bottom, 0) },
          ]}
        >
          <TouchableOpacity
            style={[styles.nextButton]}
            onPress={() => setViewingTerm(null)}
            activeOpacity={0.8}
          >
            <Text style={styles.nextButtonText}>다음</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // 2. 메인 화면 렌더링
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>약관 동의</Text>
        </View>

        <View style={styles.middleScrollWrap}>
          <ScrollView
            style={styles.mainScroll}
            contentContainerStyle={styles.mainScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* 전체 동의 섹션 */}
            <View style={styles.allAgreeRow}>
              <TouchableOpacity
                style={styles.checkboxContainer}
                onPress={handleAllCheck}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={isAllChecked ? "checkmark-circle" : "ellipse-outline"}
                  size={22}
                  color={isAllChecked ? "#2A3F96" : "#C4C4C4"}
                />
                <Text style={styles.allAgreeText}>전체동의</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.divider} />

            {/* 개별 약관 리스트 */}
            <View style={styles.termsList}>
              {TERMS_LIST.map((term) => (
                <View key={term.key} style={styles.termRow}>
                  <TouchableOpacity
                    style={styles.checkboxContainer}
                    onPress={() => handleSingleCheck(term.key)}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={
                        agreements[term.key]
                          ? "checkmark-circle"
                          : "ellipse-outline"
                      }
                      size={22}
                      color={agreements[term.key] ? "#2A3F96" : "#C4C4C4"}
                    />
                    <Text style={styles.termText}>{term.title}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setViewingTerm(term.key)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons
                      name="chevron-forward"
                      size={20}
                      color="#C4C4C4"
                    />
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            {/* 에러 메시지 */}
            {showError && (
              <Text style={styles.errorText}>※ 모든 약관에 동의를 해주세요</Text>
            )}
          </ScrollView>
        </View>

        <View
          style={[
            styles.nextButtonFooter,
            { paddingBottom: Math.max(insets.bottom, 0) },
          ]}
        >
          <TouchableOpacity
            style={[styles.nextButton]}
            onPress={handleMainNext}
            activeOpacity={0.8}
          >
            <Text style={styles.nextButtonText}>다음</Text>
          </TouchableOpacity>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: "column",
    backgroundColor: "white",
  },

  // [수정] 통합된 헤더 스타일 (가로 정렬)
  headerRow: {
    flexDirection: "row", // 가로 배치
    alignItems: "center", // 세로 중앙 정렬
    height: 60, // 헤더 높이 확보
    paddingHorizontal: 30, // 왼쪽 여백 30
    marginTop: 10, // 상단 여백
  },
  backButton: {
    marginRight: 10, // 아이콘과 텍스트 사이 간격
  },
  headerTitle: {
    fontSize: 24, // 타이틀 크기
    fontFamily: "Inter",
    fontWeight: "bold",
    color: "black",
  },

  middleScrollWrap: {
    flex: 1,
    minHeight: 0,
  },
  mainScroll: {
    flex: 1,
  },
  mainScrollContent: {
    paddingHorizontal: 30,
    paddingTop: 30,
    paddingBottom: 16,
  },
  flexScroll: {
    flex: 1,
    minHeight: 0,
  },
  allAgreeRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 15,
  },
  allAgreeText: {
    fontSize: 16,
    fontFamily: "Inter",
    fontWeight: "500",
    color: "black",
    marginLeft: 8,
  },
  divider: {
    height: 1,
    backgroundColor: "#E5E5E5",
    marginBottom: 15,
    marginHorizontal: 30,
    width: width - 60,
    alignSelf: "center",
  },
  termsList: {
    gap: 10,
  },
  termRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 30,
  },
  checkboxContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  termText: {
    fontSize: 15,
    fontFamily: "Inter",
    fontWeight: "400",
    color: "black",
    marginLeft: 8,
  },
  errorText: {
    marginTop: 10,
    color: "#FF1919",
    fontSize: 9,
    fontFamily: "Inter",
    fontWeight: "400",
  },
  markdownScroll: {
    flex: 1,
    paddingHorizontal: 30,
  },
  markdownContent: {
    paddingBottom: 24,
  },

  nextButtonFooter: {
    backgroundColor: "#2A3F96",
  },
  nextButton: {
    width: width,
    height: NEXT_BUTTON_HEIGHT,
    backgroundColor: "#2A3F96",
    justifyContent: "center",
    alignItems: "center",
  },
  nextButtonText: {
    color: "white",
    fontSize: 20,
    fontFamily: "Inter",
    fontWeight: "500",
  },
});

const markdownStyles = StyleSheet.create({
  body: {
    fontSize: 14,
    color: "black",
    lineHeight: 24,
    textAlign: "justify", // 양쪽 정렬
  },
  // heading2 (## 제목)
  heading2: {
    fontSize: 16,
    marginTop: 5,
    marginBottom: 5,
    fontWeight: "bold",
  },
  // 볼드체 (**텍스트**)
  strong: {
    fontWeight: "bold",
  },
  // 리스트 아이템 (1. 또는 -)
  list_item: {
    marginVertical: 2,
  },
  // 인용문 (> 텍스트)
  blockquote: {
    backgroundColor: "#EFEFEF",
    padding: 10,
    borderRadius: 4,
  },
});
