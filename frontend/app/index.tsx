import { useRouter } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function LoginScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>ANY-WAY 로그인</Text>
      
      /* 임시 로그인 버튼 */
      <TouchableOpacity 
        style={styles.loginButton}
        onPress={() => router.push('/chat')}
      >
        <Text style={styles.buttonText}>채팅방 확인하러 가기 👉</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center', 
    backgroundColor: '#fff' 
  },
  title: { 
    fontSize: 24, 
    fontWeight: 'bold', 
    marginBottom: 50, 
    color: '#2A3F96' 
  },
  loginButton: { 
    backgroundColor: '#FEE500', 
    padding: 15, 
    borderRadius: 10, 
    width: '80%', 
    alignItems: 'center' 
  },
  buttonText: { 
    fontSize: 16, 
    fontWeight: 'bold',
    color: '#333'
  }
});