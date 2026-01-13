import React, { useEffect, useRef, useState } from 'react';
import {
    Alert,
    Animated,
    Dimensions,
    FlatList,
    Image,
    Keyboard,
    LayoutAnimation,
    Modal,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    UIManager,
    View
} from 'react-native';

import CardIcon from '@/components/Credit_card';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

const { width } = Dimensions.get('window');

// [역할 테스트] true: 결제자(방장) / false: 참여자
const AM_I_PAYER = true;

// ====================================================
// [Component] 애니메이션
// ====================================================
const AnimatedModal = ({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) => {
    const fadeAnim = useRef(new Animated.Value(0)).current; 

    useEffect(() => {
        if (visible) {
            Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
        } else {
            fadeAnim.setValue(0);
        }
    }, [visible]);

    if (!visible) return null;

    return (
        <Modal transparent visible={visible} onRequestClose={onClose} animationType="none">
            {/* [수정] 배경을 터치하면 onClose가 실행되도록 TouchableOpacity로 변경 */}
            <TouchableOpacity 
                style={styles.modalOverlay} 
                activeOpacity={1} // 눌렀을 때 깜빡임 방지
                onPress={onClose} // 바깥 누르면 닫힘
            >
                {/* [수정] 팝업창(흰 박스)을 누를 땐 닫히지 않도록 이벤트 전파 차단 */}
                <TouchableWithoutFeedback onPress={() => {}}>
                    <Animated.View
                        style={[
                            {
                                alignItems: 'center', justifyContent: 'center', opacity: fadeAnim,
                                transform: [{ scale: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) }],
                            },
                        ]}
                    >
                        {children}
                    </Animated.View>
                </TouchableWithoutFeedback>
            </TouchableOpacity>
        </Modal>
    );
};

// ====================================================
// 1. 타입 정의 (Types)
// ====================================================
interface User {
    id: number;
    name: string;
    studentId: string;
    isPaid: boolean; // 입금 확인 여부
    time: string;       // 입장 시간
    status: '참여중' | '대기중'; // 참여 상태
    paydoneImage?: any;
}

interface Message {
    id: string;
    type: 'system_notice' | 'system_entry' | 'user_left' | 'user_right'; // 메시지 종류 구분
    content: string;        // 메시지 내용 또는 시스템 메시지의 학번
    userId?: string;        // 채팅 메시지 보낸 사람 학번 (시스템 메시지는 제외)
    time?: string;          // 채팅 전송 시간 (시스템 메시지는 제외)
}

// ====================================================
// Mock Data (가짜 데이터 정의)
// ====================================================
const MOCK_USERS: User[] = [
    { id: 1, name: '김철수', studentId: '2021E7304', isPaid: true, status: '참여중', time: '11:30' },
    { id: 2, name: '이영희', studentId: '2022E7156', isPaid: false, status: '참여중', time: '11:32', 
        paydoneImage: require('../assets/images/receipt_sample.png')
    },
    { id: 3, name: '박민준', studentId: '2021E7201', isPaid: false, status: '참여중', time: '11:35' },
    { id: 4, name: '최지은', studentId: '2023E7089', isPaid: false, status: '대기중', time: '11:40' },
];

const INITIAL_MESSAGES: Message[] = [
    { id: 'n1', type: 'system_notice', content: '앱사용 안내문구 팝업 메시지입니다.' },
    { id: 'e1', type: 'system_entry', content: '2020E7215' },
    { id: 'm1', type: 'user_left', userId: '2020E7215', content: '안녕하세요! 택시 공유 채팅방입니다.', time: '12:05' },
    { id: 'm2', type: 'user_right', userId: '2024E7209', content: '안녕하세여', time: '12:06' },
];

export default function ChatScreen() {
    const insets = useSafeAreaInsets();
    const router = useRouter();

    // 스크롤 제어 & 애니메이션 값
    const scrollViewRef = useRef<ScrollView>(null);
    const slideAnim = useRef(new Animated.Value(width)).current; // 사이드 메뉴용
    // 카드 아이콘 파동 애니메이션 값
    const rippleScale = useRef(new Animated.Value(1)).current;   // 크기 조절용
    const rippleOpacity = useRef(new Animated.Value(0.8)).current; // 투명도 조절용

    // 리스트 제어용 ref
    const flatListRef = useRef<FlatList>(null);

    // 키보드 높이만큼 밀어올릴 애니메이션 값
    const [keyboardHeight, setKeyboardHeight] = useState(0);

    // ====================================================
    // 2. 상태 관리 (State Management)
    // ====================================================
    // [A] 기본 데이터 (Time, Messages, Users)
    const [currentTime, setCurrentTime] = useState("");
    const [departureTime, setDepartureTime] = useState("12:00");
    const [remainingTime, setRemainingTime] = useState("05:23");

    const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
    const [users, setUsers] = useState<User[]>(MOCK_USERS);

    // [B] 흐름 제어 플래그 (Flow Flags)
    const [isArrivalConfirmed, setIsArrivalConfirmed] = useState(false);        // 도착 확인 여부
    const [isPriceSet, setIsPriceSet] = useState(false);                        // 가격 설정 완료 여부
    const [isDepositRequestReceived, setIsDepositRequestReceived] = useState(false); // 입금 요청 받음 여부

    // [C] 모달 가시성 상태 (UI Visibility)
    const [isMenuOpen, setIsMenuOpen] = useState(false);                        // 사이드 메뉴
    const [isInitialNoticeVisible, setInitialNoticeVisible] = useState(true);   // 초기 안내
    const [isArrivalModalVisible, setArrivalModalVisible] = useState(false);    // 도착 알림

    // [D] 방장(Payer) 전용 모달
    const [isPaymentInputVisible, setPaymentInputVisible] = useState(false);    // 금액 입력
    const [isCheckListVisible, setCheckListVisible] = useState(false);          // 입금 확인 체크리스트

    // [E] 참여자(Participant) 전용 모달
    const [isUploadModalVisible, setUploadModalVisible] = useState(false);          // 업로드
    const [isWaitingConfirmModalVisible, setWaitingConfirmModalVisible] = useState(false); // 대기
    const [isCompleteModalVisible, setCompleteModalVisible] = useState(false);      // 완료

    // [F] 로직 데이터 (Input & Error)
    const [peopleCount, setPeopleCount] = useState<number | null>(null);
    const [price, setPrice] = useState(""); // 입력된 금액
    const [uploadedImage, setUploadedImage] = useState(false);

    const [peopleError, setPeopleError] = useState(""); 
    const [priceError, setPriceError] = useState("");
    const [uploadError, setUploadError] = useState("");
    const [checklistError, setChecklistError] = useState("");
    const [inputText, setInputText] = useState(""); // 채팅 입력창에 쓴 글씨 저장하는 변수

    // [G] 키보드 감지 센서 (useEffect)
    const [isKeyboardVisible, setKeyboardVisible] = useState(false);

    useEffect(() => {
        // 1. OS별 이벤트 이름 정하기
        const keyboardShowEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const keyboardHideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

        // 2. 센서 켜기 (이벤트 등록)
        const showSubscription = Keyboard.addListener(keyboardShowEvent, () => setKeyboardVisible(true));
        const hideSubscription = Keyboard.addListener(keyboardHideEvent, () => setKeyboardVisible(false));

        // 3. 청소하기 (이벤트 해제 - 필수)
        return () => {
            showSubscription.remove();
            hideSubscription.remove();
        };
    }, []);

    // [H] 이미지 뷰어 상태
    const [selectedImage, setSelectedImage] = useState<any>(null); // 현재 보고 있는 이미지 소스

    // ====================================================
    // 3. 핸들러 함수 (Helper Functions)
    // ====================================================

    // 안내 팝업이 떠있는지 확인 (배경 메시지 필터링용)    
    const isAnyModalVisible = isInitialNoticeVisible || isArrivalModalVisible;

    // 초기화 로직 (시간 설정 및 입장 메시지 생성)
    useEffect(() => {
        const now = new Date();
        setCurrentTime(`${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`);
        
        // 유저 정보 기반으로 시스템 입장 메시지 생성 (테스트용으로 주석처리함)
        /*
        const logs: Message[] = users.map(u => ({
            id: `sys_${u.id}`, type: 'system_entry', content: u.studentId
        }));
        setMessages(prev => [...prev, ...logs]);
        */
    }, []);

    // 사이드 메뉴 슬라이드 애니메이션
    useEffect(() => {
        Animated.timing(slideAnim, {
            toValue: isMenuOpen ? width * 0 : width,
            duration: 300, 
            useNativeDriver: true,
        }).start();
    }, [isMenuOpen]);

    // 파동 애니메이션 루프 실행
    useEffect(() => {
        // 1. 크기가 커지면서 투명해지는 애니메이션 정의
        const ripple = Animated.parallel([
            Animated.timing(rippleScale, {
                toValue: 2.0, // 1.5배로 커짐
                duration: 1500,
                useNativeDriver: true,
            }),
            Animated.timing(rippleOpacity, {
                toValue: 0,   // 완전히 투명해짐
                duration: 1500,
                useNativeDriver: true,
            })
        ]);

        // 2. 무한 반복 설정 및 실행
        Animated.loop(ripple).start();
    }, []);

    const handleSendMessage = () => {
        // 빈 내용이면 안 보냄
        if (!inputText.trim()) return;

        const newMsg: Message = {
            id: Date.now().toString(), // 유니크한 ID 생성
            type: 'user_right',        // 내 말풍선 (오른쪽)
            userId: '2024E7209',       // 내 학번 (나중에 실제 로그인 정보로 대체)
            content: inputText,
            time: currentTime
        };

        setMessages(prev => [...prev, newMsg]); // 메시지 목록에 추가
        setInputText(""); // 입력창 비우기
    };

    const handleParticipantButton = () => {
        // 참여자용: 입금 확인/업로드 버튼
        if(!AM_I_PAYER && !isDepositRequestReceived) setIsDepositRequestReceived(true);
        setUploadModalVisible(true);
    };
    
    const handlePaymentSubmit = () => { 
        // 1. 유효성 검사 (인원 수, 금액 입력 확인)
        let hasError = false;

        // 인원수 검증 강화: 선택 안 함 OR 실제 인원수와 다름 체크
        if (!peopleCount) { 
            setPeopleError("인원 수를 확인해주세요"); 
            hasError = true; 
        } else if (peopleCount !== users.length) {
            // ★ 선택한 인원수와 현재 방 인원(users.length)이 다르면 에러
            setPeopleError(`현재 참여 인원(${users.length}명)과 똑같이 설정해주세요`);
            hasError = true;
        } else { 
            setPeopleError(""); 
        }
        if (!price) { setPriceError("결제 금액을 확인해주세요"); hasError = true; } 
        else if (isNaN(Number(price)) || Number(price) <= 0) { setPriceError("올바른 결제 금액을 입력해주세요"); hasError = true; } 
        else { setPriceError(""); }

        if (hasError) return;

        // 2. 상태 업데이트
        setPaymentInputVisible(false); 
        setIsPriceSet(true); // 금액 설정 완료 -> 체크리스트 버튼 활성화

        // ★ 1인당 금액 계산 (소수점 버림)
        // 총 금액(price) ÷ 인원수(peopleCount)
        const pricePerPerson = Math.floor(Number(price) / (peopleCount || 1));

        // 3. 채팅방에 정산 요청 메시지 띄우기 (시스템 메시지)
        const sysMsg: Message = {
            id: `sys_pay_${Date.now()}`,
            type: 'system_notice',
            content: `김철수님에게 ${pricePerPerson}원을 입금해 주세요!\n계좌번호: 3333-01-1234567, 카카오뱅크, 예금주 김철수`
        };
        setMessages(prev => [...prev, sysMsg]);
        
        // (테스트용) 내가 참여자라면, 방장이 금액 올리자마자 입금 요청 받은 걸로 처리
        if (!AM_I_PAYER) setIsDepositRequestReceived(true);
    };
    // [방장] 체크리스트에서 입금 확인 토글
    const togglePaymentConfirm = (id: number) => { 
        setUsers(prev => prev.map(u => u.id === id ? { ...u, isPaid: !u.isPaid } : u));
        setChecklistError("");
    };
    // [방장] 체크리스트 최종 완료
    const handleCheckListSubmit = () => { 
        // 본인(1번) 제외하고 나머지 인원들이 다 입금했는지 확인
        // (peopleCount가 설정 안 되어 있으면 기본 4명으로 계산)
        const targetUsers = users.slice(1, peopleCount || 4);
        const allPaid = targetUsers.every(u => u.isPaid);

        if (!allPaid) {
            setChecklistError("모든 인원의 입금을 확인해주세요");
            return;
        } 
        
        setCheckListVisible(false);
        // 정산 완료 알림 및 퇴장
        Alert.alert("알림", "정산이 완료되어 채팅방이 종료됩니다.", [
            { text: "확인", onPress: () => router.replace("/") } // 홈으로 이동
        ]);
    };
    // [참여자] 입금 캡처 업로드
    const handleUploadSubmit = () => { 
        if (!uploadedImage) {
            setUploadError("사진을 업로드 해주세요");
            return;
        }

        // ★ [추가] 내 유저 정보(예: ID가 2번이라고 가정)에 이미지 심어주기 (시뮬레이션)
        // 실제 앱에선 서버에 올리고 URL을 받겠지만, 지금은 로컬 파일로 테스트
        const myId = 2; // 테스트용: 내가 2번 유저(이영희)라고 가정
        setUsers(prev => prev.map(u => u.id === myId ? { 
            ...u, 
            paydoneImage: require('../assets/images/receipt_sample.png') // ★ 준비한 영수증 샘플 이미지 경로 넣기
        } : u));

        setUploadError("");
        setUploadModalVisible(false); 
        setWaitingConfirmModalVisible(true);

        // 채팅방에 이미지 전송 메시지 추가
        const imgMsg: Message = {
            id: `img_${Date.now()}`,
            type: 'user_right',
            content: '[입금 캡처 이미지 전송됨]',
            time: currentTime
        };
        setMessages(prev => [...prev, imgMsg]);
    };

    // ====================================================
    // FlatList 렌더링 함수
    // ====================================================
    const renderMessageItem = ({ item }: { item: Message }) => {
        const msg = item;

        // 1. 안내 문구 (회색 박스)
        if (msg.type === 'system_notice') {
            return (
                <View style={styles.noticeBox}>
                    <Text style={styles.noticeText}>{msg.content}</Text>
                </View>
            );
        }
        // 2. 입장 알림
        if (msg.type === 'system_entry') {
            return (
                <View style={styles.systemMessagePill}>
                    <Text style={styles.systemMessageText}>
                        <Text style={{fontWeight: '600', color: '#1E2941'}}>{msg.content}</Text>님이 입장하셨습니다
                    </Text>
                </View>
            );
        }
        // 3. 상대방 말풍선 (왼쪽)
        if (msg.type === 'user_left') {
            return (
                <View style={styles.leftMessageWrapper}>
                    <Text style={styles.senderId}>{msg.userId}</Text>
                    <View style={styles.messageRow}>
                        <View style={styles.leftBubble}>
                            <Text style={styles.messageText}>{msg.content}</Text>
                        </View>
                        <Text style={styles.timeText}>{msg.time}</Text>
                    </View>
                </View>
            );
        }
        // 4. 내 말풍선 (오른쪽)
        if (msg.type === 'user_right') {
            return (
                <View style={styles.rightMessageWrapper}>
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
    };

    useEffect(() => {
        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

        const onShow = Keyboard.addListener(showEvent, (e) => {
            LayoutAnimation.configureNext({
                duration: e.duration || 250,
                update: {
                    duration: e.duration || 250,
                    // iOS 전용: 키보드 움직임 곡선과 100% 일치시키는 옵션
                    type: LayoutAnimation.Types.keyboard || LayoutAnimation.Types.easeInEaseOut, 
                }
            });
            // 높이값 즉시 변경 (애니메이션은 위 코드가 알아서 처리함)
            setKeyboardHeight(e.endCoordinates.height - insets.bottom);
        });

        const onHide = Keyboard.addListener(hideEvent, (e) => {
            LayoutAnimation.configureNext({
                duration: e.duration || 250,
                update: {
                    duration: e.duration || 250,
                    type: LayoutAnimation.Types.keyboard || LayoutAnimation.Types.easeInEaseOut,
                }
            });
            setKeyboardHeight(0);
        });

        return () => {
            onShow.remove();
            onHide.remove();
        };
    }, [insets.bottom]);

    // ====================================================
    // 4. 화면 렌더링 (Render)
    // ====================================================
    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />
            
            {/* [Header] 상단 네비게이션 */}
            <View style={[styles.header, { paddingTop: insets.top }]}>
                {/* 1. 뒤로가기 버튼  */}
                <TouchableOpacity onPress={() => router.back()} style={styles.iconButton}>
                    <Ionicons name="arrow-back" size={24} color="white" />
                </TouchableOpacity>

                {/* 여기(Text)를 버튼으로 감싸서, 누르면 도착 팝업이 뜨게 함 - 복구 시 텍스트 출발/남은 부분만 남기기 */}
                <TouchableOpacity 
                    onPress={() => {
                        // 테스트용: 이걸 누르면 강제로 도착 시간이 된 것처럼 팝업을 띄움
                        setArrivalModalVisible(true);
                    }}
                >
                    <Text style={styles.headerTitle}>
                        출발시간 [{departureTime}] | 남은시간 [{remainingTime}]
                    </Text>
                </TouchableOpacity>

                {/* 3. 메뉴 버튼 */}
                <TouchableOpacity 
                    style={styles.iconButton}
                    onPress={() => {
                        Keyboard.dismiss(); 
                        setIsMenuOpen(true) 
                    }}
                >
                    <Ionicons name="menu" size={24} color="white" />
                </TouchableOpacity>
            </View>

            {/* [Body] 채팅 메시지 리스트 (ScrollView -> FlatList로 변경) */}
            <FlatList
                ref={flatListRef} // 아까 만든 리모컨 연결
                data={messages}   // 데이터 연결
                renderItem={renderMessageItem} // 1번에서 만든 그리기 함수 연결
                keyExtractor={item => item.id} // 고유 키 설정
                style={styles.chatContainer}
                contentContainerStyle={styles.scrollContent}
                
                // 내용이 추가되거나(onContentSizeChange) 키보드가 올라오면(onLayout) -> 바닥으로 스크롤
                onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
                onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}

                // 안내 문구는 헤더 컴포넌트로 처리 (스크롤 뷰 안에 있던 로직 이동)
                ListHeaderComponent={
                    isAnyModalVisible ? (
                        <View style={styles.noticeBox}>
                            <Text style={styles.noticeText}>
                                앱사용 안내문구 팝업메시지입니다.
                            </Text>
                        </View>
                    ) : null
                }
            />

            {/* [Footer] 하단 메시지 입력창 & 액션 버튼 */}
            <View 
                style={{ 
                    backgroundColor: 'white',
                    paddingBottom: keyboardHeight + insets.bottom + 10
                }}
            >
                <View style={[styles.inputWrapper, { paddingBottom: 0 }]}>

                    {/* (도착 후) 상황별 액션 버튼 영역 */}
                    {isArrivalConfirmed && (
                        <View style={{marginBottom: 10}}>
                            {AM_I_PAYER ? (
                                // [방장] 결제 금액 설정 후 -> 체크리스트 버튼 표시
                                isPriceSet ? (
                                    <TouchableOpacity style={styles.actionButton} onPress={() => setCheckListVisible(true)}>
                                        <Text style={styles.actionButtonText}>결제 확인 (체크리스트)</Text>
                                    </TouchableOpacity>
                                ) : null
                            ) : (
                                // [참여자] 방장이 금액 올리면 -> 입금 확인 버튼 활성화
                                <TouchableOpacity 
                                    style={[styles.actionButton, !isDepositRequestReceived && {backgroundColor:'#ccc'}]} 
                                    onPress={handleParticipantButton}
                                    disabled={!isDepositRequestReceived}
                                >
                                    <Text style={styles.actionButtonText}>입금 확인 (캡처 업로드)</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    )}

                    {/* 메시지 입력창 */}
                    <View style={styles.inputContainer}>
                        <TouchableOpacity
                            style={styles.cardIconBox}
                            onPress={() => {
                                if (AM_I_PAYER) {
                                    // [방장 로직]
                                    if (isPriceSet) {
                                        // 이미 금액을 설정했다면 -> 입금 확인 체크리스트 열기
                                        setCheckListVisible(true);
                                    } else {
                                        // 아직 금액 설정 안 했으면 -> 금액 입력 팝업 열기
                                        setPaymentInputVisible(true);
                                    }
                                } else {
                                    // [참여자 로직]
                                    if (isDepositRequestReceived) {
                                        // 방장이 금액을 올렸다면 -> 업로드 팝업 열기
                                        setUploadModalVisible(true);
                                    } else {
                                        // 아직 안 올렸다면 -> 대기 알림
                                        Alert.alert("알림", "방장이 결제 금액을 입력 중입니다.\n잠시만 기다려주세요.");
                                    }
                                }
                            }}
                        >
                            {/* 방장용 알림: 출발은 했는데(팝업 확인 함) 아직 돈 입력 안 했으면 파동 효과 */}
                            {(AM_I_PAYER && isArrivalConfirmed && !isPriceSet) && (
                                <Animated.View
                                    style={{
                                        position: 'absolute',
                                        width: 36, 
                                        height: 36, 
                                        borderRadius: 18,
                                        backgroundColor: 'transparent',
                                        borderWidth: 3,
                                        borderColor: '#2A3F96',
                                        zIndex: -1,
                                        marginLeft: -6,
                                        transform: [{ scale: rippleScale }],
                                        opacity: rippleOpacity,
                                    }}
                                />
                            )}

                            {/* 참여자용 알림: 정산 요청 받았을 때 */}
                            {(!AM_I_PAYER && isDepositRequestReceived) && (
                                <Animated.View
                                    style={{
                                        position: 'absolute',
                                        width: 36,  // 아이콘(24)보다 약간 크게
                                        height: 36,
                                        borderRadius: 18, // 완전 동그라미
                                        backgroundColor: 'rgba(42, 63, 150, 0.4)', // 반투명 파란색(#2A3F96 기반)
                                        zIndex: -1, // 아이콘 뒤쪽으로 보냄
                                        transform: [{ scale: rippleScale }], // 크기 애니메이션 연결
                                        opacity: rippleOpacity, // 투명도 애니메이션 연결
                                    }}
                                />
                            )}

                            <CardIcon size={24} color="#1E2941" />
                        </TouchableOpacity>

                        <TextInput
                            style={styles.input}
                            placeholder="메시지 입력"
                            placeholderTextColor="#828282"
                            //입력 상태 연결
                            value={inputText}
                            onChangeText={setInputText}
                        />
                        <TouchableOpacity onPress={handleSendMessage}>
                             <Ionicons name="arrow-forward" size={24} color="#1E2941" />
                        </TouchableOpacity>
                    </View>
                </View>
            </View>

            {/* ================================================= */}
            {/* [Menu] 사이드 메뉴 (참여자 목록) */}
            {/* ================================================= */}
            {/* 메뉴 열렸을 때 뒷배경 어둡게 처리 (누르면 닫힘) */}
            {isMenuOpen && (
                <TouchableOpacity 
                    style={styles.backdrop} 
                    activeOpacity={1} 
                    onPress={() => setIsMenuOpen(false)} 
                />
            )}

            {/* 오른쪽에서 스르륵 나오는 서랍(Drawer) */}
            <Animated.View style={[styles.drawer, { transform: [{ translateX: slideAnim }], paddingTop: insets.top + 10 }]}>
                {/* 1. 메뉴 헤더 */}
                <View style={styles.drawerHeader}>
                    <View style={{flexDirection:'row', alignItems:'center'}}>
                        <Image 
                            source={require('../assets/images/chatuser_icon.png')} 
                            style={{width: 20, height: 20, marginRight: 5}}
                            resizeMode='contain'
                        />
                        <Text style={styles.drawerTitle}>채팅방 참여자</Text>
                    </View>
                    <Text style={styles.drawerSubtitle}>현재 {users.length}명이 참여 중입니다</Text>
                    <TouchableOpacity style={styles.closeButton} onPress={() => setIsMenuOpen(false)}>
                        <Ionicons name="close" size={24} color="#0A0A0A" />
                    </TouchableOpacity>
                </View>

                {/* 2. 참여자 리스트 */}
                <View style={{flex:1, paddingHorizontal: 1, marginTop: 8}}>
                    {users.
                    // 방장(isHost=true)을 맨 위로 올리는 정렬 (옵션)
                    // .sort((a, b) => (a.isHost === b.isHost ? 0 : a.isHost ? -1 : 1))
                    map((u, index) => (
                        <View key={u.id} style={styles.userCard}>

                            <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start'}}>
                                
                                {/* [좌측] 정보 영역 (학번, 이름+아이콘, 시간) */}
                                <View>
                                    <Text style={styles.userCardId}>{u.studentId}</Text>
                                    
                                    <View style={{flexDirection: 'row', alignItems: 'center', marginTop: 2}}>
                                        <Text style={styles.userCardName}>{u.name}</Text>

                                        {/* 아이콘: 첫 번째 사람(index 0)이나 isHost가 true면 왕관 */}
                                        {index === 0 && (
                                            <Image 
                                                source={require('../assets/images/crown_icon.png')} 
                                                style={{width: 20, height: 20, marginLeft: 6}}
                                                resizeMode='contain'
                                            />
                                        )}
                                    </View>
                                </View>

                                {/* [우측] 상태 뱃지 */}
                                <View style={[styles.statusBadge, u.status === '대기중' ? {backgroundColor:'#F0F0F0'} : {backgroundColor:'#2A3F96'}]}>
                                    <Text style={[styles.statusText, u.status === '대기중' ? {color:'#888'} : {color:'white'}]}>{u.status}</Text>
                                </View>

                            </View>
                            <Text style={styles.joinTime}>입장 시간: {u.time}</Text>
                        </View>
                    ))}
                </View>

                {/* 3. 하단 안내사항 */}
                <View style={styles.menuFooter}>
                    <Text style={styles.footerTitle}>※안내사항</Text>
                    <Text style={styles.footerText}>1. 출발시간 이후 퇴장 불가</Text>
                    <Text style={styles.footerText}>2. 최대 4명까지 참여 가능</Text>
                    <Text style={styles.footerText}>3. 결제는 1인이 진행합니다</Text>
                </View>
            </Animated.View>

            {/* ================================================= */}
            {/* [Modals] 팝업 모음 */}
            {/* ================================================= */}

            {/* 1. 채팅방 이용 안내 팝업 */}
            <AnimatedModal 
                visible={isInitialNoticeVisible} 
                onClose={() => setInitialNoticeVisible(false)}>
                    <View style={styles.modalContainer}>
                        <Text style={styles.modalTitle}>채팅방 이용 안내</Text>
                        <Text style={styles.modalContent}>
                            출발시간이 지난 이후로는 결제 확인까지{'\n'}
                            채팅방에서 퇴장하실 수 없습니다.{'\n'}
                            출발시간까지 도착하지 못하실 경우, {'\n'}
                            미리 말씀하시고 채팅방에서 퇴장해주세요.
                        </Text>
                        <TouchableOpacity 
                            style={styles.confirmButton}
                            onPress={() => setInitialNoticeVisible(false)} // 버튼 누르면 팝업 닫기
                        >
                            <Text style={styles.confirmButtonText}>확인</Text>
                        </TouchableOpacity>
                    </View>
            </AnimatedModal>

            {/* 2. 출발시간 도착 팝업 */}
            <AnimatedModal
                visible={isArrivalModalVisible}
                onClose={() => setArrivalModalVisible(false)}>
                    <View style={styles.modalContainer}>
                        <Text style={styles.modalTitle}>출발시간 도착</Text>
                        <Text style={styles.modalContent}>
                            <Text style={[styles.modalContent, {marginBottom: 4}]}>택시 탑승이 시작되었습니다.{'\n'}</Text>
                            <Text style={styles.modalContent}>목적지에 도착하여 결제가 완료되면,{'\n'}방장님은 </Text>
                            <Text style={{fontWeight:'bold', color:'#2A3F96'}}>하단의 카드 버튼</Text>
                            <Text style={styles.modalContent}>을 눌러{'\n'}최종 결제 금액을 입력해주세요!</Text>
                        </Text>
                        <TouchableOpacity 
                            style={styles.confirmButton}
                            onPress={() => {
                                // ★ [수정] 확인 누르면 그냥 닫힘 (입력창으로 이동 X)
                                // 실제 입력은 방장이 원할 때 카드 버튼을 눌러서 함
                                setArrivalModalVisible(false);
                                setIsArrivalConfirmed(true);   // ★ [추가] 도착 상태를 true로 확정지어야 애니메이션이 나옴
                            }}
                        >
                            <Text style={styles.confirmButtonText}>확인</Text>
                        </TouchableOpacity>
                    </View>
            </AnimatedModal>

            {/* 3. [방장] 최종 결제 금액 입력 */}
            <AnimatedModal
                visible={isPaymentInputVisible}
                onClose={() => setPaymentInputVisible(false)}>
                    {/* 빈 공간 터치 시 키보드 내리기 감지기 ▼▼▼ */}
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss}> 
                        <View style={styles.modalContainer}>
                            <Text style={styles.modalTitle}>최종 결제 금액 입력</Text>
                            <Text style={styles.modalSubtitle}>택시 요금을 결제하신 금액을 입력해주세요.</Text>

                            {/* 인원 수 선택 */}
                            <View style={styles.section}>
                                <Text style={styles.label}>인원 수</Text>
                                <View style={styles.segmentContainer}>
                                    {[2, 3, 4].map((num, index) => (
                                        <TouchableOpacity
                                            key={num}
                                            style={[
                                                styles.segmentButton,
                                                index === 2 && { borderRightWidth: 0 }, 
                                                peopleCount === num ? styles.segmentButtonSelected : styles.segmentUnselected
                                            ]}
                                            onPress={() => { 
                                                setPeopleCount(num); // 1. 일단 선택 값 저장

                                                // ★ 누르자마자 즉시 검증 로직 실행
                                                if (num !== users.length) {
                                                    setPeopleError(`현재 참여 인원(${users.length}명)과 똑같이 설정해주세요`);
                                                } else {                     
                                                    setPeopleError(""); // 맞으면 에러 메시지 즉시 삭제
                                                }
                                            }}>
                                        <Text style={[
                                            styles.segmentText,
                                            peopleCount === num ? {color:'white'} : {color:'#0A0A0A'}]}>{num}명</Text>
                                        </TouchableOpacity>
                                ))}
                            </View>
                            {peopleError ? <Text style={styles.errorText}>{peopleError}</Text> : null}
                        </View>

                        {/* 결제 금액 입력 */}
                        <View style={styles.section}>
                            <Text style={styles.label}>결제 금액</Text>
                            <View style={styles.inputBox}> 
                                <TextInput
                                    style={styles.textInput}
                                    placeholder="예: 12000"
                                    keyboardType="numeric"
                                    value={price}
                                    onChangeText={(t) => { setPrice(t); setPriceError(""); }}
                                />
                            </View>
                            {priceError ? <Text style={styles.errorText}>{priceError}</Text> : null}
                        </View>

                            {/* 계좌 정보 */}
                            <View style={styles.yellowBox}>
                                <Text style={styles.yellowTitle}>입금 받을 계좌</Text>
                                <Text style={styles.yellowText}>카카오뱅크 3333-01-1234567</Text>
                                <Text style={styles.yellowText}>홍길동</Text>
                            </View>

                            {/* 확인 버튼 */}
                            <TouchableOpacity 
                                style={styles.confirmButton}
                                onPress={handlePaymentSubmit}>
                                <Text style={styles.confirmButtonText}>확인</Text>
                            </TouchableOpacity>
                        </View>
                    </TouchableWithoutFeedback>
            </AnimatedModal>

            {/* 4. [방장] 입금 확인 체크리스트 모달 */}
            <AnimatedModal
                visible={isCheckListVisible}
                onClose={() => setCheckListVisible(false)}
            >
                    <View style={styles.modalContainer}>
                        <Text style={styles.modalTitle}>최종 결제 금액 입금 확인</Text>
                        <Text style={styles.modalSubtitle}>입금 내역 확인 후 체크리스트를 표시해 주세요.</Text>

                        <ScrollView style={{width: '100%', maxHeight: 200, marginBottom: 20}}>
                            {/* 방장(index 0)을 제외한 나머지 인원만 표시 */}
                            {users.slice(1, peopleCount || 4).map((u) => (
                                <View key={u.id} style={styles.checkListItem}>

                                    {/* [좌측] 이름 & 학번 & 갤러리 아이콘 */}    
                                    <View style={{flexDirection: 'row', alignItems: 'center', flex:1}}>
                                        <Text style={styles.checkName}>{u.name}</Text>
                                        <Text style={styles.checkId}>{u.studentId}</Text>

                                        <TouchableOpacity
                                            style={{padding: 4, marginLeft: 6}} // 터치 영역 확보
                                            onPress={() => {
                                                // 이미지가 있을 때만 확대 모달 띄우기
                                                if (u.paydoneImage) {
                                                    setSelectedImage(u.paydoneImage);
                                                } else {
                                                    // (옵션) 이미지가 없으면 알림 띄우기
                                                    Alert.alert("알림", "아직 업로드된 입금 내역이 없습니다.");
                                                }
                                            }}
                                        >
                                            <Image 
                                                source={require('../assets/images/gallery_icon.png')} 
                                                style={{
                                                    width: 20, 
                                                    height: 20, 
                                                    marginRight: 10, 
                                                    tintColor: u.paydoneImage ? '#2A3F96' : '#9f9b9bff' // 틴트 컬러: 이미지가 있으면 파랑, 없으면 회색 (옵션)
                                                }}
                                                resizeMode='contain'
                                            />
                                        </TouchableOpacity>
                                    </View>
                                    
                                    {/* [우측] 입금 확인 버튼 */}
                                    <TouchableOpacity
                                        style={[
                                            styles.checkButton,
                                            u.isPaid ? styles.checkBtnActive : styles.checkBtnInactive
                                        ]}
                                        onPress={() => togglePaymentConfirm(u.id)}
                                    >
                                        <Text style={[
                                            styles.checkBtnText,
                                            u.isPaid ? {color:'white'} : {color:'#0A0A0A'}]}>입금 확인</Text>
                                    </TouchableOpacity>
                                </View>
                        ))}

                        </ScrollView>
                        
                        {checklistError ? <Text style={[styles.errorText, {marginBottom: 10, textAlign:'center'}]}>{checklistError}</Text> : null}

                        <TouchableOpacity 
                            style={styles.confirmButton}
                            onPress={handleCheckListSubmit}
                        >
                            <Text style={styles.confirmButtonText}>확인</Text>
                        </TouchableOpacity>
                    </View>
            </AnimatedModal>

            {/* 5. [참여자] 입금 인증 업로드 모달 */}
            <AnimatedModal
                visible={isUploadModalVisible}
                onClose={() => setUploadModalVisible(false)}
            >
                    <View style={styles.modalContainer}>
                        <Text style={styles.modalTitle}>최종 결제 금액 입금 확인</Text>
                        <Text style={styles.modalSubtitle}>입금 완료 후 화면을 캡처해 업로드 해주세요.</Text>

                        {/* 이미지 업로드 영역 (회색 박스) */}
                        <TouchableOpacity 
                            style={styles.uploadBox}
                            onPress={() => { 
                                setUploadedImage(!uploadedImage); 
                                setUploadError(""); }}
                            >
                            
                            {uploadedImage ? 
                            <Ionicons name="checkmark-circle" size={40} color="#2A3F96" /> : <Ionicons name="image-outline" size={40} color="#ccc" /> }
                            {/* 나중에 실제 이미지가 들어가면 여기에 <Image> 태그 넣으면 됨 */}
                        </TouchableOpacity>
                        
                        {uploadError ? <Text style={[styles.errorText, {marginBottom: 10, textAlign:'center'}]}>{uploadError}</Text> : null}

                        {/* 업로드 버튼 */}
                        <TouchableOpacity 
                            style={styles.confirmButton}
                            onPress={handleUploadSubmit}
                        >
                            <Text style={styles.confirmButtonText}>업로드</Text>
                        </TouchableOpacity>
                    </View>
            </AnimatedModal>

            {/* [참여자] 정산 확인 대기 모달 */}
            <AnimatedModal
                visible={isWaitingConfirmModalVisible}
                onClose={() => setWaitingConfirmModalVisible(false)}
            >
                    <View style={styles.modalContainer}>
                        <Text style={styles.modalTitle}>최종 결제 금액 입금 확인</Text>
                        <View style={{marginVertical: 20}}>
                            <Text style={[styles.modalContent, {marginBottom: 4}]}>최종 결제자의 확인이 완료될 때까지</Text>
                            <Text style={styles.modalContent}>잠시만 기다려주세요</Text>
                        </View>

                        <TouchableOpacity 
                            style={styles.confirmButton}
                            onPress={() => setWaitingConfirmModalVisible(false)}
                        >
                            <Text style={styles.confirmButtonText}>확인</Text>
                        </TouchableOpacity>
                    </View>
            </AnimatedModal>

            {/* 5-2.정산 완료 및 퇴장 모달 */}
            <AnimatedModal
                visible={isCompleteModalVisible}
                onClose={() => setCompleteModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContainer}>
                        <Text style={styles.modalTitle}>최종 결제 금액 입금 확인</Text>
                        <View style={{marginVertical: 20}}>
                            <Text style={styles.modalContentText}>입금이 확인되었습니다.</Text>
                            <Text style={styles.modalContentText}>채팅방에서 퇴장하실 수 있습니다.</Text>
                        </View>

                        <TouchableOpacity 
                            style={styles.confirmButton}
                            onPress={() => setCompleteModalVisible(false)}
                        >
                            <Text style={styles.confirmButtonText}>확인</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </AnimatedModal>

            {/* 6. [공통] 이미지 확대 보기 모달 */}
            <Modal
                visible={!!selectedImage} // 이미지가 있으면 켜짐
                transparent={true}
                onRequestClose={() => setSelectedImage(null)} // 뒤로가기 누르면 꺼짐
            >
                <View style={{flex:1, backgroundColor:'black', justifyContent:'center', alignItems:'center'}}>
                    {/* 닫기 버튼 (우측 상단) */}
                    <TouchableOpacity 
                        style={{position:'absolute', top: 50, right: 20, zIndex:1}}
                        onPress={() => setSelectedImage(null)}
                    >
                        <Ionicons name="close" size={30} color="white" />
                    </TouchableOpacity>

                    {/* 확대된 이미지 */}
                    {selectedImage && (
                        <Image 
                            source={selectedImage} 
                            style={{width: '100%', height: '80%'}} 
                            resizeMode="contain"
                        />
                    )}
                </View>
            </Modal>
        </View>
    );
}

// ====================================================
// 5. 스타일 정의 (Styles)
// ====================================================
const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'white', 
    },
    // --- Header ---
    header: {
        backgroundColor: '#2A3F96',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 21,
        paddingBottom: 10,
        elevation: 4,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 2,
    },
    headerTitle: {
        color: 'white',
        fontSize: 15,
        fontWeight: '500',
    },
    iconButton: {
        padding: 4,
    },

    // --- Chat Area ---
    chatContainer: {
        flex: 1,
        backgroundColor: 'white',
    },
    scrollContent: {
        paddingTop: 16, 
        paddingHorizontal: 24,
        paddingBottom: 40,
    },
    noticeBox: {
        backgroundColor: '#E5E5E5',
        borderRadius: 18,
        paddingVertical: 10,
        paddingHorizontal: 16,
        marginBottom: 16,
        alignSelf: 'center',
        maxWidth: '90%',
    },
    noticeText: {
        color: '#1E2941',
        fontSize: 12,
        lineHeight: 18,
        textAlign: 'center',
    },

    // --- Message Bubbles ---
    systemMessagePill: {
        backgroundColor: '#E5E5E5',
        borderRadius: 20,
        paddingVertical: 8,
        paddingHorizontal: 10,
        marginBottom: 12,
        alignSelf: 'center', 
        width: '55%',
    },
    systemMessageText: {
        color: 'rgba(0, 0, 0, 0.60)',
        fontSize: 12,
        textAlign: 'center',
    },
    leftMessageWrapper: {
        marginBottom: 16,
        alignSelf: 'flex-start', // 왼쪽 정렬
        maxWidth: '75%',
    },
    senderId: {
        color: '#1E2941',
        fontSize: 12,
        marginBottom: 4,
        marginLeft: 4,
    },
    messageRow: {
        flexDirection: 'row',
        alignItems: 'flex-end', // 말풍선 밑바닥이랑 시간 정렬
    },
    leftBubble: {
        backgroundColor: '#F0F0F0', // 회색 말풍선
        borderRadius: 11,
        paddingVertical: 9,
        paddingHorizontal: 14,
        marginRight: 5
    },
    leftMessageText: { 
        fontSize: 14, 
        color: 'rgba(0,0,0,0.9)', 
        lineHeight: 20 
    },
    rightMessageWrapper: {
        marginBottom: 16,
        alignSelf: 'flex-end', // 오른쪽 정렬
        maxWidth: '75%',
        alignItems: 'flex-end',
    },
    senderIdRight: {
        color: '#1E2941',
        fontSize: 12,
        marginBottom: 4,
        marginRight: 4,
    },
    messageRowRight: {
        flexDirection: 'row',
        alignItems: 'flex-end',
    },
    rightBubble: {
        backgroundColor: '#FFF2CA',
        borderRadius: 11,
        paddingVertical: 9,
        paddingHorizontal: 14,
        marginLeft: 5,
        },
    messageText: {
        fontSize: 14,
        color: '#1E2941',
        lineHeight: 20,
    },
    rightMessageText: {
        color: 'rgba(0,0,0,0.9)',
        fontSize: 14,
        lineHeight: 20,
    },
    timeText: {
        color: '#828282',
        marginBottom: 0,
        fontSize: 12,
    },

    // --- Bottom Input Bar (채팅 입력창) ---
    inputWrapper: {
        backgroundColor: 'white',
        paddingHorizontal: 18,
        paddingTop: 10,
    },
    inputContainer: {
        height: 48,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#1E2941',
        borderRadius: 8,
        paddingHorizontal: 10,
        backgroundColor: 'white',
    },
    input: {
        flex: 1,
        color: '333',
        fontSize: 14,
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
    },

    cardIconBox: {
        marginRight: 8,
        justifyContent: 'center',
        height: '100%',
    },

    // Action Buttons (결제 확인, 입금 확인 등)
    actionButton: { width: '100%', height: 40, backgroundColor: '#2A3F96', borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
    actionButtonText: { color: 'white', fontSize: 14, fontWeight: '600' },
    disabledButton: { width: '100%', height: 40, backgroundColor: '#ccc', borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
    disabledButtonText: { color: '#666', fontSize: 14 },

    // --- Common Modal Styles (공통 모달 스타일) ---
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContainer: {
        width: 340,
        backgroundColor: 'white',
        borderRadius: 12,
        padding: 25,
        alignItems: 'center', // 이거 있으면 리스트가 가운데 정렬돼서 레이아웃 깨질 수 있음. 필요하면 개별 적용
        elevation: 5,
    },
    modalSubtitle: {
        fontSize: 14,
        color: 'rgba(0,0,0,0.7)',
        textAlign: 'center',
        marginBottom: 16,
        lineHeight: 21
    },
    modalTitle: { // 안내 팝업용
        fontSize: 18,
        fontWeight: '700',
        color: '#1E2941',
        marginBottom: 8,
        textAlign: 'center',
    },
    modalContent: {
        fontSize: 15,
        color: '#666',
        textAlign: 'center',
        marginBottom: 20,
    },
    modalContentText: {
        fontSize: 16,
        color: '#333',
        textAlign: 'center',
        marginBottom: 4,
    },
    confirmButton: {
        width: '100%',
        backgroundColor: '#2A3F96',
        borderRadius: 8,
        paddingVertical: 11,
        alignItems: 'center',
    },
    confirmButtonText: {
        color: 'white',
        fontSize: 14,
        fontWeight: '400',
    },

    // --- Modal Specifics (Inputs, Segments, CheckLists) ---
    section: { 
        width: '100%', 
        marginBottom: 16 
    },
    label: { 
        fontSize: 14, 
        fontWeight: '800', 
        color: '#0A0A0A', 
        marginBottom: 8 
    },
    segmentContainer: {
        flexDirection: 'row',
        width: '100%', 
        height: 40,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#CDCDCD',
        overflow: 'hidden',
        backgroundColor: 'white'
    },
    segmentButton: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        borderRightWidth: 1,
        borderColor: '#CDCDCD',
    },
    segmentButtonSelected: {
        backgroundColor: '#2A3F96',
    },
    segmentUnselected: { 
        backgroundColor: 'white' 
    },
    segmentText: {
        fontSize: 15,
        fontWeight: '500',
    },
    textInput: {
        fontSize: 16,
        color: '#717182',
        height: 36,
    },
    errorText: { 
        color: '#FF2121', 
        fontSize: 12, 
        marginTop: 4, 
        marginLeft: 4, 
        fontWeight: '500' 
    },
    inputBox: { 
        width: '100%', 
        backgroundColor: '#F3F3F5', 
        borderRadius: 8, 
        paddingHorizontal: 12, 
        paddingVertical: 4 
    },
    yellowBox: {
        width: '100%',
        backgroundColor: '#FFF2CA',
        borderRadius: 8,
        padding: 16,
        marginBottom: 20
    },
    yellowTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: 'rgba(0,0,0,0.6)',
        marginBottom: 4,
    },
    yellowText: {
        fontSize: 16,
        fontWeight: '400',
        color: '#1E2941',
        marginBottom: 2,
    },
    checkListItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#F3F3F5',
        borderRadius: 8,
        padding: 12,
        marginBottom: 10,
        width: '100%',
    },
    checkName: {
        fontSize: 14,
        fontWeight: '700',
        color: '#0A0A0A',
        marginRight: 6,
    },
    checkId: {
        fontSize: 14,
        fontWeight: '700',
        color: '#0A0A0A',
    },
    checkButton: {
        paddingVertical: 5,
        paddingHorizontal: 16,
        borderRadius: 8,
        borderWidth: 1,
    },
    checkBtnInactive: {
        borderColor: '#CDCDCD',
        backgroundColor: 'transparent',
    },
    checkBtnActive: {
        borderColor: '#2A3F96',
        backgroundColor: '#2A3F96',
    },
    checkBtnText: {
        fontSize: 12,
        fontWeight: '400',
    },

    // --- Chat 5 Styles (Upload & Status) ---
    uploadBox: {
        width: 290,
        height: 282,
        backgroundColor: '#F3F3F5',
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },

    // --- Side Menu (Drawer) ---
    backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1 },
    drawer: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '80%', backgroundColor: '#F5F6F8', zIndex: 2, paddingHorizontal: 17 },
    drawerHeader: { marginTop: 30, marginBottom: 15 },
    drawerTitle: { fontSize: 17, fontWeight: 'bold', color: '#1E2941', marginLeft: 8 },
    drawerSubtitle: { fontSize: 15, color: 'rgba(0,0,0,0.6)', marginTop: 4 },
    closeButton: { position: 'absolute', right: 0, top: 0 },
    
    // User Card inside Drawer
    userCard: { backgroundColor: 'white', borderRadius: 15, padding: 15, marginBottom: 10, 
        shadowColor: "#000", shadowOffset: {width:0, height:2}, 
        shadowOpacity: 0.08, shadowRadius: 4, elevation: 3, borderWidth:1, borderColor:'#f5f5f5' },
    userCardTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    userCardId: { fontSize: 16, fontWeight: '600', color: '#1E2941' },
    userCardName: { fontSize: 16, color: '#555', marginTop: 4 },
    statusBadge: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, justifyContent:'center', alignItems:'center' },
    statusText: { fontSize: 15, fontWeight: '600' },
    joinTime: { fontSize: 14, color: '#888', marginTop: 12, fontWeight: '400' },
    
    drawerFooter: { marginTop: 20, paddingTop: 20, borderTopWidth: 1, borderTopColor: '#ddd', marginBottom: 40 },
    footerTitle: { fontSize: 15, color: '#555', marginBottom: 8, fontWeight: '700' },
    footerText: { fontSize: 15, color: '#666', lineHeight: 22, marginBottom: 2 },

    // 3. Missing 'menuFooter'
    menuFooter: {
        marginTop: 20,
        paddingTop: 20,
        borderTopWidth: 1,
        borderTopColor: '#ddd',
        marginBottom: 40,
    },
});