import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useRouter, useSegments } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import {
  buildChatRouteParams,
  fetchActiveDepartureRoom,
} from "@/lib/active-departure-room";

/**
 * 출발 후 정산 중인 채팅방이 있으면 메인(탭) 화면에서 자동으로 채팅방으로 복귀합니다.
 */
export function useRedirectToActiveDepartureRoom() {
  const { token, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const redirectingRef = useRef(false);
  const [foregroundTick, setForegroundTick] = useState(0);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        redirectingRef.current = false;
        setForegroundTick((value) => value + 1);
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (segments[0] === "chat") {
      redirectingRef.current = false;
    }
  }, [segments]);

  useEffect(() => {
    if (isLoading || !token || redirectingRef.current) return;

    const root = segments[0];
    if (root === "chat") return;
    if (root !== "(tabs)") return;

    let cancelled = false;

    void (async () => {
      try {
        const data = await fetchActiveDepartureRoom(token);
        if (cancelled || !data.active) return;

        const params = buildChatRouteParams(data);
        if (!params) return;

        redirectingRef.current = true;
        router.replace({
          pathname: "/chat",
          params,
        });
      } catch (error) {
        console.warn("[active-departure] 채팅방 복귀 확인 실패:", error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, isLoading, segments, router, foregroundTick]);
}
