import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import { setChallengeSettings } from "@/lib/challengePlans";
import { createFreePresetChallenges } from "@/lib/weeklyChallenges";
import { addPet, type NewPetInput } from "@/lib/petData";
import { sessionStore } from "@/lib/auth";
import {
  createExistingAccountPet,
  finishPetSetup,
  onboardingStore,
  updateAnswers,
} from "@/lib/onboardingData";
import { saveChallengePreference } from "../../../firebaseServices/challengePreferencesService";

jest.mock("@/lib/auth", () => ({
  currentUserId: jest.fn(() => "owner"),
  sessionStore: { set: jest.fn() },
}));
jest.mock("@/lib/petData", () => ({ addPet: jest.fn() }));
jest.mock("@/lib/challengePlans", () => ({ setChallengeSettings: jest.fn() }));
jest.mock("@/lib/weeklyChallenges", () => ({
  createFreePresetChallenges: jest.fn(),
}));
jest.mock("../../../firebaseServices/challengePreferencesService", () => ({
  getPetReference: jest.fn((id: string) => `pet:${id}`),
  getUserReference: jest.fn((id: string) => `user:${id}`),
  saveChallengePreference: jest.fn(),
}));
jest.mock("../../../models/challengePreferences", () => ({
  createChallengePreference: jest.fn(
    (petId: string, userIds: string[], activityTypes: string[]) => ({
      petId,
      userIds,
      activityTypes,
    }),
  ),
}));

beforeEach(() => {
  jest.clearAllMocks();
  onboardingStore.set({
    setupMode: "newAccount",
    petId: null,
    petName: "",
    species: "",
    activityTypes: [],
    weeklyCount: 3,
    restrictions: [],
  });
});

describe("existing-account pet setup", () => {
  it("uses the onboarding answers to save preferences and challenge settings", async () => {
    jest.mocked(addPet).mockResolvedValue({
      petId: "nala",
      name: "Nala",
      species: "Cat",
      breed: null,
      gender: "Female",
      age: 3,
      birthday: null,
      petPhotoPath: null,
      weight: null,
      numberOfMembers: 1,
      totalPoints: 0,
      level: 1,
    });

    const input: NewPetInput = {
      name: "Nala",
      species: "Cat",
      gender: "Female",
      age: 3,
      breed: null,
      birthday: null,
      weight: null,
      localPhotoUri: null,
    };
    await createExistingAccountPet(input);
    expect(onboardingStore.get()).toMatchObject({
      setupMode: "existingAccount",
      petId: "nala",
      petName: "Nala",
      species: "Cat",
    });

    updateAnswers({
      activityTypes: ["Walk", "Play"],
      weeklyCount: 5,
      restrictions: ["Low energy"],
    });
    await finishPetSetup("free");

    expect(saveChallengePreference).toHaveBeenCalledWith({
      petId: "pet:nala",
      userIds: ["user:owner"],
      activityTypes: ["Walk", "Play"],
    });
    expect(setChallengeSettings).toHaveBeenCalledWith("nala", {
      plan: "free",
      weeklyCount: 5,
      restrictions: ["Low energy"],
    });
    expect(createFreePresetChallenges).toHaveBeenCalledWith("nala");
    expect(onboardingStore.get().petId).toBeNull();
    expect(sessionStore.set).toHaveBeenCalledWith("ready");
  });
});
