import React, { useState } from 'react';
import {
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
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
    type: 'system' | 'user';
    content: string;
}

export default function ChatScreen() {
    const insets = useSafeAreaInsets();
    const router = useRouter();
    
    const params = useLocalSearchParams() as unknown as ChatParams;
    const departureTime = params.departureTime || "12:00";
    const remainingTime = params.remainingTime || "05:23";

    const [messages, setMessages] = useState<Message[]>([
        { id: '1', type: 'system', content: '2021E7304' },
        { id: '2', type: 'system', content: '2022E7158' },
        { id: '3', type: 'system', content: '2021E7890' },
    ]);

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
                <View style={styles.noticeBox}>
                    <Text style={styles.noticeText}>
                        앱사용 안내문구 팝업 메시지.앱사용 안내문구 팝업 메시지.앱사용 안내문구 팝업 메시지.
                    </Text>
                </View>

                {messages.map((msg) => {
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
        alignItems: 'center',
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
        paddingHorizontal: 20,
        marginBottom: 10,
        minWidth: 200,
        alignItems: 'center',
    },
    systemMessageText: {
        color: '#555',
        fontSize: 13,
    },
    userId: {
        color: '#1E2941',
        fontWeight: '700',
    },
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
});