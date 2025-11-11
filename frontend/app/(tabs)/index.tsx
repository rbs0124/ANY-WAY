import React from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Pressable,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { Stack } from "expo-router";

const partyData = [
  {
    id: "1",
    time: "10시 35분",
    members: "1 / 3",
    author: "홍길동",
    desc: "운동장 빠르게 가실분!!",
    timestamp: "3시간 전",
  },
  {
    id: "2",
    time: "11:00",
    members: "2 / 4",
    author: "김철수",
    desc: "중도 가실 분 구해요",
    timestamp: "4시간 전",
  },
  {
    id: "3",
    time: "11:15",
    members: "3 / 3",
    author: "이영희",
    desc: "수리관 1층 갑니다.",
    timestamp: "5시간 전",
  },
];

type PartyCardProps = { party: (typeof partyData)[0] };
const PartyCard = ({ party }: PartyCardProps) => (
  <Pressable
    style={styles.card}
    onPress={() => console.log("파티 카드 클릭:", party.id)}
  >
    <Text style={[styles.cardText, styles.cardTime]}>
      @ 시간 : {party.time}
    </Text>
    <Text style={styles.cardText}>@ 모집 : {party.members}</Text>
    <Text style={styles.cardTextMuted}>@ {party.author}</Text>
    <Text style={styles.cardDesc}>{party.desc}</Text>
    <Text style={styles.cardTimestamp}>{party.timestamp}</Text>
  </Pressable>
);

type PartyListSectionProps = {
  title: string;
  destination: string;
  destinationColor: string;
  imageSource?: any;
};
const PartyListSection = ({
  title,
  destination,
  destinationColor,
  imageSource,
}: PartyListSectionProps) => (
  <View style={styles.sectionContainer}>
    {imageSource && (
      <Image
        source={imageSource}
        style={styles.headerImage}
        contentFit="cover"
      />
    )}
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>
        {title} → <Text style={{ color: destinationColor }}>{destination}</Text>
      </Text>
    </View>
    <View style={styles.divider} />
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.cardScrollContainer}
    >
      {partyData.map((party) => (
        <PartyCard key={party.id} party={party} />
      ))}
    </ScrollView>
    <View style={styles.paginationContainer}>
      <View style={[styles.dot, styles.dotActive]} />
      <View style={styles.dot} />
      <View style={styles.dot} />
    </View>
  </View>
);

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.contentSheet}>
        <SafeAreaView style={styles.safeArea} edges={["top"]}>
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContainer}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.header}>
              <Text style={styles.headerTitle}>ANY-WAY</Text>
              <Pressable
                style={styles.notificationButton}
                onPress={() => console.log("알림 클릭")}
              >
                <View style={styles.notificationIconWrapper}>
                  <Ionicons name="notifications" size={26} color="white" />
                  <View style={styles.notificationBadge} />
                </View>
              </Pressable>
            </View>
            <View style={{ height: 60 }} />
            <PartyListSection
              title="안양역"
              destination="운동장"
              destinationColor="#1A85AC"
              imageSource={require("../../assets/images/main_screen_character.png")}
            />
            <PartyListSection
              title="안양역"
              destination="수리관"
              destinationColor="#0A44B1"
            />
            <View style={{ height: 100 }} />
          </ScrollView>
        </SafeAreaView>
      </View>

      <Pressable
        style={styles.fab}
        onPress={() => console.log("글쓰기 버튼 클릭")}
      >
        <Ionicons name="add" size={32} color="white" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#152980",
    paddingBottom: 100,
  },
  contentSheet: {
    flex: 1,
    backgroundColor: "white",
    borderBottomLeftRadius: 60,
    borderBottomRightRadius: 60,
    overflow: "hidden",
  },
  safeArea: {
    flex: 1,
    backgroundColor: "transparent",
  },
  scrollView: {
    flex: 1,
  },
  scrollContainer: {
    paddingTop: 20,
    paddingBottom: 86,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 10,
    height: 60,
  },
  headerTitle: {
    color: "black",
    fontSize: 27,
    fontFamily: "Inter",
    fontWeight: "700",
  },
  notificationButton: {
    width: 55,
    height: 55,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10,
  },
  notificationIconWrapper: {
    width: 45,
    height: 45,
    backgroundColor: "#152980",
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 4,
  },
  notificationBadge: {
    width: 12,
    height: 12,
    backgroundColor: "#C63144",
    borderRadius: 6,
    position: "absolute",
    top: 5,
    right: 5,
    borderWidth: 2,
    borderColor: "#152980",
  },
  headerImage: {
    width: 112,
    height: 150,
    borderRadius: 25,
    position: "absolute",
    top: -112,
    right: 20,
    zIndex: 5,
  },
  sectionContainer: {
    marginTop: 30,
  },
  sectionHeader: {
    paddingHorizontal: 24,
  },
  sectionTitle: {
    color: "rgba(0, 0, 0, 0.85)",
    fontSize: 20,
    fontFamily: "Inter",
    fontWeight: "700",
  },
  divider: {
    height: 1,
    backgroundColor: "#AEAEB2",
    marginHorizontal: 24,
    marginTop: 10,
    marginBottom: 15,
  },
  cardScrollContainer: {
    paddingHorizontal: 22,
  },
  card: {
    width: 150,
    backgroundColor: "#FFF2CA",
    borderRadius: 20,
    padding: 10,
    marginRight: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  cardText: {
    fontSize: 12,
    fontFamily: "Inter",
    fontWeight: "500",
    color: "black",
    marginBottom: 4,
  },
  cardTime: {
    fontWeight: "700",
  },
  cardTextMuted: {
    fontSize: 12,
    fontFamily: "Inter",
    fontWeight: "400",
    color: "rgba(0, 0, 0, 0.60)",
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 10,
    fontFamily: "Inter",
    fontWeight: "500",
    color: "rgba(0, 0, 0, 0.60)",
    height: 36,
    marginBottom: 4,
  },
  cardTimestamp: {
    fontSize: 12,
    fontFamily: "Inter",
    fontWeight: "500",
    color: "rgba(0, 0, 0, 0.70)",
    textAlign: "right",
  },
  paginationContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 16,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "black",
    opacity: 0.3,
    marginHorizontal: 4,
  },
  dotActive: {
    opacity: 1.0,
  },
  fab: {
    position: "absolute",
    bottom: 106,
    right: 20,
    width: 55,
    height: 55,
    backgroundColor: "#152980",
    borderRadius: 27.5,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 8,
    zIndex: 20,
  },
});
