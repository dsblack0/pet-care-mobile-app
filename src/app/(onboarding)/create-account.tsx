import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { View } from "react-native";

import { PhotoPickerCard } from "@/components/form/PhotoPickerCard";
import {
  FooterLink,
  OnboardingShell,
  onboardingStyles,
} from "@/components/onboarding/OnboardingShell";
import { TextField } from "@/components/onboarding/TextField";
import {
  auth,
  authErrorMessage,
  createAuthAccount,
  sessionStore,
} from "@/lib/auth";
import { pendingInvitation, rememberInvitation } from "@/lib/pendingInvite";
import {
  clearSignUpPassword,
  clearSignUpDraft,
  parseAge,
  signUpDraftStore,
  updateSignUpDraft,
} from "@/lib/signUpData";

export default function CreateAccountScreen() {
  const { invitationId } = useLocalSearchParams<{ invitationId?: string }>();
  const { name, profilePhotoUri, email, password, age } =
    signUpDraftStore.useValue();
  const session = sessionStore.useValue();
  const authCreated = session !== "signedOut" && !!auth.currentUser;
  const accountEmail = authCreated ? (auth.currentUser?.email || email.trim()) : email;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [passwordConfirmation, setPasswordConfirmation] = useState("");

  const pickProfilePhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled)
        updateSignUpDraft({ profilePhotoUri: result.assets[0].uri });
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not open photos. Please try again.",
      );
    }
  };

  const submit = async () => {
    if (busy) return;
    if (!name.trim() || !accountEmail.trim() || (!authCreated && !password)) {
      setError("Please fill in your first name, email and password.");
      return;
    }
    if (!authCreated && !passwordConfirmation) {
      setError("Please confirm your password.");
      return;
    }
    if (!authCreated && password !== passwordConfirmation) {
      setError("Passwords do not match.");
      return;
    }
    if (parseAge(age) === null) {
      setError("Please enter a valid age.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (!email.trim()) updateSignUpDraft({ email: accountEmail.trim() });
      // Resolve and persist the invite before Firebase changes auth state.
      const token = invitationId || (await pendingInvitation());
      if (token) {
        await rememberInvitation(token);
        if (!auth.currentUser) {
          await createAuthAccount(accountEmail, password);
          clearSignUpPassword();
        }
        router.replace({
          pathname: "/invite/[invitationId]",
          params: { invitationId: token },
        });
      } else {
        router.push("/start");
      }
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OnboardingShell
      backTo="/welcome"
      title="Create your account"
      subtitle="Your family will see your first name when you log care for your pet. Set up your pet or join your family next."
      buttonLabel="Continue"
      onPress={submit}
      busy={busy}
      error={error}
      footer={
        authCreated ? undefined : (
          <FooterLink
            label="Already have an account? Sign in"
            onPress={() => {
              clearSignUpDraft();
              router.replace(
                invitationId
                  ? { pathname: "/sign-in", params: { invitationId } }
                  : "/sign-in",
              );
            }}
          />
        )
      }
    >
      <PhotoPickerCard
        photoUri={profilePhotoUri}
        emptyLabel="User photo"
        onPress={() => void pickProfilePhoto()}
        disabled={busy}
      />
      <View style={[onboardingStyles.card, onboardingStyles.form]}>
        <TextField
          label="Full Name"
          required
          value={name}
          onChangeText={(value) => updateSignUpDraft({ name: value })}
          placeholder="e.g. Alex"
          autoComplete="given-name"
          textContentType="givenName"
        />
        <TextField
          label="Age"
          required
          value={age}
          onChangeText={(value) => updateSignUpDraft({ age: value })}
          keyboardType="number-pad"
        />
        <TextField
          label="Email"
          required
          value={accountEmail}
          onChangeText={(value) => updateSignUpDraft({ email: value })}
          editable={!authCreated}
          placeholder="you@example.com"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
        {!authCreated && (
          <>
            <TextField
              label="Password"
              required
              value={password}
              onChangeText={(value) => updateSignUpDraft({ password: value })}
              placeholder="At least 6 characters"
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
            />
            <TextField
              label="Confirm Password"
              required
              value={passwordConfirmation}
              onChangeText={setPasswordConfirmation}
              placeholder="Re-enter your password"
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
            />
          </>
        )}
      </View>
    </OnboardingShell>
  );
}
