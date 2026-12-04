import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import { setChallengeSettings } from "@/lib/challengePlans";
import { saveChallengePreferences } from "@/lib/challengePreferencesData";
import { createFreePresetChallenges } from "@/lib/weeklyChallenges";
import { addPet, editPet, type NewPetInput } from "@/lib/petData";
import { auth, createAuthAccount, sessionStore } from "@/lib/auth";
import {
  completePetSetup,
  finishPetSetup,
  onboardingStore,
  stageExistingAccountPet,
  stageOnboardingPet,
  updateAnswers,
} from "@/lib/onboardingData";
import { clearSignUpDraft, updateSignUpDraft } from "@/lib/signUpData";

jest.mock("@/lib/auth", () => ({
  auth: { currentUser: null },
  createAuthAccount: jest.fn(),
  currentUserId: jest.fn(() => "owner"),
  sessionStore: { set: jest.fn() },
}));
jest.mock("@/lib/petData", () => ({
  addPet: jest.fn(),
  editPet: jest.fn(),
  saveStagedUserProfile: jest.fn(),
}));
jest.mock("@/lib/challengePlans", () => ({ setChallengeSettings: jest.fn() }));
jest.mock("@/lib/challengePreferencesData", () => ({
  saveChallengePreferences: jest.fn(),
}));
jest.mock("@/lib/weeklyChallenges", () => ({
  createFreePresetChallenges: jest.fn(),
}));

const initialAnswers = {
  setupMode: "newAccount" as const,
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

beforeEach(() => {
  jest.clearAllMocks();
  onboardingStore.set(initialAnswers);
  clearSignUpDraft();
});

describe("staged pet setup", () => {
  it("saves the new user profile with the pet at the final step", async () => {
    stageOnboardingPet(input);
    updateAnswers({ activityTypes: ["Play"] });
    updateSignUpDraft({
      name: "Alex",
      email: "alex@example.com",
      password: "password",
      age: "26",
    });

    expect(addPet).not.toHaveBeenCalled();

    jest.mocked(addPet).mockResolvedValue({
      petId: "nala",
      name: input.name,
      species: input.species,
      gender: input.gender,
      age: input.age,
      breed: input.breed,
      birthday: input.birthday,
      petPhotoPath: null,
      weight: input.weight,
      numberOfMembers: 1,
      totalPoints: 0,
      level: 1,
    });

    await finishPetSetup();

    expect(createAuthAccount).toHaveBeenCalledWith(
      "alex@example.com",
      "password",
    );
    expect(addPet).toHaveBeenCalledWith("owner", input, {
      name: "Alex",
      email: "alex@example.com",
      age: 26,
      profilePhotoUri: null,
    });
  });

  it("keeps edits and preferences staged until the final step", async () => {
    stageExistingAccountPet(input);
    updateAnswers({
      activityTypes: ["Play", "Groom"],
      challengePlan: "free",
      weeklyCount: 4,
      restrictions: ["Low energy"],
    });

    const updatedInput = { ...input, name: "Nala Rose" };
    stageExistingAccountPet(updatedInput);

    expect(onboardingStore.get()).toMatchObject({
      petInput: updatedInput,
      petName: "Nala Rose",
      activityTypes: ["Play", "Groom"],
      challengePlan: "free",
      weeklyCount: 4,
      restrictions: ["Low energy"],
    });
    expect(addPet).not.toHaveBeenCalled();
    expect(saveChallengePreferences).not.toHaveBeenCalled();

    jest.mocked(addPet).mockResolvedValue({
      petId: "nala",
      name: updatedInput.name,
      species: updatedInput.species,
      gender: updatedInput.gender,
      age: updatedInput.age,
      breed: updatedInput.breed,
      birthday: updatedInput.birthday,
      petPhotoPath: null,
      weight: updatedInput.weight,
      numberOfMembers: 1,
      totalPoints: 0,
      level: 1,
    });

    await finishPetSetup();

    expect(addPet).toHaveBeenCalledWith("owner", updatedInput);
    expect(saveChallengePreferences).toHaveBeenCalledWith(
      "nala",
      ["owner"],
      ["Play", "Groom"],
    );
    expect(setChallengeSettings).toHaveBeenCalledWith("nala", {
      plan: "free",
      weeklyCount: 4,
      restrictions: ["Low energy"],
    });
    expect(createFreePresetChallenges).toHaveBeenCalledWith("nala");
    expect(onboardingStore.get()).toMatchObject({
      petId: "nala",
      setupComplete: true,
    });
    expect(sessionStore.set).not.toHaveBeenCalled();

    completePetSetup();
    expect(onboardingStore.get()).toEqual(initialAnswers);
    expect(sessionStore.set).toHaveBeenCalledWith("ready");
  });

  it("updates the staged pet instead of creating a duplicate after a partial save", async () => {
    stageExistingAccountPet(input);
    updateAnswers({ activityTypes: ["Play"] });
    jest.mocked(addPet).mockResolvedValue({
      petId: "nala",
      name: input.name,
      species: input.species,
      gender: input.gender,
      age: input.age,
      breed: input.breed,
      birthday: input.birthday,
      petPhotoPath: null,
      weight: input.weight,
      numberOfMembers: 1,
      totalPoints: 0,
      level: 1,
    });
    jest.mocked(saveChallengePreferences).mockRejectedValueOnce(
      new Error("offline"),
    );

    await expect(finishPetSetup()).rejects.toThrow("offline");
    expect(onboardingStore.get()).toMatchObject({
      petId: "nala",
      profileSaved: true,
      setupComplete: false,
    });

    const editedInput = { ...input, name: "Nala Rose" };
    stageExistingAccountPet(editedInput);
    await finishPetSetup();

    expect(addPet).toHaveBeenCalledTimes(1);
    expect(editPet).toHaveBeenCalledWith("nala", editedInput);
    expect(onboardingStore.get().setupComplete).toBe(true);
  });
});

it('rejects incomplete setup before writing anything',async()=>{
 await expect(finishPetSetup()).rejects.toThrow('Pet details are missing');stageOnboardingPet(input);await expect(finishPetSetup()).rejects.toThrow('Choose at least one');updateAnswers({activityTypes:['Play']});await expect(finishPetSetup()).rejects.toThrow('profile details are missing');expect(addPet).not.toHaveBeenCalled();expect(()=>completePetSetup()).toThrow('Finish pet preferences');
});
it('rejects missing credentials for a staged new account',async()=>{
 (auth as unknown as {currentUser:null}).currentUser=null;stageOnboardingPet(input);updateAnswers({activityTypes:['Play']});updateSignUpDraft({name:'Alex',email:'alex@example.com',age:'26',password:''});await expect(finishPetSetup()).rejects.toThrow('account details are missing');expect(createAuthAccount).not.toHaveBeenCalled();
});
it('does not save a completed setup again',async()=>{updateAnswers({setupComplete:true});await finishPetSetup();expect(addPet).not.toHaveBeenCalled();expect(saveChallengePreferences).not.toHaveBeenCalled();});
