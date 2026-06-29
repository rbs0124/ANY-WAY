import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TouchableOpacity,
  ScrollView,
  Switch,
  ActivityIndicator,
  BackHandler,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import BottomMenuBar from "@/components/BottomMenuBar";
import { API_BASE_URL } from "@/constants/api";
import { useAuth } from "@/context/AuthContext";
import { APP_FONT_FAMILY } from "@/constants/typography";

interface NotificationSettings {
  joins_leaves: boolean;
  payment: boolean;
  departure: boolean;
}

interface BackendNotificationSettings {
  allow_chat_messages: boolean;
  allow_joins_leaves: boolean;
  allow_departure: boolean;
  allow_payment: boolean;
}

const FRONTEND_TO_BACKEND: Record<
  keyof NotificationSettings,
  keyof BackendNotificationSettings
> = {
  joins_leaves: "allow_joins_leaves",
  payment: "allow_payment",
  departure: "allow_departure",
};

const TOGGLE_LABELS: Record<keyof NotificationSettings, string> = {
  joins_leaves: "공고 참여/이탈 알림",
  payment: "정산 알림",
  departure: "출발 알림",
};

const TOGGLE_ORDER: (keyof NotificationSettings)[] = [
  "joins_leaves",
  "payment",
  "departure",
];

function mapBackendToFrontend(
  backend: BackendNotificationSettings,
): NotificationSettings {
  return {
    joins_leaves: backend.allow_joins_leaves,
    payment: backend.allow_payment,
    departure: backend.allow_departure,
  };
}

const SettingToggleItem = ({
  title,
  value,
  onToggle,
  isUpdating,
  disabled,
}: {
  title: string;
  value: boolean;
  onToggle: () => void;
  isUpdating: boolean;
  disabled: boolean;
}) => (
  <Pressable
    style={({ pressed }) => [
      styles.itemContainer,
      pressed && styles.itemPressed,
    ]}
    onPress={onToggle}
    disabled={disabled || isUpdating}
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
        onValueChange={onToggle}
        disabled={disabled || isUpdating}
      />
    )}
  </Pressable>
);

export default function NotificationSettingsScreen() {
  const router = useRouter();
  const { ensureAccessToken } = useAuth();
  const [settings, setSettings] = useState<NotificationSettings>({
    joins_leaves: true,
    payment: true,
    departure: true,
  });
  const [masterEnabled, setMasterEnabled] = useState(true);
  const [isMasterUpdating, setIsMasterUpdating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingKey, setUpdatingKey] = useState<keyof NotificationSettings | null>(
    null,
  );

  useEffect(() => {
    const backAction = () => {
      router.push("/settings");
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction,
    );

    return () => backHandler.remove();
  }, [router]);

  const fetchSettings = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    try {
      const access = await ensureAccessToken();
      if (!access) {
        setLoadError("알림 설정을 불러오지 못했습니다.");
        return;
      }

      const [settingsRes, profileRes] = await Promise.all([
        fetch(`${API_BASE_URL}/users/notification-settings/`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${access}`,
            Accept: "application/json",
          },
        }),
        fetch(`${API_BASE_URL}/users/profile/`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${access}`,
            Accept: "application/json",
          },
        }),
      ]);

      if (!settingsRes.ok || !profileRes.ok) {
        setLoadError("알림 설정을 불러오지 못했습니다.");
        return;
      }

      const data = (await settingsRes.json()) as BackendNotificationSettings;
      setSettings(mapBackendToFrontend(data));

      const profile = (await profileRes.json()) as { bell_bool?: boolean };
      setMasterEnabled(profile.bell_bool ?? true);
    } catch {
      setLoadError("알림 설정을 불러오지 못했습니다.");
    } finally {
      setIsLoading(false);
    }
  }, [ensureAccessToken]);

  useEffect(() => {
    void fetchSettings();
  }, [fetchSettings]);

  const handleUpdateSetting = async (key: keyof NotificationSettings) => {
    const backendKey = FRONTEND_TO_BACKEND[key];
    const newValue = !settings[key];
    const previousSettings = settings;

    setUpdatingKey(key);
    setSettings((prev) => ({ ...prev, [key]: newValue }));

    try {
      const access = await ensureAccessToken();
      if (!access) {
        setSettings(previousSettings);
        Alert.alert("오류", "오류로 인해 설정을 저장하지 못했습니다");
        return;
      }

      const response = await fetch(
        `${API_BASE_URL}/users/notification-settings/`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${access}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ [backendKey]: newValue }),
        },
      );

      if (!response.ok) {
        setSettings(previousSettings);
        Alert.alert("오류", "오류로 인해 설정을 저장하지 못했습니다");
        return;
      }

      const data = (await response.json()) as BackendNotificationSettings;
      setSettings(mapBackendToFrontend(data));
    } catch {
      setSettings(previousSettings);
      Alert.alert("오류", "오류로 인해 설정을 저장하지 못했습니다");
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleToggleMaster = async () => {
    const newValue = !masterEnabled;
    const previous = masterEnabled;

    setIsMasterUpdating(true);
    setMasterEnabled(newValue);

    try {
      const access = await ensureAccessToken();
      if (!access) {
        setMasterEnabled(previous);
        Alert.alert("오류", "오류로 인해 설정을 저장하지 못했습니다");
        return;
      }

      const response = await fetch(`${API_BASE_URL}/users/settings/push/`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${access}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ is_push_enabled: newValue }),
      });

      if (!response.ok) {
        setMasterEnabled(previous);
        Alert.alert("오류", "오류로 인해 설정을 저장하지 못했습니다");
        return;
      }
    } catch {
      setMasterEnabled(previous);
      Alert.alert("오류", "오류로 인해 설정을 저장하지 못했습니다");
    } finally {
      setIsMasterUpdating(false);
    }
  };

  const isInteractionDisabled = isLoading || loadError !== null;
  const isDetailDisabled = isInteractionDisabled || !masterEnabled;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/settings")}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={26} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>푸쉬 알림 설정</Text>
      </View>

      <View style={styles.contentWrapper}>
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#152980" />
          </View>
        ) : loadError ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{loadError}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => void fetchSettings()}
            >
              <Text style={styles.retryButtonText}>다시 시도</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.scrollContent}>
            <SettingToggleItem
              title="전체 알림"
              value={masterEnabled}
              isUpdating={isMasterUpdating}
              disabled={isInteractionDisabled}
              onToggle={() => void handleToggleMaster()}
            />

            <View style={styles.sectionDivider} />

            <View style={!masterEnabled && styles.detailSectionDisabled}>
              {TOGGLE_ORDER.map((key) => (
                <SettingToggleItem
                  key={key}
                  title={TOGGLE_LABELS[key]}
                  value={settings[key]}
                  isUpdating={updatingKey === key}
                  disabled={isDetailDisabled}
                  onToggle={() => void handleUpdateSetting(key)}
                />
              ))}
            </View>
          </ScrollView>
        )}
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
  headerTitle: {
    color: "white",
    fontSize: 20,
    fontWeight: "700",
    fontFamily: APP_FONT_FAMILY,
  },
  contentWrapper: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    marginTop: 20,
  },
  scrollContent: { paddingHorizontal: 22, paddingTop: 40, paddingBottom: 100 },
  sectionDivider: {
    height: 1,
    backgroundColor: "#E5E5E5",
    marginBottom: 16,
  },
  detailSectionDisabled: { opacity: 0.4 },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  errorText: {
    color: "#FF1919",
    fontSize: 14,
    fontWeight: "500",
    textAlign: "center",
    marginBottom: 16,
    fontFamily: APP_FONT_FAMILY,
  },
  retryButton: {
    backgroundColor: "#152980",
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
    fontFamily: APP_FONT_FAMILY,
  },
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
  itemText: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: APP_FONT_FAMILY,
  },
});
