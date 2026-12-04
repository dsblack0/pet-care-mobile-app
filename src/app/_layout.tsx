import {
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/nunito";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Stack, usePathname, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";

import { KeyboardDismissButton } from "@/components/KeyboardDismissButton";
import { auth, sessionStore, signOut } from "@/lib/auth";
import { registerForPush, unregisterForPush } from "@/lib/push";
import * as Notifications from "expo-notifications";
import { pendingInvitation } from "@/lib/pendingInvite";

void SplashScreen.preventAutoHideAsync();

const HANDLED_NOTIFICATION_KEY = "petcare.handledNotification";

export default function RootLayout() {
  const [loaded, error] = useFonts({ Nunito_700Bold, Nunito_800ExtraBold });
  const session = sessionStore.useValue();
  const pathname = usePathname();
  const router = useRouter();
  const ready = (loaded || !!error) && session !== "loading";
  // Only perform the cold-start redirect once. Subsequent navigation (including
  // invitation acceptance and onboarding) is controlled by the screens themselves.
  const startupHandled = useRef(false);

  useEffect(() => {
    if (!ready || startupHandled.current) return;
    let cancelled = false;
    void (async () => {
      // A deep link takes precedence over the normal startup destination.
      if (pathname.startsWith("/invite/")) { startupHandled.current = true; return; }
      // An unfinished invitation must be resumed before new-pet onboarding.
      const token = await pendingInvitation();
      if (cancelled) return;
      startupHandled.current = true;
      if (!token && pathname === "/welcome" && session === "onboarding") {
        // Welcome is an explicit signed-out entry point, not a resume step.
        try { await signOut(); } catch (e) {
          startupHandled.current = false;
          console.warn("Unable to end previous session", e);
        }
        return;
      }
      if (token) {
        router.replace({
          pathname: "/invite/[invitationId]",
          params: { invitationId: token },
        });
      } else if (session === "signedOut") {
        router.replace("/welcome");
      } else if (session === "ready") {
        router.replace("/");
      } else {
        router.replace("/start");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, session, pathname, router]);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((user) => {
      if (user)
        void registerForPush().catch((e) =>
          console.warn("Push registration failed", e),
        );
      else void unregisterForPush();
    });
    const listener = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const petId = response.notification.request.content.data?.petId;
        if (typeof petId === "string" && auth.currentUser) {
          void AsyncStorage.setItem(
            HANDLED_NOTIFICATION_KEY,
            response.notification.request.identifier,
          );
          // A tab switch, not a push, so Family doesn't slide in on top.
          router.navigate("/family");
        }
      },
    );
    // The last tapped notification is remembered across launches, so only act
    // on it once. Otherwise every launch would open Family.
    void Notifications.getLastNotificationResponseAsync()
      .then(async (response) => {
        if (
          !response ||
          typeof response.notification.request.content.data?.petId !==
            "string" ||
          !auth.currentUser
        )
          return;
        const id = response.notification.request.identifier;
        if ((await AsyncStorage.getItem(HANDLED_NOTIFICATION_KEY)) === id)
          return;
        await AsyncStorage.setItem(HANDLED_NOTIFICATION_KEY, id);
        router.navigate("/family");
      })
      .catch(() => {});
    return () => {
      unsub();
      listener.remove();
    };
  }, [router]);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
        <Stack.Screen
          name="invite/[invitationId]"
          options={{ headerShown: false }}
        />
        <Stack.Screen name="invite-code" options={{ headerShown: false }} />
      </Stack>
      <KeyboardDismissButton />
      <StatusBar style="dark" />
    </>
  );
}
