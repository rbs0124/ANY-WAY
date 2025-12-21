import React, { useState } from 'react';
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// 1. 데이터 타입 정의
interface ChatParams {
    departureTime?: string;
    remainingTime?: string;
}

interface Message {
    id: string;
    type: 'system' | 'user_left' | 'user_right'; // 메시지 종류 구분
    content: string;        // 메시지 내용 또는 시스템 메시지의 학번
    userId?: string;        // 채팅 메시지 보낸 사람 학번 (시스템 메시지는 제외)
    time?: string;          // 채팅 전송 시간 (시스템 메시지는 제외)
}

export default function ChatScreen() {
    const insets = useSafeAreaInsets();
    const router = useRouter();
    
    const params = useLocalSearchParams() as unknown as ChatParams;
    const departureTime = params.departureTime || "12:00";
    const remainingTime = params.remainingTime || "05:23";

    // 1. 기존 안내 팝업 (일단 꺼둠)
    const [isInitialModalVisible, setInitialModalVisible] = useState(false);

    // 2. 출발시간 도착 팝업 (true로 설정해둠)
    const [isArrivalModalVisible, setArrivalModalVisible] = useState(true);

    // 3. 채팅 데이터 관리 (가변 데이터 예시)
    const [messages, setMessages] = useState<Message[]>([
        // 시스템 메시지 (기존)
        { id: '1', type: 'system', content: '2020E7215' },
        { id: '2', type: 'system', content: '2021E7304' },
        // 채팅 메시지 (상대방 - 왼쪽)
        { id: '3', type: 'user_left', userId: '2020E7215', content: '안녕하세요! 택시 공유 채팅방입니다.', time: '12:05' },
        // 채팅 메시지 (나 - 오른쪽)
        { id: '4', type: 'user_right', userId: '2021E7304', content: '네 안녕하세요~', time: '12:06' },
        // ... 추가 메시지들 (상대방)
        { id: '5', type: 'user_left', userId: '2020E7215', content: '몇 분이나 남으셨나요?', time: '12:07' },
        // ... 추가 메시지들 (나)
        { id: '6', type: 'user_right', userId: '2021E7304', content: '저는 5분 정도 남았습니다!', time: '12:08' },
        // ... 더 많은 데이터가 여기 추가될 수 있음
    ]);

    // 두 팝업 중 하나라도 켜져 있으면 배경 정리
    const isAnyModalVisible = isInitialModalVisible || isArrivalModalVisible;

    // 팝업 닫으면 전체 메시지를 보여주는 필터링 로직
    const displayedMessages = isInitialModalVisible 
        ? messages.filter(msg => msg.type === 'system') 
        : messages;

    return (
        <View style={styles.fullContainer}>
            <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />
            
            <View style={[styles.header, { paddingTop: insets.top }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.iconButton}>
                    <Ionicons name="arrow-back" size={26} color="white" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>
                    출발시간 [{departureTime}] | 남은시간 [{remainingTime}]
                </Text>
                <TouchableOpacity style={styles.iconButton}>
                    <Ionicons name="menu" size={30} color="white" />
                </TouchableOpacity>
            </View>

            {/* 2. 채팅 내용 */}
            <ScrollView 
                style={styles.chatContainer}
                contentContainerStyle={styles.scrollContent}
            >
                {/* 팝업이 떠 있을 때만(초기 상태) 안내 문구 표시 */}
                {isAnyModalVisible && (
                <View style={styles.noticeBox}>
                    <Text style={styles.noticeText}>
                        앱사용 안내문구 팝업 메시지.앱사용 안내문구 팝업 메시지.앱사용 안내문구 팝업 메시지.
                    </Text>
                </View>
                )}

                {/* 메시지 리스트 렌더링 (map 함수로 종류별 분기 처리) */}
                {messages.map((msg) => {
                    // 1. 시스템 메시지 (입장 알림)
                    if (msg.type === 'system') {
                        return (
                            <View key={msg.id} style={styles.systemMessagePill}>
                                <Text style={styles.systemMessageText}>
                                    <Text style={styles.userId}>{msg.content}</Text>
                                    님이 입장하셨습니다
                                </Text>
                            </View>
                        );
                    }
                    // 2. 상대방 메시지 (왼쪽 정렬)
                    else if (msg.type === 'user_left') {
                        return (
                            <View key={msg.id} style={styles.leftMessageContainer}>
                                <Text style={styles.senderId}>{msg.userId}</Text>
                                <View style={styles.messageRowLeft}>
                                    <View style={styles.leftBubble}>
                                        <Text style={styles.messageText}>{msg.content}</Text>
                                    </View>
                                    <Text style={styles.timeText}>{msg.time}</Text>
                                </View>
                            </View>
                        );
                    } 
                    // 3. 내 메시지 (오른쪽 정렬)
                    else if (msg.type === 'user_right') {
                        return (
                            <View key={msg.id} style={styles.rightMessageContainer}>
                                <Text style={styles.senderIdRight}>{msg.userId}</Text>
                                <View style={styles.messageRowRight}>
                                    <Text style={styles.timeText}>{msg.time}</Text>
                                    <View style={styles.rightBubble}>
                                        <Text style={styles.messageText}>{msg.content}</Text>
                                    </View>
                                </View>
                            </View>
                        );
                    }
                    return null; 
                })}
            </ScrollView>

            {/* 3. 하단 입력창 */}
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <View style={[
                    styles.inputWrapper, 
                    { paddingBottom: insets.bottom + 12 } 
                ]}>
                    <View style={styles.inputContainer}>
                        {/* 도착 팝업이 떠 있을 때만 파란 원 표시 */}
                        {isArrivalModalVisible && (
                            <View style={styles.highlightCircle} />
                        )}  
                        <View style={styles.cardIconBox}>
                            <Ionicons name="card-outline" size={22} color="#2A3F96" />
                        </View>
                        <TextInput
                            style={styles.input}
                            placeholder="메시지 입력"
                            placeholderTextColor="#828282"
                        />
                        
                        <TouchableOpacity>
                             <Ionicons name="arrow-forward" size={26} color="#1E2941" />
                        </TouchableOpacity>
                    </View>
                </View>
            </KeyboardAvoidingView>

            {/* 1. 채팅방 이용 안내 팝업 (Chat 2-1) */}
            <Modal
                animationType="fade"
                transparent={true}
                visible={isInitialModalVisible}
                onRequestClose={() => setInitialModalVisible(false)}
            >
                <View style={styles.modalBackground}>
                    <View style={styles.modalContainer}>
                        <Text style={styles.modalTitle}>채팅방 이용 안내</Text>
                        <Text style={styles.modalContent}>
                            출발시간이 지난 이후로는 결제 확인까지 채팅방에서 퇴장하실 수 없습니다. 출발시간까지 도착하지 못하실 경우, 미리 말씀하시고 채팅방에서 퇴장해주세요.
                        </Text>
                        <TouchableOpacity 
                            style={styles.modalButton}
                            onPress={() => setInitialModalVisible(false)} // 버튼 누르면 팝업 닫기
                        >
                            <Text style={styles.modalButtonText}>확인</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        {/* 2. 출발시간 도착 팝업 (Chat 3-1) */}
            <Modal
                animationType="fade"
                transparent={true}
                visible={isArrivalModalVisible}
                onRequestClose={() => setArrivalModalVisible(false)}
            >
                <View style={styles.modalBackground}>
                    <View style={styles.modalContainer}>
                        <Text style={styles.modalTitle}>출발시간 도착</Text>
                        <Text style={styles.modalContent}>
                            택시비를 결제하신 분이 결제 버튼을 누르고 최종 결제금을 입력해주세요!
                        </Text>
                        <TouchableOpacity 
                            style={styles.modalButton}
                            onPress={() => setArrivalModalVisible(false)}
                        >
                            <Text style={styles.modalButtonText}>확인</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    fullContainer: {
        flex: 1,
        backgroundColor: 'white', 
    },
    header: {
        backgroundColor: '#2A3F96',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingBottom: 5,
    },
    headerTitle: {
        color: 'white',
        fontSize: 15,
        fontWeight: '600',
    },
    iconButton: {
        padding: 5,
    },
    chatContainer: {
        flex: 1,
        backgroundColor: 'white',
    },
    scrollContent: {
        padding: 20,
        paddingBottom: 40,
    },
    noticeBox: {
        width: '90%',
        backgroundColor: '#F1F3F5',
        borderRadius: 12,
        padding: 16,
        marginBottom: 20,
        alignSelf: 'center',
    },
    noticeText: {
        color: '#1E2941',
        fontSize: 13,
        lineHeight: 20,
        textAlign: 'center',
    },
    systemMessagePill: {
        backgroundColor: '#EAECEF',
        borderRadius: 20,
        paddingVertical: 8,
        paddingHorizontal: 12,
        marginBottom: 10,
        alignSelf: 'center',
    },
    systemMessageText: {
        color: '#555',
        fontSize: 13,
    },
    userId: {
        color: '#1E2941',
        fontWeight: '600',
    },
    // 1. 왼쪽 (상대방) 메시지 스타일
    leftMessageContainer: {
        marginBottom: 15,
        alignSelf: 'flex-start', // 왼쪽 정렬
        maxWidth: '75%',
    },
    senderId: {
        color: '#555',
        fontSize: 12,
        marginBottom: 4,
        marginLeft: 4,
    },
    messageRowLeft: {
        flexDirection: 'row',
        alignItems: 'flex-end', // 말풍선 밑바닥이랑 시간 정렬
    },
    leftBubble: {
        backgroundColor: '#F1F3F5', // 회색 말풍선
        borderRadius: 18,
        paddingVertical: 10,
        paddingHorizontal: 15,
    },

    // 2. 오른쪽 (나) 메시지 스타일
    rightMessageContainer: {
        marginBottom: 15,
        alignSelf: 'flex-end', // 오른쪽 정렬
        maxWidth: '75%',
        alignItems: 'flex-end',
    },
    senderIdRight: {
        color: '#555',
        fontSize: 12,
        marginBottom: 4,
        marginRight: 4,
    },
    messageRowRight: {
        flexDirection: 'row',
        alignItems: 'flex-end',
    },
    rightBubble: {
        backgroundColor: '#fff3acff',
        borderRadius: 18,
        paddingVertical: 10,
        paddingHorizontal: 15,
        },

    // 3. 공통 텍스트 및 시간
    messageText: {
        color: '#1E2941',
        fontSize: 14,
        lineHeight: 20,
    },
    timeText: {
        color: '#999',
        fontSize: 11,
        marginHorizontal: 4,
        marginBottom: 0,
    },

    // 4. 입력창 스타일
    inputWrapper: {
        backgroundColor: 'white',
        paddingHorizontal: 16,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#F1F3F5',
    },
    inputContainer: {
        height: 50,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#1E2941',
        borderRadius: 8,
        paddingHorizontal: 12,
    },
    cardIconBox: {
        marginRight: 10,
    },
    input: {
        flex: 1,
        height: '100%',
        color: 'black',
        fontSize: 15,
    },

    // 5. 모달(팝업) 스타일
    modalBackground: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContainer: {
        width: '85%',
        backgroundColor: 'white',
        borderRadius: 16,
        padding: 24,
        alignItems: 'center',
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#1E2941',
        marginBottom: 16,
    },
    modalContent: {
        fontSize: 14,
        color: '#555',
        lineHeight: 22,
        textAlign: 'center',
        marginBottom: 24,
    },
    modalButton: {
        width: '100%',
        backgroundColor: '#2A3F96',
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
    },
    modalButtonText: {
        color: 'white',
        fontSize: 16,
        fontWeight: '600',
    },

    highlightCircle: {
        position: 'absolute',
        left: 2,
        width: 44, 
        height: 44,
        borderRadius: 22,
        borderWidth: 2,
        borderColor: '#2A3F96', 
        zIndex: 10,
    }
});