import { createStore } from "@/lib/store";

export type SignUpDraft = {
  name: string;
  email: string;
  password: string;
  profilePhotoUri: string | null;
  age: string;
};

export type StagedUserProfile = {
  name: string;
  email: string;
  profilePhotoUri: string | null;
  age: number;
};

const EMPTY: SignUpDraft = {
  name: "",
  email: "",
  password: "",
  profilePhotoUri: null,
  age: "",
};

export const signUpDraftStore = createStore<SignUpDraft>(EMPTY);

export function parseAge(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const age = Number(trimmed);
  return Number.isSafeInteger(age) && age >= 13 ? age : null;
}

export function updateSignUpDraft(patch: Partial<SignUpDraft>) {
  signUpDraftStore.set({ ...signUpDraftStore.get(), ...patch });
}

export function getStagedUserProfile(): StagedUserProfile | null {
  const { name, email, profilePhotoUri, age: ageInput } = signUpDraftStore.get();
  const age = parseAge(ageInput);
  if (!name.trim() || !email.trim() || age === null) return null;
  return {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    profilePhotoUri,
    age,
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
