<<<<<<< HEAD
// app/index.tsx (로그인 화면)
import { useRouter } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function LoginScreen() {
  const router = useRouter();
=======
import React, { useState, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  Dimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Animated,
  PanResponder,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

const card_margin = 18;
const card_width = 135;
const card_total_width = card_width + card_margin;
const trackWidth = 144;
const dotSize = 8;

const partyData = [
  { id: "1" },
  { id: "2" },
  { id: "3" },
  { id: "4" },
  { id: "5" },
];
const maxScroll = (partyData.length - 1) * card_total_width;

const PartyCard = () => (
  <View style={styles.card}>
    <View style={styles.cardHeader}>
      <Image
        style={styles.cardIconSmall}
        source={require("../../assets/images/icon_time.png")}
      />
      <Text style={styles.cardHeaderText}> 시간 : 10시35분</Text>
    </View>
    <View style={styles.cardHeader}>
      <Image
        style={styles.cardIconTiny}
        source={require("../../assets/images/icon_person.png")}
      />
      <Text style={styles.cardSubHeaderText}> 모집 : 1 / 3</Text>
    </View>
    <Text style={styles.cardAuthor}>@ 홍길동</Text>
    <Text style={styles.cardDescription}>
      운동장 빠르게 가실분!! 아무나 두분 구해요@@@
    </Text>
    <Text style={styles.cardTimestamp}>15분 전</Text>
  </View>
);

const PartySection = ({
  title,
  destination,
  destinationColor,
}: {
  title: string;
  destination: string;
  destinationColor: string;
}) => {
  const scrollX = useRef(new Animated.Value(0)).current;
  const scrollViewRef = useRef<ScrollView>(null);
  const paginationRef = useRef<View>(null);

  // Refs to store layout values and raw scroll value
  const [scrollViewWidth, setScrollViewWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const paginationX = useRef(0);
  const scrollXValue = useRef(0); // Ref to hold the raw scroll value

  // Keep the raw scroll value in sync with the animated value
  scrollX.addListener(({ value }) => {
    scrollXValue.current = value;
  });

  const maxScroll =
    contentWidth > scrollViewWidth ? contentWidth - scrollViewWidth : 0;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gestureState) => {
        // Calculate position relative to the pagination bar
        const positionOnTrack = gestureState.moveX - paginationX.current;
        const percentage = positionOnTrack / trackWidth;
        const newScrollX = percentage * maxScroll;

        const clampedScrollValue = Math.max(0, Math.min(maxScroll, newScrollX));

        scrollViewRef.current?.scrollTo({
          x: clampedScrollValue,
          animated: false,
        });
      },
      onPanResponderRelease: (_, gestureState) => {
        // Snap to the nearest card on release
        const nearestIndex = Math.round(
          (scrollXValue.current + gestureState.vx * card_total_width) /
            card_total_width
        );
        const clampedIndex = Math.max(
          0,
          Math.min(partyData.length - 1, nearestIndex)
        );
        scrollViewRef.current?.scrollTo({
          x: clampedIndex * card_total_width,
          animated: true,
        });
      },
    })
  ).current;

  const thumbWidth = scrollX.interpolate({
    inputRange: [0, maxScroll || 1], // prevent division by zero if maxScroll is 0
    outputRange: [0, trackWidth],
    extrapolate: "clamp",
  });

  const dotPosition = scrollX.interpolate({
    inputRange: [0, maxScroll || 1],
    outputRange: [0, trackWidth - dotSize],
    extrapolate: "clamp",
  });

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          {title} →
          <Text style={{ color: destinationColor }}>{destination}</Text>
        </Text>
        <Pressable onPress={() => console.log("More button pressed")}>
          <Image source={require("../../assets/images/icon_more.png")} />
        </Pressable>
      </View>
      <View style={styles.divider} />
      <ScrollView
        ref={scrollViewRef}
        horizontal
        pagingEnabled
        decelerationRate="fast"
        snapToInterval={card_total_width}
        showsHorizontalScrollIndicator={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false }
        )}
        onLayout={(e) => setScrollViewWidth(e.nativeEvent.layout.width)}
        onContentSizeChange={(width) => setContentWidth(width)}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingLeft: 12 }}
      >
        {partyData.map((item) => (
          <PartyCard key={item.id} />
        ))}
      </ScrollView>
      <View
        ref={paginationRef}
        style={styles.pagination}
        {...panResponder.panHandlers}
        onLayout={() => {
          paginationRef.current?.measure((_x, _y, _width, _height, pageX) => {
            paginationX.current = pageX;
          });
        }}
      >
        <View style={styles.paginationTrack} />
        <Animated.View
          style={[styles.paginationThumb, { width: thumbWidth }]}
        />
        <Animated.View style={[styles.paginationDot, { left: dotPosition }]} />
      </View>
    </View>
  );
};
>>>>>>> daf45cf68578b380092aaf0b3af6a22e79216aff

  return (
<<<<<<< HEAD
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
=======
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>ANY-WAY</Text>
        <Image
          style={styles.characterImage}
          source={require("../../assets/images/main_screen_character.png")}
        />
      </View>
      <View style={styles.contentContainer}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <PartySection
            title="안양역"
            destination="운동장"
            destinationColor="#1A85AC"
          />
          <PartySection
            title="안양역"
            destination="수리관"
            destinationColor="#2F61BD"
          />
          <View style={{ height: 100 }} />
        </ScrollView>
        <Pressable
          style={styles.fab}
          onPress={() => console.log("FAB pressed")}
        >
          <Image source={require("../../assets/images/plusbut1.png")} />
        </Pressable>
      </View>
    </SafeAreaView>
>>>>>>> daf45cf68578b380092aaf0b3af6a22e79216aff
  );
}

const styles = StyleSheet.create({
<<<<<<< HEAD
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 50, color: '#2A3F96' },
  loginButton: { backgroundColor: '#FEE500', padding: 15, borderRadius: 10, width: '80%', alignItems: 'center' },
  buttonText: { fontSize: 16, fontWeight: 'bold' }
});
=======
  safeArea: {
    flex: 1,
    backgroundColor: "#152980",
  },
  header: {
    position: "relative",
    width: "100%",
    paddingTop: 20,
    paddingLeft: 20,
    paddingBottom: 70,
  },
  headerTitle: {
    color: "white",
    fontSize: 28,
    fontFamily: "Inter",
    fontWeight: "700",
  },
  characterImage: {
    width: 100,
    height: 135,
    borderRadius: 25,
    position: "absolute",
    top: 15,
    right: 20,
  },
  contentContainer: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 37,
  },
  fab: {
    width: 50,
    height: 50,
    position: "absolute",
    bottom: "17%",
    right: "5%",
    shadowColor: "rgba(0, 0, 0, 0.25)",
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 4,
    shadowOpacity: 1,
  },
  section: {
    width: "100%",
    marginBottom: 30,
    overflow: "hidden",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 25,
  },
  sectionTitle: {
    color: "rgba(0, 0, 0, 0.85)",
    fontSize: 20,
    fontFamily: "Inter",
    fontWeight: "700",
  },
  sectionButtonText: {
    color: "#8E8E93",
    fontSize: 14,
    fontWeight: "500",
  },
  divider: {
    height: 1,
    backgroundColor: "#AEAEB2",
    marginHorizontal: 25,
    marginTop: 10,
    marginBottom: 15,
  },
  card: {
    width: card_width,
    height: 133,
    backgroundColor: "#FFE69D",
    borderRadius: 20,
    borderWidth: 0.5,
    borderColor: "rgba(0, 0, 0, 0.20)",
    shadowColor: "rgba(0, 0, 0, 0.25)",
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 4,
    shadowOpacity: 1,
    padding: 10,
    marginRight: card_margin,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 2,
  },
  cardIconSmall: {
    width: 14,
    height: 14,
    marginRight: 1,
  },
  cardIconTiny: {
    width: 10,
    height: 10,
    marginRight: 3,
    marginLeft: 2,
  },
  cardHeaderText: {
    color: "black",
    fontSize: 12,
    fontFamily: "Inter",
    fontWeight: "700",
  },
  cardSubHeaderText: {
    color: "rgba(0, 0, 0, 0.90)",
    fontSize: 12,
    fontFamily: "Inter",
    fontWeight: "400",
  },
  cardAuthor: {
    color: "rgba(0, 0, 0, 0.60)",
    fontSize: 12,
    fontFamily: "Inter",
    fontWeight: "400",
    marginTop: 5,
  },
  cardDescription: {
    color: "rgba(0, 0, 0, 0.60)",
    fontSize: 10,
    fontFamily: "Inter",
    fontWeight: "500",
    marginTop: 3,
    height: 24,
  },
  cardTimestamp: {
    color: "rgba(0, 0, 0, 0.75)",
    fontSize: 11,
    fontFamily: "Inter",
    fontWeight: "600",
    textAlign: "right",
    marginTop: 5,
  },
  pagination: {
    width: trackWidth,
    height: dotSize,
    left: "50%",
    marginLeft: -trackWidth / 2,
    marginTop: 29,
    position: "relative",
    justifyContent: "center",
  },
  paginationTrack: {
    width: trackWidth,
    height: 2,
    backgroundColor: "rgba(0, 0, 0, 0.26)",
    position: "absolute",
  },
  paginationThumb: {
    height: 2,
    backgroundColor: "#152980",
    position: "absolute",
  },
  paginationDot: {
    width: dotSize,
    height: dotSize,
    backgroundColor: "#152980",
    borderRadius: dotSize / 2,
    position: "absolute",
  },
});
>>>>>>> daf45cf68578b380092aaf0b3af6a22e79216aff
