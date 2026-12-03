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

import { editPet } from "@/lib/petData";
import { selectedPetStore } from "@/lib/store";

export default function EditPetScreen() {
  const { pets, pet } = usePets();

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <HomeHeader
        pet={pet}
        pets={pets}
        onSelectPet={(id) => selectedPetStore.set(id)}
        title="Edit Pet Details"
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

          {pet && <PetForm
            key={pet.petId}
            initialPet={pet}
            submitLabel="Save changes"
            submitIcon="checkmark"
            onSubmit={async (input) => {
              await editPet(pet.petId, input);
              router.back();
            }}
          />}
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
