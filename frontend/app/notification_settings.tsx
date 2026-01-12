import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TouchableOpacity,
  ScrollView,
  Switch,
  ActivityIndicator, // 로딩 표시용
  BackHandler,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import BottomMenuBar from "@/components/BottomMenuBar";

// 1. 데이터 타입 정의 (백엔드와 약속할 데이터 규격)
interface NotificationSettings {
  request: boolean;
  start: boolean;
  end: boolean;
  push: boolean;
}

const SettingToggleItem = ({
  title,
  value,
  onToggle,
  isUpdating, // 현재 서버와 통신 중인지 여부
}: {
  title: string;
  value: boolean;
  onToggle: () => void;
  isUpdating: boolean;
}) => (
  // [개선] Pressable로 전체 영역을 감싸 클릭 범위 확장
  <Pressable
    style={({ pressed }) => [
      styles.itemContainer,
      pressed && styles.itemPressed, // 터치 시 시각적 피드백
    ]}
    onPress={onToggle}
    disabled={isUpdating} // 통신 중에는 중복 클릭 방지
  >
    <Text style={styles.itemText}>{title}</Text>

    {isUpdating ? (
      <ActivityIndicator size="small" color="#152980" />
    ) : (
      <Switch
        trackColor={{ false: "#D0D0D0", true: "#152980" }}
        thumbColor={"#ffffff"}
        ios_backgroundColor="#D0D0D0"
        value={value}
        // Switch 자체의 터치 이벤트가 Pressable과 충돌하지 않도록 설정
        pointerEvents="none"
      />
    )}
  </Pressable>
);

export default function NotificationSettingsScreen() {
  const router = useRouter();
  const [settings, setSettings] = useState<NotificationSettings>({
    request: true,
    start: true,
    end: true,
    push: true,
  });

  useEffect(() => {
    const backAction = () => {
      // 시스템 뒤로가기 시 무조건 /settings로 이동
      router.push("/settings");
      return true; // 기본 동작(앱 종료 등) 방지
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction
    );

    return () => backHandler.remove(); // 컴포넌트 언마운트 시 리스너 제거
  }, []);

  // 현재 어떤 항목이 서버와 통신 중인지 관리 (ID 저장)
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);

  // 2. 백엔드 통신 시뮬레이션 함수 (연결 직전 핵심 로직)
  const handleUpdateSetting = async (key: keyof NotificationSettings) => {
    const newValue = !settings[key];

    // 로딩 시작
    setUpdatingKey(key);

    try {
      console.log(`[API 요청] ${key} 설정을 ${newValue}로 변경 중...`);

      // 실제 백엔드 fetch가 들어갈 자리 (1초 대기 시뮬레이션)
      await new Promise((resolve) => setTimeout(resolve, 80));

      // 성공 시 상태 업데이트
      setSettings((prev) => ({ ...prev, [key]: newValue }));
      console.log(`[API 완료] ${key} 변경 성공`);
    } catch (error) {
      Alert.alert("오류", "설정 변경에 실패했습니다. 다시 시도해주세요.");
    } finally {
      // 로딩 종료
      setUpdatingKey(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/settings")} // 버튼 클릭 시 /settings로 이동
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={26} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>푸쉬 알림 설정</Text>
      </View>

      <View style={styles.contentWrapper}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {Object.entries(settings).map(([key, value]) => {
            // 한글 매핑 (실제로는 객체나 라이브러리 사용 권장)
            const labels: Record<string, string> = {
              request: "공고모집 요청 알림",
              start: "결제시작 알림",
              end: "결제완료 알림",
              push: "이벤트 푸쉬 알림",
            };

            return (
              <SettingToggleItem
                key={key}
                title={labels[key]}
                value={value}
                isUpdating={updatingKey === key}
                onToggle={() =>
                  handleUpdateSetting(key as keyof NotificationSettings)
                }
              />
            );
          })}
        </ScrollView>
      </View>
      <BottomMenuBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: "10%", backgroundColor: "#152980" },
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
  headerTitle: { color: "white", fontSize: 20, fontWeight: "700" },
  contentWrapper: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    marginTop: 20,
  },
  scrollContent: { paddingHorizontal: 22, paddingTop: 40, paddingBottom: 100 },
  itemContainer: {
    width: "100%",
    height: 50,
    backgroundColor: "white",
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 17,
    marginBottom: 16,
    elevation: 3,
  },
  itemPressed: { opacity: 0.7, backgroundColor: "#f0f0f0" },
  itemText: { fontSize: 14, fontWeight: "700" },
});
