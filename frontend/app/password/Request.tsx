import React, { useState } from 'react';
import { TextInput, Button, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { useThemeColor } from '@/hooks/use-theme-color';

// 주의: 개발 환경에 따라 API_BASE 값을 바꿔야 합니다.
// Android 에뮬레이터(Android Studio)에서는 10.0.2.2:8000
// Expo on device 또는 iOS 시뮬레이터는 http://127.0.0.1:8000 또는 실제 PC IP를 사용하세요.
const API_BASE = 'http://10.0.2.2:8000';

export default function RequestScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const inputBg = useThemeColor({}, 'background');
  const inputColor = useThemeColor({}, 'text');
  type ApiResponse = { detail?: string };

  const validateEmail = (value: string) => {
    // 간단한 형식 체크 + 학교 도메인 확인
    const re = /^[\w.-]+@[\w.-]+$/;
    return re.test(value) && value.toLowerCase().endsWith('@gs.anyang.ac.kr');
  };

  const onRequest = async () => {
    if (!validateEmail(email)) {
      Alert.alert('오류', '학교 이메일(@gs.anyang.ac.kr)을 입력해주세요.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/users/password/request/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      // 디버깅: 서버 응답 상태와 content-type 확인
      const contentType = res.headers.get('content-type') || '';
      console.log('password request res.status=', res.status, 'content-type=', contentType);

      if (contentType.includes('application/json')) {
        const json = (await res.json()) as ApiResponse;
        Alert.alert(res.ok ? '성공' : '오류', json.detail || '응답이 없습니다');
        if (res.ok) {
          // 다음 화면(코드 입력)으로 이동하며 email 전달 (query param)
          router.push((`/password/Verify?email=${encodeURIComponent(email)}`) as any);
        }
      } else {
        // 종종 API가 도달하지 못해 HTML(예: 404, Expo devtools 페이지 등)이 반환됩니다.
        const text = await res.text();
        console.warn('Non-JSON response from password request:', text.slice(0, 200));
        Alert.alert('오류', `서버가 JSON 대신 HTML을 반환했습니다. 상태: ${res.status}\n${text.slice(0, 500)}`);
      }
    } catch (err) {
      Alert.alert('오류', String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ThemedText type="title">비밀번호 재설정 - 이메일 입력</ThemedText>
      <TextInput
        style={[styles.input, { backgroundColor: inputBg, color: inputColor }]}
        placeholder="학교 이메일(@gs.anyang.ac.kr)"
        placeholderTextColor={inputColor}
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      <Button title={loading ? '요청 중...' : '인증코드 발송'} onPress={onRequest} disabled={loading} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, justifyContent: 'center' },
  title: { fontSize: 18, marginBottom: 12, textAlign: 'center' },
  input: { borderWidth: 1, borderColor: '#ccc', padding: 8, marginBottom: 12, borderRadius: 4 },
});
