import { DeviceEventEmitter } from "react-native";
import { io, type Socket } from "socket.io-client";
import { SOCKET_URL } from "@/constants/api";

let socketRef: Socket | null = null;
let pendingSchedule: ReturnType<typeof setTimeout> | null = null;

/**
 * 홈 화면용 Socket.IO — HTTP 로그인·Fetch 생명주기와 완전히 분리.
 * `setTimeout(0)`으로 다음 태스크에 붙여 로그인 스레드/라우팅을 블로킹하지 않음.
 */
export function disconnectHomeSocket(): void {
  if (pendingSchedule !== null) {
    clearTimeout(pendingSchedule);
    pendingSchedule = null;
  }
  try {
    if (socketRef) {
      socketRef.removeAllListeners();
      socketRef.disconnect();
      socketRef = null;
    }
  } catch (e) {
    console.error("[home-socket] disconnect 실패:", e);
  }
}

function attachHomeSocketListeners(socket: Socket): void {
  socket.on("connect", () => {
    console.log("[home-socket] connected:", socket.id);
  });

  socket.on("room.created", () => {
    DeviceEventEmitter.emit("event.refreshPosts");
  });

  socket.on("room.deleted", () => {
    DeviceEventEmitter.emit("event.refreshPosts");
  });

  socket.on("room.updated", () => {
    DeviceEventEmitter.emit("event.refreshPosts");
  });

  socket.on("connect_error", (error: Error) => {
    console.error("[home-socket] connect_error:", error?.message ?? error);
  });

  socket.on("disconnect", (reason: string) => {
    console.log("[home-socket] disconnected:", reason);
  });
}

function tryOpenHomeSocket(): void {
  try {
    if (!SOCKET_URL?.trim()) {
      console.error("[home-socket] SOCKET_URL이 비어 있습니다.");
      return;
    }

    if (socketRef?.connected) {
      return;
    }

    if (socketRef) {
      try {
        socketRef.removeAllListeners();
        socketRef.disconnect();
      } catch (e) {
        console.error("[home-socket] 기존 소켓 정리 실패:", e);
      }
      socketRef = null;
    }

    const socket = io(SOCKET_URL, {
      transports: ["websocket"],
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socketRef = socket;
    attachHomeSocketListeners(socket);
  } catch (e) {
    console.error("[home-socket] 초기화 실패 (io 생성 등):", e);
  }
}

/**
 * HTTP 세션 확정 이후 호출. 동기 스택을 빠져난 뒤 소켓만 시도.
 */
export function scheduleHomeSocketConnect(): void {
  if (pendingSchedule !== null) {
    clearTimeout(pendingSchedule);
  }
  pendingSchedule = setTimeout(() => {
    pendingSchedule = null;
    try {
      tryOpenHomeSocket();
    } catch (e) {
      console.error("[home-socket] schedule 내부 예외:", e);
    }
  }, 0);
}
