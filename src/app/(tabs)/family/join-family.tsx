import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import type { ComponentProps } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { HomeHeader } from "@/components/home/HomeHeader";
import { onboardingStyles } from "@/components/onboarding/OnboardingShell";
import { usePets } from "@/hooks/usePets";
import { selectedPetStore } from "@/lib/store";
import { beginExistingAccountPetSetup } from "@/lib/onboardingData";
import { colors, fonts } from "@/constants/theme";

export default function JoinFamilyScreen() {
  const { pet, pets } = usePets();
  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <HomeHeader pet={pet} pets={pets} onSelectPet={(id) => selectedPetStore.set(id)}
        title="Join or Add a Pet" compact showBack />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.subtitle}>Start fresh with your own pet, or join a pet your family already added.</Text>
      <View style={styles.choices}>
        <Choice
          icon="paw"
          tint={colors.peach}
          iconColor={colors.openText}
          title="Add my pet"
          body="Set up your pet, choose challenge preferences, then invite your family."
          onPress={() => {
            beginExistingAccountPetSetup();
            router.push("/family/add-pet");
          }}
        />
        <Choice
          icon="mail-open-outline"
          tint={colors.primarySoft}
          iconColor={colors.primary}
          title="Join my family’s pet"
          body="Use the invite code your family sent you."
          onPress={() => router.push({ pathname: "/invite-code", params: { fromFamily: "1" } })}
        />
      </View>
    </ScrollView>
    </SafeAreaView>
  );
}

function Choice({
  icon,
  tint,
  iconColor,
  title,
  body,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  tint: string;
  iconColor: string;
  title: string;
  body: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[onboardingStyles.card, styles.choice]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
    >
      <View style={[styles.icon, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={28} color={iconColor} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{body}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingTop: 12, gap: 20, paddingBottom: 40 },
  subtitle: { fontSize: 16, lineHeight: 22, color: colors.textMuted },
  choices: { gap: 12 },
  choice: { flexDirection: "row", alignItems: "center", gap: 14 },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, gap: 4 },
  title: { fontSize: 18, fontFamily: fonts.heading, color: colors.text },
  body: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
});
