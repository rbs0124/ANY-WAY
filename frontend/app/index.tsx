import { Redirect } from "expo-router";

export default function Index() {
  // 앱이 켜지면 바로 /login 경로로 보냅니다.
  return <Redirect href="/login" />;
}
