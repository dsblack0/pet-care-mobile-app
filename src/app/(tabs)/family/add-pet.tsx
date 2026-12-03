import { router } from "expo-router";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { HomeHeader } from "@/components/home/HomeHeader";
import { PetForm } from "@/components/pet/PetForm";
import { colors } from "@/constants/theme";
import { usePets } from "@/hooks/usePets";
import { createExistingAccountPet } from "@/lib/onboardingData";
import { selectedPetStore } from "@/lib/store";

export default function AddPetScreen() {
  const { pets, pet } = usePets();

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <HomeHeader
        pet={pet}
        pets={pets}
        onSelectPet={(id) => selectedPetStore.set(id)}
        title="Add a pet"
        compact
        showBack
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >

          <PetForm
            submitLabel="Add pet"
            submitIcon="add"
            footerHint="Next, invite family, choose challenge preferences, and add care notes for this pet."
            onSubmit={async (input) => {
              await createExistingAccountPet(input);
              router.replace("/invite-family");
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: 20, paddingTop: 12, gap: 20, paddingBottom: 40 },
});
