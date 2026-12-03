import { createStore } from "@/lib/store";
import type { AgeRange, Interest } from "../../models/users";

export type SignUpDraft = {
  name: string;
  email: string;
  password: string;
  profilePhotoUri: string | null;
  ageRange: AgeRange | null;
  interests: Interest[];
};

export type StagedUserProfile = {
  name: string;
  email: string;
  profilePhotoUri: string | null;
  ageRange: AgeRange;
  interests: Interest[];
};

const EMPTY: SignUpDraft = {
  name: "",
  email: "",
  password: "",
  profilePhotoUri: null,
  ageRange: null,
  interests: [],
};

export const signUpDraftStore = createStore<SignUpDraft>(EMPTY);

export function updateSignUpDraft(patch: Partial<SignUpDraft>) {
  signUpDraftStore.set({ ...signUpDraftStore.get(), ...patch });
}

export function getStagedUserProfile(): StagedUserProfile | null {
  const { name, email, profilePhotoUri, ageRange, interests } =
    signUpDraftStore.get();
  if (!name.trim() || !email.trim() || !ageRange) return null;
  return {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    profilePhotoUri,
    ageRange,
    interests,
  };
}

export function getStagedSignUpCredentials() {
  const { email, password } = signUpDraftStore.get();
  if (!email.trim() || !password) return null;
  return { email: email.trim(), password };
}

export function clearSignUpPassword() {
  updateSignUpDraft({ password: "" });
}

export function clearSignUpDraft() {
  signUpDraftStore.set(EMPTY);
}
