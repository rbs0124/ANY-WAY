import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import {
  fetchNotifications,
  markNotificationAsRead,
  type AppNotificationItem,
} from "@/lib/notification-api";
import {
  getNotificationAlertTitle,
  isNavigableNotification,
  navigateToChatFromNotification,
} from "@/lib/notification-routing";
import { setAppBadgeCount } from "@/lib/push-notifications";
import {
  supportNormalize,
  supportScreenStyles,
} from "@/constants/supportLayout";

function formatNotificationTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { ensureAccessToken } = useAuth();
  const [items, setItems] = useState<AppNotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadNotifications = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setErrorMessage(null);

    try {
      const access = await ensureAccessToken();
      if (!access) {
        setItems([]);
        return;
      }

      const data = await fetchNotifications(access);
      setItems(data);
      const unreadCount = data.filter((item) => !item.is_read).length;
      await setAppBadgeCount(unreadCount);
    } catch {
      setErrorMessage("알림 목록을 불러오지 못했습니다.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [ensureAccessToken]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handlePress = async (item: AppNotificationItem) => {
    const access = await ensureAccessToken();
    if (access && !item.is_read) {
      await markNotificationAsRead(access, item.id);
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, is_read: true } : row,
        ),
      );
      const unreadCount = items.filter(
        (row) => row.id !== item.id && !row.is_read,
      ).length;
      await setAppBadgeCount(unreadCount);
    }

    if (isNavigableNotification(item)) {
      navigateToChatFromNotification(router, item);
      return;
    }

    if (item.link_info?.message) {
      setErrorMessage(item.link_info.message);
    }
  };

  const renderItem = ({ item }: { item: AppNotificationItem }) => {
    const ended = item.link_info?.status === "ENDED";
    return (
      <Pressable
        style={({ pressed }) => [
          styles.item,
          !item.is_read && styles.unreadItem,
          pressed && styles.itemPressed,
        ]}
        onPress={() => void handlePress(item)}
      >
        <View style={styles.itemHeader}>
          <Text style={styles.itemType}>
            {getNotificationAlertTitle(item.notification_type)}
          </Text>
          <Text style={styles.itemTime}>{formatNotificationTime(item.created_at)}</Text>
        </View>
        <Text style={styles.itemMessage}>{item.message}</Text>
        {ended ? (
          <Text style={styles.itemHint}>종료된 채팅방입니다.</Text>
        ) : null}
      </Pressable>
    );
  };

  return (
    <SafeAreaView
      style={supportScreenStyles.container}
      edges={["top", "left", "right"]}
    >
      <View style={supportScreenStyles.header}>
        <Pressable
          style={supportScreenStyles.backButton}
          onPress={() => router.back()}
          hitSlop={10}
        >
          <Ionicons name="chevron-back" size={26} color="white" />
        </Pressable>
        <Text style={supportScreenStyles.headerTitle}>알림함</Text>
      </View>

      <View style={supportScreenStyles.contentWrapper}>
        {isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#152980" />
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderItem}
            contentContainerStyle={
              items.length === 0 ? styles.emptyContainer : styles.listContent
            }
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={() => void loadNotifications(true)}
                tintColor="#152980"
              />
            }
            ListEmptyComponent={
              <View style={styles.centerBox}>
                <Text style={styles.emptyText}>
                  {errorMessage ?? "받은 알림이 없습니다."}
                </Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: supportNormalize(16),
    paddingBottom: supportNormalize(24),
  },
  item: {
    backgroundColor: "#FFFFFF",
    borderRadius: supportNormalize(12),
    padding: supportNormalize(16),
    marginTop: supportNormalize(12),
    borderWidth: 0.5,
    borderColor: "rgba(0,0,0,0.08)",
  },
  unreadItem: {
    borderColor: "#152980",
    backgroundColor: "#F7F9FF",
  },
  itemPressed: {
    opacity: 0.85,
  },
  itemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: supportNormalize(8),
  },
  itemType: {
    fontSize: supportNormalize(12),
    fontWeight: "700",
    color: "#152980",
  },
  itemTime: {
    fontSize: supportNormalize(11),
    color: "#888",
  },
  itemMessage: {
    fontSize: supportNormalize(14),
    color: "#222",
    lineHeight: supportNormalize(20),
  },
  itemHint: {
    marginTop: supportNormalize(8),
    fontSize: supportNormalize(12),
    color: "#B71313",
  },
  centerBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: supportNormalize(24),
  },
  emptyContainer: {
    flexGrow: 1,
  },
  emptyText: {
    fontSize: supportNormalize(14),
    color: "#666",
    textAlign: "center",
  },
});
