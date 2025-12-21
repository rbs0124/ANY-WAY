import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function ModalScreen() {
  const router = useRouter();

  return (
    // 1. 전체 화면을 덮는 반투명 검은 배경
    <View style={styles.overlay}>
      
      {/* 2. 하얀색 팝업 박스 */}
      <View style={styles.popupBox}>
        
        {/* 제목 영역 */}
        <View style={styles.titleContainer}>
          <Text style={styles.title}>채팅방 이용 안내</Text>
        </View>

        {/* 설명 텍스트 영역 */}
        <View style={styles.descriptionContainer}>
          <Text style={styles.description}>
            출발시간이 지난 이후로는 결제 확인까지 채팅방에서 퇴장하실 수 없습니다. 
            출발시간까지 도착하지 못하실 경우, 미리 말씀하시고 채팅방에서 퇴장해주세요.
          </Text>
        </View>

        {/* 확인 버튼 */}
        <TouchableOpacity 
          style={styles.confirmButton} 
          onPress={() => router.back()} // 누르면 닫기
        >
          <Text style={styles.confirmButtonText}>확인</Text>
        </TouchableOpacity>

      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // 전체 배경 (어둡게 처리)
  overlay: {
    flex: 1,
    justifyContent: 'center', // 세로 중앙 정렬
    alignItems: 'center',     // 가로 중앙 정렬
    backgroundColor: 'rgba(0, 0, 0, 0.50)', // 피그마의 50% 투명도 검은색
  },
  // 팝업 박스 본체
  popupBox: {
    width: 340,               // 피그마 width: 340
    backgroundColor: 'white',
    borderRadius: 12,         // 둥근 모서리
    padding: 25,              // 내부 여백
    // 그림자 효과 (피그마 boxShadow 구현)
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 5,             // 안드로이드 그림자
  },
  // 제목 스타일
  titleContainer: {
    marginBottom: 8,
    alignItems: 'center',
  },
  title: {
    fontSize: 18,             // 피그마 fontSize: 18
    fontWeight: '600',        // 글자 두께
    color: '#1E2941',         // 짙은 남색
    textAlign: 'center',
  },
  // 설명 스타일
  descriptionContainer: {
    marginBottom: 20,
  },
  description: {
    fontSize: 14,             // 피그마 fontSize: 14
    color: 'rgba(0, 0, 0, 0.70)', // 연한 검은색
    textAlign: 'center',
    lineHeight: 21,           // 줄 간격
  },
  // 버튼 스타일
  confirmButton: {
    backgroundColor: '#2A3F96', // 파란색 배경
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  confirmButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
});