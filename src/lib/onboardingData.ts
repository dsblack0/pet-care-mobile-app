// New-user profile, pet details, and challenge preferences stay in memory until final setup.
import {
  addPet,
  editPet,
  saveStagedUserProfile,
  type NewPetInput,
} from "@/lib/petData";
import { setChallengeSettings } from "@/lib/challengePlans";
import { saveChallengePreferences } from "@/lib/challengePreferencesData";
import { createFreePresetChallenges } from "@/lib/weeklyChallenges";
import {
  auth,
  createAuthAccount,
  currentUserId,
  sessionStore,
} from "@/lib/auth";
import { createStore, dataVersionStore } from "@/lib/store";
import {
  clearSignUpDraft,
  clearSignUpPassword,
  getStagedSignUpCredentials,
  getStagedUserProfile,
} from "@/lib/signUpData";

/** Care categories the challenge generator supports, as the app's activity types. */
export const CHALLENGE_ACTIVITIES = [
  "Feed",
  "Walk",
  "Train",
  "Play",
  "Groom",
  "Medication",
] as const;

export type ChallengePlan = "plus" | "free";
export type PetSetupMode = "newAccount" | "existingAccount";

export type OnboardingAnswers = {
  setupMode: PetSetupMode;
  petInput: NewPetInput | null;
  petId: string | null;
  profileSaved: boolean;
  petName: string;
  species: string;
  setupComplete: boolean;
  /** Which care categories challenges should focus on. */
  activityTypes: string[];
  challengePlan: ChallengePlan;
  /** Challenges per week, 1 to 7. */
  weeklyCount: number;
  /** Things challenges must work around, e.g. "No long walks". */
  restrictions: string[];
};

const EMPTY: OnboardingAnswers = {
  setupMode: "newAccount",
  petInput: null,
  petId: null,
  profileSaved: false,
  petName: "",
  species: "",
  setupComplete: false,
  activityTypes: [],
  challengePlan: "plus",
  weeklyCount: 3,
  restrictions: [],
};

export const onboardingStore = createStore<OnboardingAnswers>(EMPTY);

export function resetOnboardingAfterDeletion() {
  onboardingStore.set(EMPTY);
}

export function updateAnswers(patch: Partial<OnboardingAnswers>) {
  onboardingStore.set({ ...onboardingStore.get(), ...patch });
}

function stagePetInput(input: NewPetInput, setupMode: PetSetupMode) {
  const current = onboardingStore.get();
  const preserveAnswers =
    current.setupMode === setupMode &&
    current.petInput !== null &&
    !current.setupComplete;
  onboardingStore.set({
    ...(preserveAnswers ? current : EMPTY),
    setupMode,
    petInput: input,
    profileSaved: false,
    petName: input.name,
    species: input.species,
  });
}

/** Start a clean add-pet flow for a signed-in user. */
export function beginExistingAccountPetSetup() {
  onboardingStore.set({ ...EMPTY, setupMode: "existingAccount" });
}

/** Keep new-account pet details staged until challenge setup is complete. */
export function stageOnboardingPet(input: NewPetInput) {
  stagePetInput(input, "newAccount");
}

/** Keep existing-account pet details staged until challenge setup is complete. */
export function stageExistingAccountPet(input: NewPetInput) {
  stagePetInput(input, "existingAccount");
}

/** Final preference step: persist the pet and its challenge setup. */
export async function finishPetSetup() {
  let answers = onboardingStore.get();
  if (answers.setupComplete) return;
  if (!answers.petId && !answers.petInput)
    throw new Error("Pet details are missing. Go back and complete the pet profile.");
  if (!answers.activityTypes.length)
    throw new Error("Choose at least one challenge focus before continuing.");

  const stagedUserProfile =
    answers.setupMode === "newAccount" ? getStagedUserProfile() : null;
  if (answers.setupMode === "newAccount" && !stagedUserProfile)
    throw new Error(
      "Your profile details are missing. Go back and complete them.",
    );
  if (answers.setupMode === "newAccount" && !auth.currentUser) {
    const credentials = getStagedSignUpCredentials();
    if (!credentials)
      throw new Error(
        "Your account details are missing. Go back and complete them.",
      );
    await createAuthAccount(credentials.email, credentials.password);
  }
  if (answers.setupMode === "newAccount") clearSignUpPassword();
  const userId = currentUserId();

  if (!answers.petId) {
    const petInput = answers.petInput;
    if (!petInput) throw new Error("Pet details are missing.");
    const pet = stagedUserProfile
      ? await addPet(userId, petInput, stagedUserProfile)
      : await addPet(userId, petInput);
    updateAnswers({
      petId: pet.petId,
      profileSaved: true,
      petName: pet.name,
      species: pet.species,
    });
    answers = onboardingStore.get();
  } else {
    if (stagedUserProfile)
      await saveStagedUserProfile(userId, stagedUserProfile);
    if (!answers.profileSaved && answers.petInput) {
      await editPet(answers.petId, answers.petInput);
      updateAnswers({ profileSaved: true });
      answers = onboardingStore.get();
    }
  }

  const petId = answers.petId;
  if (!petId) throw new Error("Pet setup could not be saved.");

  const plan = answers.challengePlan;
  await saveChallengePreferences(
    petId,
    [currentUserId()],
    answers.activityTypes,
  );
  await setChallengeSettings(petId, {
    plan,
    weeklyCount: answers.weeklyCount,
    restrictions: answers.restrictions,
  });
  if (plan === "free") await createFreePresetChallenges(petId);

  updateAnswers({ setupComplete: true });
  clearSignUpDraft();
  dataVersionStore.set(dataVersionStore.get() + 1);
}

/** Complete the optional family-invite step and open the app. */
export function completePetSetup() {
  if (!onboardingStore.get().setupComplete)
    throw new Error("Finish pet preferences before continuing.");
  onboardingStore.set(EMPTY);
  dataVersionStore.set(dataVersionStore.get() + 1);
  sessionStore.set("ready");
}
