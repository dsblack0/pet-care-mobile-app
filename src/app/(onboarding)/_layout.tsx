import { Redirect, Stack, usePathname } from "expo-router";
import { useEffect, useState } from "react";

import { colors } from "@/constants/theme";
import { sessionStore } from "@/lib/auth";
import { onboardingStore } from "@/lib/onboardingData";
import { pendingInvitation } from "@/lib/pendingInvite";

const PET_SETUP_PATHS = [
  "/invite-family",
  "/focus",
  "/pace",
  "/care-notes",
  "/plan",
];

export default function OnboardingLayout() {
  const session = sessionStore.useValue();
  const { setupMode } = onboardingStore.useValue();
  const pathname = usePathname();
  const isPetSetup = ["/start", "/pet", ...PET_SETUP_PATHS].includes(pathname);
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
  const continuingExistingPetSetup =
    setupMode === "existingAccount" && PET_SETUP_PATHS.includes(pathname);

  // Wait for Firebase's persisted sign-in and family membership lookup.
  if (session === "loading") return null;

  // Existing members may enter onboarding screens only while adding a pet.
  if (session === "ready" && !continuingExistingPetSetup)
    return <Redirect href="/" />;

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
  const protectedPaths = ["/about-you", "/start", "/pet", "/invite-family", "/focus", "/pace", "/care-notes", "/plan"];
  if (session === "signedOut" && protectedPaths.includes(pathname)) {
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
