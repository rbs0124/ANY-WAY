import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useRouter, Stack } from "expo-router";

const RegisterSuccessScreen: React.FC = () => {
  const router = useRouter();

  const handlePressHome = () => {
    router.replace("/");
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.container}>
        <View style={styles.modalContainer}>
          <Text style={styles.title}>회원가입이 완료되었습니다!</Text>
          <Text style={styles.subtitle}>ANY-WAY를 자유롭게 이용해보세요</Text>
          <TouchableOpacity style={styles.button} onPress={handlePressHome}>
            <Text style={styles.buttonText}>홈화면으로 이동</Text>
          </TouchableOpacity>
        </View>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "white",
  },
  modalContainer: {
    width: 284,

    backgroundColor: "#D9D9D9",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#C9C9C9",
    paddingVertical: 20,
    paddingHorizontal: 15,
    alignItems: "center",
  },
  title: {
    color: "black",
    fontSize: 18,
    fontFamily: "Inter",
    fontWeight: "300",
    lineHeight: 27,
    textAlign: "center",
  },
  subtitle: {
    color: "black",
    fontSize: 13,
    fontFamily: "Inter",
    fontWeight: "300",
    lineHeight: 27,
    textAlign: "center",
    marginTop: 4,
  },
  button: {
    width: 105,
    height: 23,
    backgroundColor: "#B8B8B8",
    borderRadius: 7,
    marginTop: 20,

    justifyContent: "center",
    alignItems: "center",
  },
  buttonText: {
    color: "black",
    fontSize: 10,
    fontFamily: "Inter",
    fontWeight: "400",
    textAlign: "center",
  },
});

export default RegisterSuccessScreen;
