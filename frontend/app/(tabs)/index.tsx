// app/index.tsx (로그인 화면)
import { useRouter } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function LoginScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>ANY-WAY 로그인</Text>
      
      {/* 임시 로그인 버튼 */}
      <TouchableOpacity 
        style={styles.loginButton}
        onPress={() => router.push('/chat')} // 누르면 채팅방으로 이동
      >
        <Text style={styles.buttonText}>카카오로 시작하기</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 50, color: '#2A3F96' },
  loginButton: { backgroundColor: '#FEE500', padding: 15, borderRadius: 10, width: '80%', alignItems: 'center' },
  buttonText: { fontSize: 16, fontWeight: 'bold' }
});