import React, { useEffect, useRef, useState } from 'react';
import {
    Alert,
    Animated,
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
    View,
    ActivityIndicator,
    useWindowDimensions,
    Pressable,
    Dimensions,
} from 'react-native';

// 3rd Party & Icons
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Local Components
import CardIcon from '@/components/Credit_card';

import io from 'socket.io-client';
import Constants from 'expo-constants';
import axios from 'axios';

// ====================================================
// 0. 전역 설정 (Global Config)
// ====================================================
// 안드로이드에서 LayoutAnimation 활성화
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ★ 내 학번 상수 (나중에 로그인 정보에서 가져와야 함)
const MY_STUDENT_ID = "2024E7209";

// ====================================================
// 1. 타입 정의 (Types)
// ====================================================
interface User {
    id: number;             // ChatParticipant의 ID
    userId?: number;        // 실제 User 테이블의 ID (정산 확인 요청 때 필요)
    name: string;           // nickname
    studentId: string;      // 학번
    role: "OWNER" | "MEMBER";
    settlementStatus: string; // transfer_status (WAITING, CONFIRMED 등)
    isPaid: boolean;        // 프론트 UI용 (settlementStatus === 'CONFIRMED'일 때 true)
    time: string;           // 입장 시간 (HH:mm)
    status: '참여중' | '대기중'; 
    paydoneImage?: string | null;  // 이미지 URL
    isHost: boolean;        // role === 'OWNER'
    bank?: string;          // 백엔드에 요청 필요
    accountNumber?: string; // 백엔드에 요청 필요
}

interface Message {
    id: string;
    type: 'system_notice' | 'system_entry' | 'user_left' | 'user_right';
    content: string;
    senderName: string;     // 보낸 사람 이름
    userId: number | string;         // 프론트 로직 호환용
    time: string;           // HH:mm
}


// ====================================================
// 2. Helper Component (애니메이션 모달)
// ====================================================
const AnimatedModal = ({
    visible, 
    onClose, 
    children, 
    closeOnBackdrop = true 
}: { 
    visible: boolean; 
    onClose: () => void; 
    children: React.ReactNode;
    closeOnBackdrop?: boolean; //선택적 drop
}) => {
    const { width, height } = useWindowDimensions();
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
            <Pressable 
                style={[styles.modalOverlay, { width, height }]} // 실시간 크기 주입
                onPress={closeOnBackdrop ? onClose : undefined} 
            >
                {/* 내용 클릭 시 닫기 방지용 Pressable */}
                <Pressable onPress={(e) => e.stopPropagation()} style={{ width: '100%', alignItems: 'center' }}>
                    <Animated.View
                        style={[{
                            alignItems: 'center', justifyContent: 'center', opacity: fadeAnim,
                            width: '100%',
                            transform: [{ scale: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) }],
                        }]}
                    >
                        {children}
                    </Animated.View>
                </Pressable>
            </Pressable>
        </Modal>
    );
};

const calculateTimeDiff = (targetTime: string, now: Date) => {
    if (!targetTime) return "00:00";
    const [targetHour, targetMinute] = targetTime.split(':').map(Number);
    const targetDate = new Date();
    targetDate.setHours(targetHour, targetMinute, 0, 0);
    let diffMs = targetDate.getTime() - now.getTime();
    if (diffMs < 0) return "00:00"; 
    const diffMin = Math.floor((diffMs / 1000 / 60) % 60);
    const diffSec = Math.floor((diffMs / 1000) % 60);
    const diffHour = Math.floor(diffMs / 1000 / 60 / 60);
    if (diffHour > 0) {return `${String(diffHour).padStart(2, '0')}:${String(diffMin).padStart(2, '0')}:${String(diffSec).padStart(2, '0')}`;}
    return `${String(diffMin).padStart(2, '0')}:${String(diffSec).padStart(2, '0')}`;
};


// ====================================================
// 3. Main Component (ChatScreen)
// ====================================================
export default function ChatScreen() {
    const insets = useSafeAreaInsets();
    const router = useRouter();    
    const params = useLocalSearchParams(); // 홈 화면에서 넘겨준 데이터 받기
    const { width, height } = useWindowDimensions();
    
    // API & Socket 설정
    const API_URL = Constants.expoConfig?.extra?.apiBaseUrl || ""; 
    const SOCKET_URL = API_URL.replace('/api', '');
    const roomId = params.id;

    

    const incomingTime = (params.time || params.departure_time || "12:00") as string;
    const incomingIsMyPost = String(params.isMyPost) === 'true';

    // --- State 관리 ---
    const [isLoading, setIsLoading] = useState(true);
    const [socket, setSocket] = useState<any>(null); // 소켓 객체 저장

    // 데이터 관련
    const [users, setUsers] = useState<User[]>([]);
    const [messages, setMessages] = useState<Message[]>([]);
    const [departureTime, setDepartureTime] = useState((params.time || "12:00") as string);
    const [remainingTime, setRemainingTime] = useState("");
    const [amIPayer, setAmIPayer] = useState(incomingIsMyPost); // 나중에 데이터 로딩 후 확정

    // 유저 편의 변수
    const myUser = users.find(u => u.studentId === MY_STUDENT_ID);
    const hostUser = users.find(u => u.isHost);

    // 상태 플래그
    const [isArrivalConfirmed, setIsArrivalConfirmed] = useState(false);
    const [isPriceSet, setIsPriceSet] = useState(false);
    const [isDepositRequestReceived, setIsDepositRequestReceived] = useState(false);

    // 모달 가시성
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isPaymentInputVisible, setPaymentInputVisible] = useState(false);
    const [isCheckListVisible, setCheckListVisible] = useState(false);
    const [isUploadModalVisible, setUploadModalVisible] = useState(false);
    const [isWaitingConfirmModalVisible, setWaitingConfirmModalVisible] = useState(false);
    const [isCompleteModalVisible, setCompleteModalVisible] = useState(false);
    const [isForceExitVisible, setForceExitVisible] = useState(false);
    const [unpaidUsers, setUnpaidUsers] = useState<User[]>([]);

    // 입력 값
    const [peopleCount, setPeopleCount] = useState<number | null>(null);
    const [price, setPrice] = useState("");
    const [inputText, setInputText] = useState("");
    const [uploadedImage, setUploadedImage] = useState<string | null>(null);
    const [selectedImage, setSelectedImage] = useState<any>(null);

    // 에러 메시지
    const [peopleError, setPeopleError] = useState("");
    const [priceError, setPriceError] = useState("");
    const [uploadError, setUploadError] = useState("");
    const [checklistError, setChecklistError] = useState("");

    // UI 애니메이션 Refs
    const flatListRef = useRef<FlatList>(null);
    const slideAnim = useRef(new Animated.Value(width)).current;
    const rippleScale = useRef(new Animated.Value(1)).current;
    const rippleOpacity = useRef(new Animated.Value(0.8)).current;
    const [keyboardHeight, setKeyboardHeight] = useState(0);

    // 커스텀 Alert
    const [alertConfig, setAlertConfig] = useState({
        visible: false, title: "", content: "", confirmText: "확인", showCancel: false,
        onConfirm: () => {}, onCancel: () => {},
    });

    const closeAlert = () => setAlertConfig(prev => ({ ...prev, visible: false }));

    const showCustomAlert = (title: string, content: string, onConfirm?: () => void, showCancel = false, onCancel?: () => void) => {
        setAlertConfig({
            visible: true, title, content, confirmText: "확인", showCancel,
            onConfirm: () => { if (onConfirm) onConfirm(); setAlertConfig(p => ({ ...p, visible: false })); },
            onCancel: () => { if (onCancel) onCancel(); setAlertConfig(p => ({ ...p, visible: false })); }
        });
    };

    // ------------------------------------------------
    // [Effects]
    // ------------------------------------------------
    // [Effects] 데이터 로딩 (테스트용 Mock 모드)
    useEffect(() => {
        // if (!roomId) return; // 테스트할 땐 이것도 잠시 꺼둬도 됨

        const fetchDataAndConnect = async () => {
            setIsLoading(true);
            try {
                // ---------------------------------------------------------
                // [테스트용] 서버 없이 가짜 데이터 강제 주입
                // ---------------------------------------------------------
                
                // 1. 가짜 유저 데이터 (내 학번이랑 똑같이 맞춰야 방장/멤버 테스트 가능)
                const mockUsers: User[] = [
                    {
                        id: 1,
                        userId: 101,
                        name: "김민서(나)",
                        studentId: MY_STUDENT_ID,
                        role: "OWNER", // 방장 테스트할 땐 OWNER, 멤버일 땐 MEMBER로 바꾸기
                        settlementStatus: "WAITING",
                        isPaid: true, // 방장은 기본적으로 입금 완료 상태로 시작
                        status: '참여중',
                        time: "12:30",
                        isHost: true, // role이랑 맞춰야 함
                        bank: "카카오뱅크",
                        accountNumber: "3333-01-2345678",
                        paydoneImage: null
                    },
                    {
                        id: 2,
                        userId: 102,
                        name: "이민서",
                        studentId: "2020E1234",
                        role: "MEMBER",
                        settlementStatus: "WAITING",
                        isPaid: false,
                        status: '참여중',
                        time: "12:35",
                        isHost: false,
                        bank: "국민은행",
                        accountNumber: "123-456-789",
                        paydoneImage: "https://images.unsplash.com/photo-1554080353-a576cf803bda?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80"
                    }
                ];
                setUsers(mockUsers);

                // 2. 가짜 메시지 데이터
                const mockMessages: Message[] = [
                    { id: '1', type: 'system_entry', content: '김민서', senderName: 'SYSTEM', userId: 'SYSTEM', time: '12:30' },
                    { id: '2', type: 'user_right', content: '안녕하세요! 방장입니다.', senderName: '김민서', userId: '김민서', time: '12:31' },
                    { id: '3', type: 'user_left', content: '넵 안녕하세요~ 입금 대기중입니다.', senderName: '이민서', userId: '이민서', time: '12:32' },
                ];
                setMessages(mockMessages);

                // 3. 내 권한 설정 (목 데이터 기반)
                const me = mockUsers.find(u => u.studentId === MY_STUDENT_ID);
                setAmIPayer(me?.isHost || false);

                // ---------------------------------------------------------
                // [API 호출]
                /*
                const roomRes = await axios.get(...);
                const msgRes = await axios.get(...);
                // ... (매핑 로직) ...
                socket = io(...);
                */
                // ---------------------------------------------------------

                // 정산 요청을 이미 받은 상태로 강제 설정
                setIsDepositRequestReceived(true);

            } catch (error) {
                console.error("에러:", error);
            } finally {
                // 로딩을 껴야 화면이 보임
                setIsLoading(false);
            }
        };

        fetchDataAndConnect();

        // 소켓 해제도 잠시 주석
        // return () => { if (newSocket) newSocket.disconnect(); };
    }, [roomId]);
    /*useEffect(() => {
        if (!roomId) return;

        let socket: any = null;

        const fetchDataAndConnect = async () => {
            setIsLoading(true);
            try {
                // 1. 방 정보 및 참여자 목록 가져오기
                const roomRes = await axios.get(`${API_URL}/chat/rooms/${roomId}/`);
                const roomData = roomRes.data;

                // 2. 과거 메시지 내역 가져오기
                const msgRes = await axios.get(`${API_URL}/chat/rooms/${roomId}/messages/`);
                const msgData = msgRes.data.results || msgRes.data;

                // 3. 백엔드 데이터를 프론트 User 형식으로 변환 (매핑)
                const mappedUsers: User[] = roomData.participants.map((p: any) => ({
                    id: p.id,       // 참여자 ID
                    userId: p.user, // 유저 고유 ID (정산 확인용)
                    name: p.nickname,
                    studentId: p.user_student_id || "학번미상", // ★ 백엔드 필드명 확인 필요
                    role: p.role,
                    settlementStatus: p.settlement_status,
                    // 백엔드 상태가 '확인됨'이면 isPaid를 true로
                    isPaid: p.settlement_status === "CONFIRMED" || p.settlement_status === "CONFIRMED_BY_PAYER",
                    isHost: p.role === "OWNER",
                    status: p.left_at ? '대기중' : '참여중',
                    time: p.joined_at ? p.joined_at.substring(11, 16) : "00:00",
                    // ★ 백엔드에 요청 필요 (없으면 기본값)
                    bank: p.bank_name || "은행정보없음", 
                    accountNumber: p.account_number || "계좌정보없음",
                    // 이미지가 있다면 full URL로 변환 필요할 수 있음
                    paydoneImage: p.transfer_proof_image || null 
                }));
                setUsers(mappedUsers);

                // 4. 내 역할(방장 여부) 설정
                const me = mappedUsers.find(u => u.studentId === MY_STUDENT_ID);
                setAmIPayer(me?.isHost || false);

                // 5. 채팅방 상태 동기화 (이미 정산 중이면 UI 반영)
                if (roomData.room_status === "SETTLEMENT_IN_PROGRESS" || roomData.room_status === "SETTLED") {
                    setIsArrivalConfirmed(true);
                    setIsPriceSet(true); // 이미 금액 입력된 상태로 간주
                    // 금액 정보가 API에 있다면 setPrice(roomData.settlement.total_amount) 등 추가 필요
                }

                // 6. 메시지 변환
                const mappedMessages: Message[] = msgData.map((m: any) => ({
                    id: m.id.toString(),
                    type: m.is_system_message ? 'system_notice' : 
                          (m.sender_name === me?.name ? 'user_right' : 'user_left'),
                    content: m.content,
                    senderName: m.sender_name,
                    userId: m.sender_name, // ID 대용
                    time: m.sent_at ? m.sent_at.substring(11, 16) : "방금"
                }));
                setMessages(mappedMessages);

                // 7. 소켓 연결
                socket = io(SOCKET_URL, { transports: ['websocket'], path: '/socket.io' });

                setSocket(socket);

                socket.on('connect', () => {
                    console.log('소켓 연결 성공');
                    socket.emit('join', { room_id: roomId });
                });

                // 실시간 메시지 수신
                socket.on('message', (newMsg: any) => {
                    const formattedMsg: Message = {
                        id: newMsg.id?.toString() || Date.now().toString(),
                        type: newMsg.is_system_message ? 'system_notice' : 'user_left',
                        content: newMsg.content,
                        senderName: newMsg.sender_name,
                        userId: newMsg.sender_name,
                        time: newMsg.sent_at ? newMsg.sent_at.substring(11, 16) : "방금"
                    };
                    setMessages(prev => [...prev, formattedMsg]);
                });

                // 정산 상태 변경 알림 (백엔드가 이 이벤트를 쏴준다면)
                socket.on('settlement_update', (data: any) => {
                    // 여기서 setUsers를 통해 isPaid 상태 등을 갱신하면 베스트
                    // fetchDataAndConnect(); // 혹은 데이터를 다시 불러오기
                });

            } catch (error) {
                console.error("데이터 로딩 실패:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchDataAndConnect();

        return () => { if (socket) socket.disconnect(); };
    }, [roomId]); */

    // 초기 안내 팝업
    useEffect(() => {
        const timer = setTimeout(() => {
            showCustomAlert("채팅방 이용 안내", `출발시간이 지난 이후로는 결제 확인까지 \n채팅방에서 퇴장하실 수 없습니다.\n출발시간까지 도착하지 못하실 경우,\n미리 말씀하시고 채팅방에서 퇴장해주세요.`);
        }, 300);
        return () => clearTimeout(timer);
    }, []);


    // 화면 진입 시 초기 안내 팝업 자동 호출
    useEffect(() => {
        const timer = setTimeout(() => {
            showCustomAlert(
                "채팅방 이용 안내",
                `출발시간이 지난 이후로는 결제 확인까지\n채팅방에서 퇴장하실 수 없습니다.\n출발시간까지 도착하지 못하실 경우,\n미리 말씀하시고 채팅방에서 퇴장해주세요.`
            );
        }, 300);
        return () => clearTimeout(timer);
    }, []);

    // 1. 사이드 메뉴 애니메이션
    useEffect(() => {
        Animated.timing(slideAnim, {
            toValue: isMenuOpen ? 0 : width,
            duration: 300, 
            useNativeDriver: true,
        }).start();
    }, [isMenuOpen, width]);

    // 2. 카드 아이콘 파동 애니메이션 (무한 루프)
    useEffect(() => {
        const ripple = Animated.parallel([
            Animated.timing(rippleScale, { toValue: 2.0, duration: 1500, useNativeDriver: true }),
            Animated.timing(rippleOpacity, { toValue: 0, duration: 1500, useNativeDriver: true })
        ]);
        Animated.loop(ripple).start();
    }, []);

    // 3. 키보드 애니메이션 (LayoutAnimation - 완전 동기화)
    useEffect(() => {
        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

        const onShow = Keyboard.addListener(showEvent, (e) => {
            LayoutAnimation.configureNext({
                duration: e.duration || 250,
                update: {
                    duration: e.duration || 250,
                    type: LayoutAnimation.Types.keyboard || LayoutAnimation.Types.easeInEaseOut, 
                }
            });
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
            onShow.remove(); // Listener 제거
            onHide.remove(); // Listener 제거
        };
    }, [insets.bottom]);

    // 4. 남은 시간 실시간 계산 및 2시간 경과 체크
    useEffect(() => {
        const timer = setInterval(() => {
            const now = new Date();
            const diff = calculateTimeDiff(departureTime, now); 
            setRemainingTime(diff);

            // 출발 시간이 되면 알림 띄우기
            if (diff === "00:00" && !isArrivalConfirmed) {
                showCustomAlert(
                    "출발시간 도착",
                    "택시 탑승이 시작되었습니다.\n목적지에 도착하여 결제가 완료되면,\n방장님은 하단의 카드 버튼을 눌러\n최종 결제 금액을 입력해주세요!",
                    () => setIsArrivalConfirmed(true) 
                );
            }

            // 2시간 경과 시 강제 종료
            if (departureTime) {
                const [h, m] = departureTime.split(':').map(Number);
                const depDate = new Date();
                depDate.setHours(h, m, 0, 0);
                
                // 현재 시간이 출발 시간보다 2시간(ms 단위) 이상 지났다면
                if (now.getTime() - depDate.getTime() > 2 * 60 * 60 * 1000) {
                    clearInterval(timer); // 타이머 멈춤
                    
                    // 미입금자 색출 로직
                    const badUsers = users.filter(u => !u.isPaid && !u.isHost);
                    setUnpaidUsers(badUsers);
                    setForceExitVisible(true);
                }
            }

        }, 1000); // 1초마다 갱신

        return () => clearInterval(timer); // 화면 나가면 타이머 종료
    }, [departureTime, isArrivalConfirmed, users]); 

    // 파라미터가 늦게 도착해도 시간을 강제로 업데이트
    useEffect(() => {
        if (incomingTime && incomingTime !== "12:00") {
            setDepartureTime(incomingTime);
        }
    }, [incomingTime]);

    {/*// 데이터 Fetch 및 소켓 연결(로딩중 일단 없앰)
    useEffect(() => {
        if (!roomId) return;

        const initChatRoom = async () => {
            setIsLoading(true);
            try {
                // TODO
                // 1. [API] 방 정보(참여자 목록 users, 기존 대화 messages) 가져오기
                // GET /api/room/{roomId}
                // const res = await axios.get(`/rooms/${roomId}`);

                // 2. 상태 업데이트
                // setUsers(res.data.users); 
                // setMessages(res.data.messages); 

                // 3. (Mock 데이터 삭제됨) - 빈 배열 상태 유지중이므로 로딩 후 화면 확인을 위해 임시로 setIsLoading(false)만 수행
                // 주의: res.data.users에는 방장의 계좌정보(bank, accountNumber)가 포함되어 있어야 함\

            } catch (error) {
                console.error("데이터 로딩 실패", error);
                Alert.alert("오류", "채팅방 정보를 불러오는데 실패했습니다.");
            } finally {
                // [추가] 데이터 로딩이 끝났음을 표시 (성공/실패 상관없이)
                setIsLoading(false);
            }
        };

        initChatRoom();

        // TODO: [Socket] 소켓 연결
        // const socket = io(SERVER_URL);
        // socket.emit('join_room', roomId);
        // socket.on('receive_message', (msg) => setMessages(prev => [...prev, msg]));
        // return () => socket.disconnect();
    }, [roomId]);*/}

    // ------------------------------------------------
    // [Handlers] 이벤트 핸들러
    // ------------------------------------------------

   // 1. 메시지 전송
    const handleSendMessage = async () => {
        if (!inputText.trim()) return;
        try {
            // ============================================================
            // [테스트용] 서버 전송 부분 주석 처리 (서버 없어도 메시지 추가되게)
            // ============================================================
            // API 호출
            /*const res = await axios.post(`${API_URL}/chat/rooms/${roomId}/messages/`, {
                content: inputText
            });
            */
            // ============================================================

            console.log("(가짜) 메시지 전송 성공:", inputText);
            
            // 성공 시 UI 즉시 업데이트
            const departureTime = new Date(); 
            departureTime.setHours(departureTime.getHours() - 3);
            //const now = new Date();
            const timeNow = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
            const newMsg: Message = {
                //id: res.data.id?.toString() || Date.now().toString(),
                id: Date.now().toString(),
                type: 'user_right',
                content: inputText,
                senderName: myUser?.name || "나",
                userId: myUser?.id || 0, // myUser가 있으면 그 사람의 id(숫자)를 넣고, 없으면 0(임시 숫자)을 넣음
                time: timeNow
            };
            setMessages(prev => [...prev, newMsg]);
            setInputText("");
        } catch (error) {
            console.error(error);
            Alert.alert("전송 실패", "메시지를 보내지 못했습니다.");
        }
    };

    // 2. [참여자] 입금 인증샷 업로드 버튼 클릭
    const handleParticipantButton = () => {
        if(!amIPayer && !isDepositRequestReceived) setIsDepositRequestReceived(true);
        setUploadedImage(null);
        setUploadModalVisible(true);
    };
    
    // 3. [방장] 금액 입력 완료 (정산 시작)
    const handlePaymentSubmit = async () => {
        if (!peopleCount || peopleCount !== users.length) {
            setPeopleError(`현재 인원(${users.length}명)과 동일하게 설정해주세요`);
            return;
        }
        if (!price || isNaN(Number(price))) {
            setPriceError("올바른 금액을 입력해주세요");
            return;
        }

        const currentHost = users.find(u => u.isHost) || myUser; // 방장 정보 찾기
        const hostName = currentHost?.name || "방장";
        const hostBank = currentHost?.bank || "은행정보없음";
        const hostAccount = currentHost?.accountNumber || "계좌정보없음";

        try {
            // ============================================================
            // [테스트용] 서버 통신 부분 주석 처리 (서버 없어도 넘어가게)
            // ★ 백엔드 [정산 시작] API 호출
            // ============================================================
            /* await axios.post(`${API_URL}/chat/rooms/${roomId}/settlement/start/`, {
                total_amount: Number(price),
            });
            */
            // ============================================================

            console.log(" (가짜) 정산 시작 API 호출 성공. 금액:", price);

            setPaymentInputVisible(false);
            setIsPriceSet(true); // UI 변경
            
            // 시스템 메시지 추가 (프론트에서 선반영)
            const pricePerPerson = Math.floor(Number(price) / (peopleCount || 1));
            const sysMsg: Message = {
                id: `sys_pay_${Date.now()}`,
                type: 'system_notice',
                content: `${hostName}님에게 ${pricePerPerson}원을 입금해 주세요!\n계좌번호: ${hostAccount}, ${hostBank}, 예금주 ${hostName}`,
                senderName: "SYSTEM",
                userId: -1,
                time: "방금"
            };
            setMessages(prev => [...prev, sysMsg]);
            if (!amIPayer) setIsDepositRequestReceived(true);

        } catch (error) {
            console.error(error);
            Alert.alert("오류", "정산을 시작하지 못했습니다.");
        }
    };
    

    // 4. [참여자] 입금 인증샷 전송
    const handleUploadSubmit = async () => {
        if (!uploadedImage) {
            setUploadError("사진을 선택해주세요");
            return;
        }

        try {
            // ============================================================
            // [테스트용] 서버 통신 부분 주석 처리 (서버 없어도 넘어가게)
            // ============================================================
            /* const formData = new FormData();
            const fileData = {
                uri: uploadedImage,
                type: 'image/jpeg',
                name: 'payment_proof.jpg',
            } as any; 
            
            formData.append('image', fileData);

            await axios.post(`${API_URL}/chat/rooms/${roomId}/settlement/upload-proof/`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            */
            // ============================================================

            // 성공했다고 가정하고 로컬 화면 업데이트
            console.log("(가짜) 업로드 성공:", uploadedImage);

            // 성공 시 처리
            if (myUser) {
                setUsers(prev => prev.map(u => u.studentId === MY_STUDENT_ID ? { 
                    ...u, 
                    paydoneImage: uploadedImage // 로컬 미리보기용
                } : u));
            }
            setUploadModalVisible(false);
            setWaitingConfirmModalVisible(true);

            // ★ [추가] 3초 뒤에 방장이 확인해준 척하기
            setTimeout(() => {
                setWaitingConfirmModalVisible(false); // 대기 팝업 닫고
                setCompleteModalVisible(true);        // "입금 확인 완료" 팝업 띄우기
                
                // 내 상태도 '입금 완료'로 업데이트
                setUsers(prev => prev.map(u => u.studentId === MY_STUDENT_ID ? { ...u, isPaid: true } : u));
            }, 3000);

        } catch (error) {
            console.error(error);
            Alert.alert("실패", "사진 업로드에 실패했습니다.");
        }
    };

    // 5. [방장] 입금 확인 처리
    const togglePaymentConfirm = async (targetUserId: number) => {
        // targetId는 ChatParticipant의 ID
        // 백엔드가 target_user_id(User테이블 ID)를 요구하는지, participant_id를 요구하는지 확인 필요
        // 여기선 participant_id를 보낸다고 가정 (또는 users에서 찾아서 user_id를 보냄)
        
        const targetUser = users.find(u => u.id === targetUserId);
        if (!targetUser) return;

        console.log(`(가짜) 유저 ${targetUserId}번 입금 확인 처리됨`);

        // 서버 응답 없이 내 화면에서만 강제로 '입금 완료(파란색)'로 변경
        setUsers(prev => prev.map(u => u.id === targetUserId ? { ...u, isPaid: true } : u));
        
        // 체크리스트 에러 메시지 초기화
        setChecklistError("");

        /*
        try {
            // ★ [입금 확인] API 호출
            // SettlementShare의 상태를 CONFIRMED로 변경
            await axios.post(`${API_URL}/chat/rooms/${roomId}/settlement/confirm/`, {
                share_id: targetUserId // 혹은 targetUser.userId (백엔드 스펙에 맞춤)
            });

            // UI 업데이트 (API 성공 시)
            setUsers(prev => prev.map(u => u.id === targetUserId ? { ...u, isPaid: true } : u));
            setChecklistError("");
        } catch (error) {
            console.error(error);
            Alert.alert("오류", "입금 확인 처리에 실패했습니다.");
        }
        */
    };

    // 6. [방장] 최종 정산 완료
    const handleCheckListSubmit = () => {
        const others = users.filter(u => !u.isHost);
        const allPaid = others.every(u => u.isPaid);
        // 방장(자신)을 제외한 인원 필터링 로직 (실제 데이터에 맞게 조정 필요)
        //const targetUsers = users.filter(u => u.studentId !== MY_STUDENT_ID);
        //const allPaid = targetUsers.every(u => u.isPaid);

        if (!allPaid) {
            setChecklistError("모든 인원의 입금을 확인해주세요");
            return;
        }

        // 필요하다면 정산 완료 API 호출 추가
        // await axios.post(...)
        
        // 정산 완료 처리 후 홈으로
        setCheckListVisible(false);
        showCustomAlert("정산 완료", "정산이 완료되어 채팅방이 종료됩니다.", () => router.replace("/"));
    };

    // 갤러리 열기 핸들러
    const pickImage = async () => {
        // 1. 갤러리 권한 요청 및 열기
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images, // 이미지만 (동영상 X)
            allowsEditing: true, // 편집(크롭) 허용 여부
            aspect: [4, 3],      // 비율
            quality: 1,          // 화질 (0~1)
        });

        // 2. 선택을 취소하지 않았다면 -> 상태에 저장
        if (!result.canceled) {
            setUploadedImage(result.assets[0].uri);
            setUploadError(""); // 에러 메시지 초기화
        }
    };

    // ------------------------------------------------
    // [Renderers] 서브 컴포넌트 렌더링
    // ------------------------------------------------

    // [수정] 로딩 중이어도 UI 틀은 보여주되, 인디케이터만 띄우기 위해 return 위치 조정 가능
    // 현재는 전체 로딩 스크린 유지
    if (isLoading) {
        return (
            <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color="#2A3F96" />
                <Text style={{ marginTop: 10, color: '#888' }}>데이터 불러오는 중...</Text>
            </View>
        );
    }
    
    // 채팅 메시지 아이템 렌더링 (FlatList용)
    const renderMessageItem = ({ item, index }: { item: Message, index: number }) => {
        const msg = item;
        const prevMsg = messages?.[index - 1]; // 이전 메시지
        const nextMsg = messages?.[index + 1]; // 다음 메시지

        // =================================================================
        // [로직 1] 다음 메시지와 비교 -> (마진 결정) & (시간 표시 여부 결정)
        // =================================================================
        // 조건: 다음 메시지가 존재하고 + 사람도 같고 + 시간(분)도 같으면 "이어지는 메시지"로 간주
        const isNextSameUser = nextMsg && nextMsg.userId === msg.userId && nextMsg.type === msg.type;
        const isNextSameTime = nextMsg && nextMsg.time === msg.time;
        const isContinued = isNextSameUser && isNextSameTime;

        // 이어지면 간격 4 (좁게), 안 이어지면(마지막이면) 간격 16 (넓게)
        const marginBottom = isContinued ? 5 : 10; 
        
        // 이어지면 시간 숨김, 안 이어지면(마지막이면) 시간 표시
        const showTime = !isContinued; 

        // =================================================================
        // [로직 2] 이전 메시지와 비교 -> (학번 프로필 표시 여부 결정 - 상대방만)
        // =================================================================
        // 조건: 이전 메시지와 사람도 같고 시간도 같으면 -> "그룹의 중간" -> 프로필 숨김
        const isPrevSameUser = prevMsg && prevMsg.userId === msg.userId && prevMsg.type === msg.type;
        const isPrevSameTime = prevMsg && prevMsg.time === msg.time;
        const showProfile = !(isPrevSameUser && isPrevSameTime);

        // 1. 안내 문구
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
                        <Text style={{fontWeight: '600', color: '#1E2941'}}>{msg.content}</Text>
                         님이 입장했습니다
                    </Text>
                </View>
            );
        }
        // 3. 상대방 말풍선
        if (msg.type === 'user_left') {
            return (
                <View style={[styles.leftMessageWrapper, { marginBottom: marginBottom }]}>

                    {showProfile && <Text style={styles.senderId}>{msg.userId}</Text>}

                    <View style={styles.messageRow}>
                        <View style={styles.leftBubble}>
                            <Text style={styles.messageText}>{msg.content}</Text>
                        </View>
                        {/* 그룹의 끝일 때만 시간 표시 */}
                        {showTime && <Text style={styles.timeText}>{msg.time}</Text>}
                    </View>
                </View>
            );
        }
        // 4. 내 말풍선
        if (msg.type === 'user_right') {
            return (
                <View style={[styles.rightMessageWrapper, { marginBottom: marginBottom }]}>

                    {/* 내 학번은 무조건 숨김 */}

                    <View style={styles.messageRowRight}>
                        {/* 그룹의 끝일 때만 시간 표시 (내 말풍선은 시간이 왼쪽에 뜸) */}
                        {showTime && <Text style={styles.timeText}>{msg.time}</Text>}

                        <View style={styles.rightBubble}>
                            <Text style={styles.messageText}>{msg.content}</Text>
                        </View>
                    </View>
                </View>
            );
        }
        return null;
    };


    // ====================================================
    // 5. Return JSX (UI Structure)
    // ====================================================
    // JSX 리턴 직전에 로딩 화면 처리
    if (isLoading) {
        return (
            <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color="#2A3F96" />
                <Text style={{ marginTop: 10, color: '#888' }}>채팅방 정보를 불러오는 중...</Text>
            </View>
        );
    }

    // [반응형 스타일 계산]
    const commonHorizontalPadding = width * 0.04; // 숫자가 커질수록 안쪽으로 모임
    const inputHeight = Math.max(48, height * 0.055);


    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />
            
            {/* --- Header --- */}
            <View style={[
                styles.header, 
                { 
                    paddingTop: insets.top > 0 ? insets.top : 20,
                    paddingHorizontal: commonHorizontalPadding
                }
            ]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.iconButton}>
                    <Ionicons name="arrow-back" size={24} color="white" />
                </TouchableOpacity>

                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={styles.headerTitle}>
                        출발시간 [{departureTime}] | 남은시간 [{remainingTime}]
                    </Text>
                </View>

                <TouchableOpacity 
                    style={styles.iconButton}
                    onPress={() => { Keyboard.dismiss(); setIsMenuOpen(true); }}
                >
                    <Ionicons name="menu" size={24} color="white" />
                </TouchableOpacity>
            </View>

            {/* --- Body (Chat List) --- */}
            <FlatList
                ref={flatListRef}
                data={messages}
                renderItem={renderMessageItem}
                keyExtractor={item => item.id}
                style={[styles.chatContainer, { flex: 1 }]}
                contentContainerStyle={{ paddingTop: 16, paddingBottom: 0, paddingHorizontal: commonHorizontalPadding }}
                onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
                onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
            />

            {/* --- Footer (Input) --- */}
            <View style={{ backgroundColor: 'white', paddingBottom: keyboardHeight + (insets.bottom || 20) }}>
                <View style={[styles.inputWrapper, { paddingBottom: 0 }]}>

                    {/* 도착 후 상황별 액션 버튼 */}
                    {isArrivalConfirmed && amIPayer && ( isPriceSet) && (
                        <View style={{marginBottom: 10}}>
                            <TouchableOpacity style={styles.actionButton} onPress={() => setCheckListVisible(true)}>
                                <Text style={styles.actionButtonText}>결제 확인 (체크리스트)</Text>
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* 입력창 & 카드 아이콘 */}
                    <View style={[styles.inputContainer, { height: inputHeight }]}>
                        <TouchableOpacity
                            style={styles.cardIconBox}
                            onPress={() => {
                                if (amIPayer) {
                                    if (isPriceSet) setCheckListVisible(true);
                                    else setPaymentInputVisible(true);
                                } else {
                                    if (isDepositRequestReceived) setUploadModalVisible(true);
                                    else showCustomAlert("알림", "방장이 결제 금액을 입력 중입니다.\n잠시만 기다려주세요.");
                                }
                            }}
                        >
                            {/* 방장용 알림 (파동 효과) */}
                            {(amIPayer && isArrivalConfirmed && !isPriceSet) && (
                                <Animated.View
                                    style={{
                                        position: 'absolute', width: 36, height: 36, borderRadius: 18,
                                        backgroundColor: 'transparent', borderWidth: 3, borderColor: '#2A3F96',
                                        zIndex: -1, marginLeft: -6,
                                        transform: [{ scale: rippleScale }], opacity: rippleOpacity,
                                    }}
                                />
                            )}
                            {/* 참여자용 알림: 정산 요청 받음 + 아직 사진을 안 올렸을 때만 깜빡임 */}
                            {(!amIPayer && isDepositRequestReceived) && (!users.find(u => u.id === 2)?.paydoneImage) && (
                                <Animated.View
                                    style={{
                                        position: 'absolute', width: 36, height: 36, borderRadius: 18,
                                        backgroundColor: 'transparent', borderWidth: 3, borderColor: '#2A3F96',
                                        zIndex: -1, marginLeft: -6,
                                        transform: [{ scale: rippleScale }], opacity: rippleOpacity,
                                    }}
                                />
                            )}
                            <CardIcon size={24} color="#1E2941" />
                        </TouchableOpacity>

                        <TextInput
                            style={styles.input}
                            placeholder="메시지 입력"
                            placeholderTextColor="#828282"
                            value={inputText}
                            onChangeText={setInputText}
                        />
                        <TouchableOpacity onPress={handleSendMessage}>
                             <Ionicons name="arrow-forward" size={24} color="#1E2941" />
                        </TouchableOpacity>
                    </View>
                </View>
            </View>

            {/* --- Drawers & Modals --- */}
            
            {/* 사이드 메뉴 */}
            {isMenuOpen && (
                <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setIsMenuOpen(false)} />
            )}

            {/* 오른쪽에서 스르륵 나오는 서랍(Drawer) */}
            <Animated.View style={[styles.drawer, { transform: [{ translateX: slideAnim }], paddingTop: insets.top + 10 }]}>
                {/* 1. 메뉴 헤더 */}
                <View style={styles.drawerHeader}>
                    <TouchableOpacity style={styles.closeButton} onPress={() => setIsMenuOpen(false)}>
                        <Ionicons name="close" size={24} color="#0A0A0A" />
                    </TouchableOpacity>

                    <View style={{flexDirection:'row', alignItems:'center', justifyContent: 'space-between', marginTop: 10}}>
                        <View style={{flexDirection:'row', alignItems:'center'}}>
                            <Image 
                                source={require('../assets/images/chatuser_icon.png')} 
                                style={{width: 20, height: 20, marginRight: 5}}
                                resizeMode='contain'
                            />
                            <Text style={styles.drawerTitle}>채팅방 참여자</Text>
                        </View>

                        {/* 나가기 버튼 활성화 */}
                        {( 
                            !isArrivalConfirmed ||          // 출발 전이거나
                            (myUser?.isPaid && !amIPayer)   // 입금 확인을 받은 멤버거나
                        ) && (
                            <TouchableOpacity 
                                style={styles.headerLeaveButton}
                                onPress={() => {
                                    showCustomAlert(
                                        "나가기", 
                                        "채팅방을 나가시겠습니까?", 
                                        () => router.back(), // 확인(나가기) 눌렀을 때
                                        true
                                    );  
                                }}
                            >
                                <Text style={styles.headerLeaveText}>채팅방 나가기</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                    <Text style={styles.drawerSubtitle}>현재 {users.length}명이 참여 중입니다</Text>
                </View>

                {/* 2. 참여자 리스트 */}
                <View style={{flex:1, paddingHorizontal: 1, marginTop: 8}}>
                    {users.
                    // 방장(isHost=true)을 맨 위로 올리는 정렬 (옵션)
                    // .sort((a, b) => (a.isHost === b.isHost ? 0 : a.isHost ? -1 : 1))
                    map((u, index) => (
                        <View key={u.id} style={styles.userCard}>
                            <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start'}}>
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
                                <View style={[styles.statusBadge, u.status === '대기중' ? {backgroundColor:'#F0F0F0'} : {backgroundColor:'#2A3F96'}]}>
                                    <Text style={[styles.statusText, u.status === '대기중' ? {color:'#888'} : {color:'white'}]}>{u.status}</Text>
                                </View>
                            </View>
                            <Text style={styles.joinTime}>입장 시간: {u.time}</Text>
                        </View>
                    ))}
                </View>

                <View style={styles.menuFooter}>
                    <Text style={styles.footerTitle}>※안내사항</Text>
                    <Text style={styles.footerText}>1. 출발시간 이후 퇴장 불가</Text>
                    <Text style={styles.footerText}>2. 최대 4명까지 참여 가능</Text>
                    <Text style={styles.footerText}>3. 결제는 1인이 진행합니다</Text>
                </View>
            </Animated.View>


            {/* 3. [방장] 금액 입력 */}
            <AnimatedModal visible={isPaymentInputVisible} onClose={() => setPaymentInputVisible(false)}>
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}> 
                    <View style={styles.modalContainer}>
                        <Text style={styles.modalTitle}>최종 결제 금액 입력</Text>
                        <Text style={styles.modalSubtitle}>결제하신 택시 요금을 입력해주세요.</Text>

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
                                            setPeopleCount(num);
                                            if (num !== users.length) setPeopleError(`현재 참여 인원(${users.length}명)과 똑같이 설정해주세요`);
                                            else setPeopleError("");
                                        }}>
                                    <Text style={[styles.segmentText, peopleCount === num ? {color:'white'} : {color:'#0A0A0A'}]}>{num}명</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                            {peopleError ? <Text style={styles.errorText}>{peopleError}</Text> : null}
                        </View>

                        <View style={styles.section}>
                            <Text style={styles.label}>결제 금액</Text>
                            <View style={styles.inputBox}> 
                                <TextInput
                                    style={styles.textInput} placeholder="예: 12000" keyboardType="numeric"
                                    value={price} onChangeText={(t) => { setPrice(t); setPriceError(""); }}
                                />
                            </View>
                            {priceError ? <Text style={styles.errorText}>{priceError}</Text> : null}
                        </View>

                        <View style={styles.yellowBox}>
                            <Text style={styles.yellowTitle}>입금 받을 계좌</Text>
                            <Text style={styles.yellowText}>
                                {hostUser?.bank || "은행"} {hostUser?.accountNumber || "계좌번호 로딩중"}
                            </Text>
                            <Text style={styles.yellowText}>
                                {hostUser?.name || "예금주"}
                            </Text>
                        </View>

                        <TouchableOpacity style={styles.confirmButton} onPress={handlePaymentSubmit}>
                            <Text style={styles.confirmButtonText}>확인</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableWithoutFeedback>
            </AnimatedModal>

            {/* 4. [방장] 체크리스트 */}
            <AnimatedModal visible={isCheckListVisible && !selectedImage} onClose={() => setCheckListVisible(false)}>
                <View style={styles.modalContainer}>
                    <Text style={styles.modalTitle}>최종 결제 금액 입금 확인</Text>
                    <Text style={styles.modalSubtitle}>입금 내역 확인 후 체크리스트를 표시해 주세요.</Text>
                    <ScrollView style={{width: '100%', maxHeight: 200, marginBottom: 20}}>
                        {users.slice(1, peopleCount || 4).map((u) => (
                            <View key={u.id} style={styles.checkListItem}>
                                <View style={{flexDirection: 'row', alignItems: 'center', flex:1}}>
                                    <Text style={styles.checkName}>{u.name}</Text>
                                    <Text style={styles.checkId}>{u.studentId}</Text>
                                    <TouchableOpacity
                                        style={{padding: 4, marginLeft: 6}}
                                        onPress={() => {
                                            console.log("🔍 이미지 버튼 클릭됨 데이터:", u.paydoneImage); // 로그 확인용
                                            if (u.paydoneImage) setSelectedImage(u.paydoneImage);
                                            else showCustomAlert("알림", "아직 업로드된 입금 내역이 없습니다.");
                                        }}
                                    >
                                        <Image 
                                            source={require('../assets/images/gallery_icon.png')} 
                                            style={{width: 20, height: 20, marginRight: 10, tintColor: u.paydoneImage ? '#2A3F96' : '#9f9b9bff'}}
                                            resizeMode='contain'
                                        />
                                    </TouchableOpacity>
                                </View>
                                <TouchableOpacity
                                    style={[styles.checkButton, u.isPaid ? styles.checkBtnActive : styles.checkBtnInactive]}
                                    onPress={() => togglePaymentConfirm(u.id)}
                                >
                                    <Text style={[styles.checkBtnText, u.isPaid ? {color:'white'} : {color:'#0A0A0A'}]}>입금 확인</Text>
                                </TouchableOpacity>
                            </View>
                        ))}
                    </ScrollView>
                    {checklistError ? <Text style={[styles.errorText, {marginBottom: 10, textAlign:'center'}]}>{checklistError}</Text> : null}
                    <TouchableOpacity style={styles.confirmButton} onPress={handleCheckListSubmit}>
                        <Text style={styles.confirmButtonText}>확인</Text>
                    </TouchableOpacity>
                </View>
            </AnimatedModal>

            <Modal visible={!!selectedImage} transparent={true} onRequestClose={() => setSelectedImage(null)}>
                <View style={{flex:1, backgroundColor:'black', justifyContent:'center'}}>
                    <TouchableOpacity style={{position:'absolute', top:50, right:20}} onPress={() => setSelectedImage(null)}>
                        <Ionicons name="close" size={30} color="white"/>
                    </TouchableOpacity>
                    {selectedImage && <Image source={{ uri: selectedImage }} style={{width:'100%', height:'80%'}} resizeMode="contain"/>}
                </View>
            </Modal>

            {/* 5. [참여자] 업로드 */}
            <AnimatedModal visible={isUploadModalVisible} onClose={() => setUploadModalVisible(false)}>
                <View style={styles.modalContainer}>
                    <Text style={styles.modalTitle}>최종 결제 금액 입금 확인</Text>
                    <Text style={styles.modalSubtitle}>입금 완료 후 화면을 캡처해 업로드 해주세요.</Text>
                    {/* --- 로직 변수 계산 --- */}
                    {(() => {
                        const myUser = users.find(u => u.studentId === MY_STUDENT_ID);
                        const hasExisting = !!myUser?.paydoneImage;     // 기존에 올린 게 있나?
                        const isNewSelected = !!uploadedImage;          // 방금 새로 골랐나?

                        // 화면에 보여줄 이미지 결정 (새거 우선, 없으면 기존거)
                        const displayImage = isNewSelected ? { uri: uploadedImage } : myUser?.paydoneImage ? { uri: myUser.paydoneImage } : null
 
                        // 버튼 텍스트 & 기능 결정
                        let btnText = "업로드";
                        let btnAction = handleUploadSubmit;

                        if (isNewSelected) {
                            // 1. 새 사진을 골랐으면 -> "완료" 버튼 (저장)
                            btnText = hasExisting ? "수정 완료" : "업로드";
                            btnAction = handleUploadSubmit;
                        } else if (hasExisting) {
                            // 2. 기존 사진만 있고, 새거 안 골랐으면 -> "수정하기" 버튼 (갤러리 오픈)
                            btnText = "이미지 수정하기";
                            btnAction = pickImage; // 버튼 누르면 갤러리 열림
                        }
                        // 3. 아무것도 없으면 -> "업로드" 버튼 (누르면 에러 메시지)

                        return (
                            <>
                                {/* 이미지 업로드 영역 */}
                                <TouchableOpacity 
                                    style={styles.uploadBox} 
                                    onPress={pickImage} // 박스 눌러도 갤러리 열림
                                >
                                    {displayImage ? (
                                        <Image 
                                            source={displayImage} 
                                            style={{ width: '100%', height: '100%', borderRadius: 8 }} 
                                            resizeMode="cover"
                                        />
                                    ) : (
                                        <>
                                            <Ionicons name="image-outline" size={40} color="#ccc" />
                                            <Text style={{fontSize: 12, color:'#aaa', marginTop:8}}>터치하여 갤러리 열기</Text>
                                        </>
                                    )}
                                </TouchableOpacity>
                                
                                {uploadError ? <Text style={[styles.errorText, {marginBottom: 10, textAlign:'center'}]}>{uploadError}</Text> : null}

                                {/* 액션 버튼 (상황에 따라 기능 변신) */}
                                <TouchableOpacity style={styles.confirmButton} onPress={btnAction}>
                                    <Text style={styles.confirmButtonText}>{btnText}</Text>
                                </TouchableOpacity>
                            </>
                        );
                    })()}
                </View>
            </AnimatedModal>

            {/* 6. [공통] 대기/완료 팝업 */}
            <AnimatedModal visible={isWaitingConfirmModalVisible} onClose={() => setWaitingConfirmModalVisible(false)}>
                <View style={[styles.modalContainer, { paddingVertical: 20 }]}>
                    <Text style={styles.modalTitle}>최종 결제 금액 입금 확인</Text>
                    <View style={{ marginVertical: 12, alignItems: "center" }}>
                        <Text style={[styles.modalContent, {marginBottom: 4}]}>최종 결제자의 확인이 완료될 때까지</Text>
                        <Text style={styles.modalContent}>잠시만 기다려주세요</Text>
                    </View>
                    <TouchableOpacity style={styles.confirmButton} onPress={() => setWaitingConfirmModalVisible(false)}>
                        <Text style={styles.confirmButtonText}>확인</Text>
                    </TouchableOpacity>
                </View>
            </AnimatedModal>

            <AnimatedModal visible={isCompleteModalVisible} onClose={() => setCompleteModalVisible(false)}>
                    <View style={[styles.modalContainer, { paddingVertical: 20 }]}>
                        <Text style={styles.modalTitle}>최종 결제 금액 입금 확인</Text>
                        <View style={{ marginVertical: 12, alignItems: "center" }}>
                            <Text style={styles.modalContentText}>입금이 확인되었습니다.</Text>
                            <Text style={styles.modalContentText}>채팅방에서 퇴장하실 수 있습니다.</Text>
                        </View>
                        <TouchableOpacity style={styles.confirmButton} onPress={() => setCompleteModalVisible(false)}>
                            <Text style={styles.confirmButtonText}>확인</Text>
                        </TouchableOpacity>
                    </View>
            </AnimatedModal>            

            {/* 8. [예외] 2시간 경과 강제 종료 및 미입금자 리스트 */}
            <AnimatedModal visible={isForceExitVisible} onClose={() => {}} closeOnBackdrop={false}>
                <View style={styles.modalContainer}>

                    {unpaidUsers.length > 0 ? (
                        // Case A: 경고 엔딩 (미입금자 존재)
                        <>

                    <Ionicons name="alert-circle" size={48} color="#FF2121" style={{marginBottom:10}} />
                    <Text style={[styles.modalTitle, {color:'#FF2121'}]}>정산 시간 초과 (2시간)</Text>
                    <Text style={styles.modalSubtitle}>
                        정산 시간이 초과되어 채팅방이 종료됩니다.{'\n'}
                        <Text style={{fontWeight:'bold'}}>미정산 인원</Text>에게는 푸시 알림이 발송되었습니다.
                    </Text>

                    {/* 미입금자 리스트 표시 */}
                    <View style={{width:'100%', backgroundColor:'#FFF2F2', padding:15, borderRadius:8, marginBottom:20}}>
                        <Text style={{fontSize:14, fontWeight:'bold', color:'#FF2121', marginBottom:8}}>🚨 미입금자 명단</Text>
                        {unpaidUsers.map(u => (
                            <Text key={u.id} style={{fontSize:14, color:'#333'}}>• {u.name} ({u.studentId})</Text>
                        ))}
                    </View>

                    <TouchableOpacity 
                        style={[styles.confirmButton, {backgroundColor:'#FF2121'}]} 
                        onPress={() => router.replace("/")} // 홈으로 강제 이동
                    >
                        <Text style={styles.confirmButtonText}>확인 및 홈으로</Text>
                    </TouchableOpacity>
                </>
            ) : (
                    // Case B: 전원 정산 완료
                        <>
                            <Ionicons name="checkmark-circle" size={48} color="#2A3F96" style={{marginBottom:10}} />
                            <Text style={[styles.modalTitle, {color:'#2A3F96'}]}>정산 완료 및 종료</Text>
                            <Text style={styles.modalSubtitle}>
                                모든 인원의 정산이 완료되었습니다.{'\n'}
                                이용해 주셔서 감사합니다!
                            </Text>

                            <View style={{width:'100%', backgroundColor:'#F0F2FF', padding:15, borderRadius:8, marginBottom:20, alignItems:'center'}}>
                                <Text style={{fontSize:14, color:'#2A3F96', fontWeight:'500'}}> 정산이 완료된 방입니다.</Text>
                            </View>

                            <TouchableOpacity 
                                style={[styles.confirmButton, {backgroundColor:'#2A3F96'}]} 
                                onPress={() => router.replace("/")}
                            >
                                <Text style={styles.confirmButtonText}>홈으로 돌아가기</Text>
                            </TouchableOpacity>
                        </>
                    )}
                </View>
            </AnimatedModal>

            {/* 9. Alert 대체용 공용 모달 */}
            <AnimatedModal 
                visible={alertConfig.visible} 
                onClose={closeAlert}
            >
                <View style={[styles.modalContainer, {width: width * 0.85, maxWidth:340}]}>
                    <Text style={styles.modalTitle}>{alertConfig.title}</Text>
                    <Text style={styles.modalContent}>{alertConfig.content}</Text>
                    
                    <View style={{flexDirection: 'row', justifyContent: 'space-between', width: '100%'}}>
                        {/* 취소 버튼 (옵션) */}
                        {alertConfig.showCancel && (
                            <TouchableOpacity 
                                style={[styles.confirmButton, { backgroundColor: '#F3F3F5', marginRight: 8, flex: 1 }]} 
                                onPress={alertConfig.onCancel}
                            >
                                <Text style={[styles.confirmButtonText, { color: '#666' }]}>취소</Text>
                            </TouchableOpacity>
                        )}

                        {/* 확인 버튼 */}
                        <TouchableOpacity 
                            style={[styles.confirmButton, alertConfig.showCancel && { flex: 1 }]} 
                            onPress={alertConfig.onConfirm}
                        >
                            <Text style={styles.confirmButtonText}>{alertConfig.confirmText}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </AnimatedModal>

            {selectedImage && (
                <View 
                    style={{
                        position: 'absolute', 
                        top: 0, left: 0, right: 0, bottom: 0, // 전체 화면 덮기
                        backgroundColor: 'rgba(0,0,0,0.9)', 
                        zIndex: 9999, // 체크리스트보다 무조건 위에 뜨게 함
                        elevation: 9999, // 안드로이드용 z-index
                        justifyContent: 'center', 
                        alignItems: 'center'
                    }}
                >
                    {/* 닫기 버튼 */}
                    <TouchableOpacity 
                        style={{position:'absolute', top: 50, right: 20, zIndex:10000, padding:10}} 
                        onPress={() => setSelectedImage(null)}
                    >
                        <Ionicons name="close" size={40} color="white" />
                    </TouchableOpacity>
                    
                    {/* 이미지 영역 */}
                    <Image 
                        source={{ uri: String(selectedImage) }} 
                        style={{width: '90%', height: '70%', borderRadius: 8}} 
                        resizeMode="contain" 
                        onError={(e) => console.log("이미지 로드 실패:", e.nativeEvent.error)}
                    />
                </View>
            )}
        </View>
    );
}

const screenWidth = Dimensions.get('window').width;

// ====================================================
// 6. 스타일 정의 (Styles)
// ====================================================
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: 'white' },
    
    // Header
    header: { 
        backgroundColor: '#2A3F96', 
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        paddingBottom: 10, 
        elevation: 4, 
        shadowColor: "#000", 
        shadowOffset: { width: 0, height: 2 }, 
        shadowOpacity: 0.2, 
        shadowRadius: 2 
    },
    headerTitle: { color: 'white', fontSize: 15, fontWeight: '500' },
    iconButton: { padding: 4 },

    // Chat Area
    chatContainer: { flex: 1, backgroundColor: 'white' },
    scrollContent: { paddingTop: 16, paddingHorizontal: 17, paddingBottom: 0 },
    
    noticeBox: { 
        backgroundColor: '#E5E5E5', 
        borderRadius: 18, 
        paddingVertical: 10, 
        paddingHorizontal: 16, 
        marginBottom: 16, 
        alignSelf: 'center', 
        maxWidth: '90%' 
    },
    noticeText: { color: '#1E2941', fontSize: 12, lineHeight: 18, textAlign: 'center' },

    // Messages
    systemMessagePill: { 
        backgroundColor: '#E5E5E5', 
        borderRadius: 20, 
        paddingVertical: 8, 
        paddingHorizontal: 10, 
        marginBottom: 12, 
        alignSelf: 'center', 
        width: '55%' 
    },
    systemMessageText: { color: 'rgba(0, 0, 0, 0.60)', fontSize: 12, textAlign: 'center' },
    
    leftMessageWrapper: { marginBottom: 16, alignSelf: 'flex-start', maxWidth: '75%' },
    senderId: { color: '#1E2941', fontSize: 12, marginBottom: 4, marginLeft: 4, fontWeight: '600' },
    messageRow: { flexDirection: 'row', alignItems: 'flex-end' },
    leftBubble: { backgroundColor: '#F0F0F0', borderRadius: 12, paddingVertical: 9, paddingHorizontal: 14, marginRight: 3 },
    leftMessageText: { fontSize: 14, color: 'rgba(0,0,0,0.9)', lineHeight: 20 },
    
    rightMessageWrapper: { marginBottom: 16, alignSelf: 'flex-end', maxWidth: '75%', alignItems: 'flex-end' },
    senderIdRight: { color: '#1E2941', fontSize: 12, marginBottom: 4, marginRight: 4 },
    messageRowRight: { flexDirection: 'row', alignItems: 'flex-end' },
    rightBubble: { backgroundColor: '#ffeda3', borderRadius: 12, paddingVertical: 9, paddingHorizontal: 14, marginLeft: 3 },
    messageText: { fontSize: 14, color: '#1E2941', lineHeight: 20 },
    rightMessageText: { color: 'rgba(0,0,0,0.9)', fontSize: 14, lineHeight: 20 },
    timeText: { color: '#828282', marginBottom: 0, fontSize: 11 },

    // Input Bar
    inputWrapper: { backgroundColor: 'white', paddingHorizontal: 18, paddingTop: 8 },
    inputContainer: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        borderWidth: 1, 
        borderColor: '#1E2941', 
        borderRadius: 8, 
        paddingHorizontal: 10, 
        backgroundColor: 'white' 
    },
    input: { flex: 1, color: '333', fontSize: 14 },
    cardIconBox: { marginRight: 8, justifyContent: 'center', height: '100%' },

    // Buttons
    actionButton: { width: '100%', height: 40, backgroundColor: '#2A3F96', borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
    actionButtonText: { color: 'white', fontSize: 14, fontWeight: '600' },
    disabledButton: { width: '100%', height: 40, backgroundColor: '#ccc', borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
    disabledButtonText: { color: '#666', fontSize: 14 },
    confirmButton: { width: '100%', backgroundColor: '#2A3F96', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
    confirmButtonText: { color: 'white', fontSize: 14, fontWeight: 'bold' },

    // Modals
   modalOverlay: {
        position: 'absolute', // 웹 호환성 유지
        top: 0, left: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.50)', 
        justifyContent: 'center', 
        alignItems: 'center',
        zIndex: 999
    },
    modalContainer: { 
        backgroundColor: 'white', 
        borderRadius: 12, 
        padding: 24, 
        alignItems: 'center', 
        width: '85%',
        maxWidth: 400,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
        elevation: 5,
     },
    modalTitle: { fontSize: 18, fontWeight: '600', color: '#1E2941', marginBottom: 8, textAlign: 'center', },
    modalSubtitle: { fontSize: 14, color: 'rgba(0,0,0,0.7)', textAlign: 'center', marginBottom: 16, lineHeight: 21 },
    modalContent: { fontSize: 15, color: '#666', textAlign: 'center', marginBottom: 20, lineHeight: 21 },
    modalContentText: { fontSize: 16, color: '#333', textAlign: 'center', marginBottom: 4 },

    // Forms
    section: { width: '100%', marginBottom: 16 },
    label: { fontSize: 14, fontWeight: '800', color: '#0A0A0A', marginBottom: 8 },
    inputBox: { width: '100%', backgroundColor: '#F3F3F5', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 4 },
    textInput: { fontSize: 16, color: '#717182', height: 36 },
    errorText: { color: '#FF2121', fontSize: 12, marginTop: 4, marginLeft: 4, fontWeight: '500' },

    // Segments
    segmentContainer: { flexDirection: 'row', width: '100%', height: 40, borderRadius: 8, borderWidth: 1, borderColor: '#CDCDCD', overflow: 'hidden', backgroundColor: 'white' },
    segmentButton: { flex: 1, justifyContent: 'center', alignItems: 'center', borderRightWidth: 1, borderColor: '#CDCDCD' },
    segmentButtonSelected: { backgroundColor: '#2A3F96' },
    segmentUnselected: { backgroundColor: 'white' },
    segmentText: { fontSize: 15, fontWeight: '500' },

    // Yellow Box
    yellowBox: { width: '100%', backgroundColor: '#FFF2CA', borderRadius: 8, padding: 16, marginBottom: 20 },
    yellowTitle: { fontSize: 16, fontWeight: '600', color: 'rgba(0,0,0,0.6)', marginBottom: 4 },
    yellowText: { fontSize: 16, fontWeight: '400', color: '#1E2941', marginBottom: 2 },

    // Checklist
    checkListItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F3F3F5', borderRadius: 8, padding: 12, marginBottom: 10, width: '100%' },
    checkName: { fontSize: 14, fontWeight: '700', color: '#0A0A0A', marginRight: 6 },
    checkId: { fontSize: 14, fontWeight: '700', color: '#0A0A0A' },
    checkButton: { paddingVertical: 5, paddingHorizontal: 16, borderRadius: 8, borderWidth: 1 },
    checkBtnInactive: { borderColor: '#CDCDCD', backgroundColor: 'transparent' },
    checkBtnActive: { borderColor: '#2A3F96', backgroundColor: '#2A3F96' },
    checkBtnText: { fontSize: 12, fontWeight: '400' },

    // Upload
    uploadBox: { width: '90%', aspectRatio: 1, backgroundColor: '#F3F3F5', borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },

    // Drawer
    backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1 },
    drawer: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '80%', backgroundColor: '#F5F6F8', zIndex: 2, paddingHorizontal: 17 },
    drawerHeader: { marginTop: 30, marginBottom: 15 },
    drawerTitle: { fontSize: 17, fontWeight: 'bold', color: '#1E2941', marginLeft: 8 },
    drawerSubtitle: { fontSize: 15, color: 'rgba(0,0,0,0.6)', marginTop: 4 },
    closeButton: { position: 'absolute', right: 1, top: -40 },
    userCard: { backgroundColor: 'white', borderRadius: 15, padding: 15, marginBottom: 10, shadowColor: "#000", shadowOffset: {width:0, height:2}, shadowOpacity: 0.08, shadowRadius: 4, elevation: 3, borderWidth:1, borderColor:'#f5f5f5' },
    userCardId: { fontSize: 16, fontWeight: '600', color: '#1E2941' },
    userCardName: { fontSize: 16, color: '#555', marginTop: 4 },
    statusBadge: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, justifyContent:'center', alignItems:'center' },
    statusText: { fontSize: 15, fontWeight: '600' },
    joinTime: { fontSize: 14, color: '#888', marginTop: 12, fontWeight: '400' },
    menuFooter: { marginTop: 20, paddingTop: 20, borderTopWidth: 1, borderTopColor: '#ddd', marginBottom: 40 },
    footerTitle: { fontSize: 16, color: '#555', marginBottom: 8, fontWeight: '700' },
    footerText: { fontSize: 16, color: '#666', lineHeight: 22, marginBottom: 2 },
    headerLeaveButton: {
        // width: '100%', // 필요 시 주석 해제 (보통 버튼은 내용물 크기에 맞춤)
        // height: '100%', // React Native에서는 고정 높이보다 padding 사용 권장
        backgroundColor: 'rgba(0, 0, 0, 0.10)',
        borderRadius: 6,
        paddingHorizontal: 12,
        paddingVertical: 4,
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 10,
    },
    headerLeaveText: {
        color: 'rgba(0, 0, 0, 0.60)',
        fontSize: 16,
        fontWeight: '400',
        lineHeight: 24,
    },
});