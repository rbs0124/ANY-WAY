import { apiClient } from "@/lib/api";

export type ActiveDepartureRoom = {
  active: boolean;
  room_id?: number;
  ride_post_id?: number;
  departure_time?: string | null;
  is_host?: boolean;
};

function formatDepartureTimeParam(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  const hh = String(parsed.getHours()).padStart(2, "0");
  const mm = String(parsed.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export async function fetchActiveDepartureRoom(
  token: string,
): Promise<ActiveDepartureRoom> {
  const res = await apiClient.get<ActiveDepartureRoom>(
    "chat/rooms/active-departure/",
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return res.data;
}

export function buildChatRouteParams(data: ActiveDepartureRoom) {
  if (!data.active || data.room_id == null) return null;

  return {
    roomId: String(data.room_id),
    postId:
      data.ride_post_id != null ? String(data.ride_post_id) : undefined,
    departure_time: formatDepartureTimeParam(data.departure_time),
    time: formatDepartureTimeParam(data.departure_time),
    isMyPost: String(Boolean(data.is_host)),
  };
}
