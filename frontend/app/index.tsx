import { Redirect, router } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function Index() {
  // ============================================================
  // [개발자 스위치]
  // true  -> 채팅방 바로가기 버튼 보임 (채팅방 테스트 용도)
  // false -> 바로 로그인 화면으로 이동 (평소/팀원들용)
  const IS_TEST_MODE = false; 
  // ============================================================

  // [1] 평소 상태 (로그인 화면으로 리다이렉트)
  if (!IS_TEST_MODE) {
    return <Redirect href="/login" />;
  }

  // [2] 테스트 모드 (채팅방 바로가기 버튼 노출)
  return (
    <View style={styles.container}>
      <Text style={styles.warningText}>⚠️ DEV TEST MODE</Text>
      
      <TouchableOpacity 
        style={styles.button}
        onPress={() => router.push("/chat")}
      >
        <Text style={styles.buttonText}>🚀 채팅방으로 납치하기</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  warningText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "red",
    marginBottom: 20,
  },
  button: {
    backgroundColor: "#2a3f96",
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 10,
  },
  buttonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  }
});