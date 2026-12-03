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
import { auth, authErrorMessage } from "@/lib/auth";
import { pendingInvitation, rememberInvitation } from "@/lib/pendingInvite";
import {
  clearSignUpDraft,
  signUpDraftStore,
  updateSignUpDraft,
} from "@/lib/signUpData";

export default function CreateAccountScreen() {
  const { invitationId } = useLocalSearchParams<{ invitationId?: string }>();
  const { name, profilePhotoUri, email, password } =
    signUpDraftStore.useValue();
  const authCreated = !!auth.currentUser;
  const accountEmail = email.trim() || auth.currentUser?.email || "";
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
    setBusy(true);
    setError(null);
    try {
      if (!email.trim()) updateSignUpDraft({ email: accountEmail.trim() });
      // Resolve and persist the invite before Firebase changes auth state.
      const token = invitationId || (await pendingInvitation());
      if (token) await rememberInvitation(token);
      router.push("/about-you");
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OnboardingShell
      title="Create your account"
      subtitle="Your family will see your first name when you log care for your pet. You can review your preferences next."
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
          label="First name"
          value={name}
          onChangeText={(value) => updateSignUpDraft({ name: value })}
          placeholder="e.g. Alex"
          autoComplete="given-name"
          textContentType="givenName"
        />
        <TextField
          label="Email"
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
          <TextField
            label="Password"
            value={password}
            onChangeText={(value) => updateSignUpDraft({ password: value })}
            placeholder="At least 6 characters"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
          />
        )}
      </View>
    </OnboardingShell>
  );
}
