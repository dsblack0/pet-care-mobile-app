import { router } from "expo-router";

import { OnboardingShell } from "@/components/onboarding/OnboardingShell";
import { PetForm } from "@/components/pet/PetForm";
import { onboardingStore, stageOnboardingPet } from "@/lib/onboardingData";

export default function OnboardingPetScreen() {
  const { petInput } = onboardingStore.useValue();

  return (
    <OnboardingShell
      step={1}
      title="Who are we caring for?"
      subtitle="Tell us about your pet. Their challenges are built around them."
    >
      <PetForm
        key={petInput?.name ?? "new-pet"}
        submitLabel="Continue"
        footerHint="Your pet is saved after you finish challenge preferences."
        initialValues={petInput ?? undefined}
        onSubmit={async (input) => {
          stageOnboardingPet(input);
          router.push("/focus");
        }}
      />
    </OnboardingShell>
  );
}
