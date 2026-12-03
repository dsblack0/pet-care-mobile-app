import { Redirect, Stack, usePathname } from "expo-router";
import { useEffect, useState } from "react";

import { colors } from "@/constants/theme";
import { sessionStore } from "@/lib/auth";
import { onboardingStore } from "@/lib/onboardingData";
import { pendingInvitation } from "@/lib/pendingInvite";
import { signUpDraftStore } from "@/lib/signUpData";

const PREFERENCE_SETUP_PATHS = ["/focus", "/pace", "/care-notes", "/plan"];
const EXISTING_PET_SETUP_PATHS = [...PREFERENCE_SETUP_PATHS, "/invite-family"];
const ONBOARDING_PATHS = [
  "/welcome",
  "/sign-in",
  "/create-account",
  "/about-you",
  "/start",
  "/pet",
  ...EXISTING_PET_SETUP_PATHS,
];

export default function OnboardingLayout() {
  const session = sessionStore.useValue();
  const { setupMode, setupComplete } = onboardingStore.useValue();
  const pathname = usePathname();
  const isPetSetup = [
    "/start",
    "/pet",
    ...EXISTING_PET_SETUP_PATHS,
  ].includes(pathname);
  const checkInvite = isPetSetup && session === "onboarding";
  // The saved invite as last read, with the path it was read for. Only the
  // async callback sets it; a result for another path is ignored below.
  const [inviteCheck, setInviteCheck] = useState<{
    path: string;
    token: string | null;
  } | null>(null);
  useEffect(() => {
    if (!checkInvite) return;
    let cancelled = false;
    void pendingInvitation().then((token) => {
      if (!cancelled) setInviteCheck({ path: pathname, token });
    });
    return () => {
      cancelled = true;
    };
  }, [checkInvite, pathname]);
  const inviteToken =
    checkInvite && inviteCheck?.path === pathname ? inviteCheck.token : null;
  const addingPetToExistingAccount =
    setupMode === "existingAccount" &&
    EXISTING_PET_SETUP_PATHS.includes(pathname);
  const isOnboardingPath = ONBOARDING_PATHS.includes(pathname);

  // Wait for Firebase's persisted sign-in and family membership lookup.
  if (session === "loading") return null;

  // Existing members can enter these screens only while adding a pet.
  if (session === "ready" && isOnboardingPath && !addingPetToExistingAccount)
    return <Redirect href="/" />;

  if (
    setupComplete &&
    PREFERENCE_SETUP_PATHS.includes(pathname)
  )
    return <Redirect href="/invite-family" />;

  if (pathname === "/invite-family" && !setupComplete)
    return <Redirect href="/plan" />;

  if (isPetSetup && session === "onboarding") {
    // Keep the stack mounted while the invite check runs. Rendering nothing here
    // drops the navigator, and the app falls back to the tabs.
    if (inviteToken)
      return (
        <Redirect
          href={{
            pathname: "/invite/[invitationId]",
            params: { invitationId: inviteToken },
          }}
        />
      );
  }

  // Signed-out users must not resume a protected onboarding step after a
  // reload. Only check this group's own steps: this layout stays mounted under
  // screens outside it (like /invite-code), and redirecting there would bounce
  // the user back to Welcome.
  const protectedPaths = [
    "/about-you",
    "/start",
    "/pet",
    "/invite-family",
    "/focus",
    "/pace",
    "/care-notes",
    "/plan",
  ];
  const signUpDraft = signUpDraftStore.get();
  const hasSignUpCredentials = Boolean(
    signUpDraft.name.trim() &&
      signUpDraft.email.trim() &&
      signUpDraft.password,
  );
  const hasCompletedAboutYou = hasSignUpCredentials && !!signUpDraft.ageRange;
  const signedOutSetupPaths = [
    "/about-you",
    "/start",
    "/pet",
    ...PREFERENCE_SETUP_PATHS,
  ];
  const canContinueSignedOut =
    pathname === "/about-you"
      ? hasSignUpCredentials
      : hasCompletedAboutYou && signedOutSetupPaths.includes(pathname);
  if (
    session === "signedOut" &&
    protectedPaths.includes(pathname) &&
    !canContinueSignedOut
  ) {
    return <Redirect href="/welcome" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="welcome" />
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="create-account" />
      <Stack.Screen name="about-you" options={{ gestureEnabled: false }} />
      <Stack.Screen name="start" options={{ gestureEnabled: false }} />
      <Stack.Screen name="pet" options={{ gestureEnabled: false }} />
      <Stack.Screen name="invite-family" options={{ gestureEnabled: false }} />
      <Stack.Screen name="focus" />
      <Stack.Screen name="pace" />
      <Stack.Screen name="care-notes" />
      <Stack.Screen name="plan" />
    </Stack>
  );
}
