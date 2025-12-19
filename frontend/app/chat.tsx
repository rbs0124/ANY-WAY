import React from 'react';
import {
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
// 아이콘 라이브러리 불러오기
import { Ionicons } from '@expo/vector-icons';

export default function ChatScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#2A3F96" />
      
      {/* 1. 헤더 */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton}>
          {/* 뒤로가기 아이콘 */}
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        
        <Text style={styles.headerTitle}>출발시간 [12:00] | 남은시간 [05:23]</Text>
        
        <TouchableOpacity style={styles.iconButton}>
          {/* 햄버거 메뉴 아이콘 */}
          <Ionicons name="menu" size={28} color="white" />
        </TouchableOpacity>
      </View>

      {/* 2. 채팅 내용 */}
      <ScrollView 
        style={styles.chatContainer}
        contentContainerStyle={styles.scrollContent}
      >
        {/* 안내 문구 박스 */}
        <View style={styles.noticeBox}>
          <Text style={styles.noticeText}>
            앱사용 안내문구 팝업 메시지.앱사용 안내문구 팝업 메시지.앱사용 안내문구 팝업 메시지.
          </Text>
        </View>

        {/* 입장 알림 메시지들 */}
        <View style={styles.systemMessagePill}>
          <Text style={styles.systemMessageText}>
            <Text style={styles.userId}>2021E7304</Text>님이 입장하셨습니다
          </Text>
        </View>
        <View style={styles.systemMessagePill}>
          <Text style={styles.systemMessageText}>
            <Text style={styles.userId}>2022E7158</Text>님이 입장하셨습니다
          </Text>
        </View>
        <View style={styles.systemMessagePill}>
          <Text style={styles.systemMessageText}>
            <Text style={styles.userId}>2021E7890</Text>님이 입장하셨습니다
          </Text>
        </View>
      </ScrollView>

      {/* 3. 하단 입력창 */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <View style={styles.inputWrapper}>
          <View style={styles.inputContainer}>
            {/* 카드 아이콘 */}
            <View style={styles.cardIconBox}>
              <Ionicons name="card-outline" size={20} color="#2A3F96" />
            </View>
            
            <TextInput
              style={styles.input}
              placeholder="메시지 입력"
              placeholderTextColor="#828282"
            />
            
            {/* 전송 화살표 아이콘 */}
            <TouchableOpacity>
               <Ionicons name="arrow-forward" size={24} color="#1E2941" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#2A3F96',
  },
  header: {
    height: 50,
    backgroundColor: '#2A3F96',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  headerTitle: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
  },
  iconButton: {
    padding: 5,
  },
  chatContainer: {
    flex: 1,
    backgroundColor: 'white',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    alignItems: 'center',
  },
  noticeBox: {
    width: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  noticeText: {
    color: '#1E2941',
    fontSize: 12,
    lineHeight: 16.8,
  },
  systemMessagePill: {
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginBottom: 8,
    minWidth: 200,
    alignItems: 'center',
  },
  systemMessageText: {
    color: 'rgba(0, 0, 0, 0.60)',
    fontSize: 12,
  },
  userId: {
    color: '#1E2941',
    fontWeight: '600',
  },
  inputWrapper: {
    backgroundColor: 'white',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    paddingBottom: Platform.OS === 'ios' ? 30 : 12,
  },
  inputContainer: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1E2941',
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  cardIconBox: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    height: '100%',
    color: 'black',
    fontSize: 14,
  },
});