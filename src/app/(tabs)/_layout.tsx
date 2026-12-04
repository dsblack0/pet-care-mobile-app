import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, Tabs, router, usePathname } from "expo-router";

import { useEffect, useState, type ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fonts } from "@/constants/theme";
import { auth, sessionStore } from "@/lib/auth";
import { accountDeletionStore } from "@/lib/store";
import { pendingInvitation } from "@/lib/pendingInvite";
import { recordVisitedPage } from "@/lib/navigationHistory";

type IconName = ComponentProps<typeof Ionicons>["name"];

// Filled when selected, outlined otherwise.
function TabIcon({
  focused,
  filled,
  outline,
}: {
  focused: boolean;
  filled: IconName;
  outline: IconName;
}) {
  return (
    <Ionicons
      name={focused ? filled : outline}
      size={26}
      color={focused ? colors.primary : colors.textMuted}
    />
  );
}

function tabIcon(filled: IconName, outline: IconName) {
  return function Icon({ focused }: { focused: boolean }) {
    return <TabIcon focused={focused} filled={filled} outline={outline} />;
  };
}

function OnboardingRedirect() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    void pendingInvitation().then((value) => {
      if (!cancelled) setToken(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  if (token === undefined) return null;
  if (token)
    return (
      <Redirect
        href={{
          pathname: "/invite/[invitationId]",
          params: { invitationId: token },
        }}
      />
    );
  return <Redirect href="/start" />;
}

export default function TabLayout() {
  const session = sessionStore.useValue();
  const deleting = accountDeletionStore.useValue();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (session === "ready") recordVisitedPage(pathname);
  }, [pathname, session]);
  if (deleting || session === "loading") return null;
  if (!auth.currentUser) return <Redirect href="/welcome" />;
  if (session === "onboarding") return <OnboardingRedirect />;
  if (session !== "ready") return <Redirect href="/welcome" />;

  // A tab press must target its overview route, not the last active nested
  // screen (Rewards, Help, Profile, Memory Details, etc.). Using one explicit
  // route replacement for all three tabs avoids competing navigation actions.
  const overviewTabListeners = (overview: "/(tabs)/challenges" | "/(tabs)/memories" | "/(tabs)/family") => ({
    tabPress: (event: { preventDefault: () => void }) => {
      // Already on this tab's main screen: do nothing, so it doesn't reopen.
      if (pathname === overview.replace("/(tabs)", "")) return;
      event.preventDefault();
      router.replace(overview);
    },
  });

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          height: 76 + insets.bottom,
          paddingTop: 8,
          paddingBottom: insets.bottom + 6,
          backgroundColor: colors.surface,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
          shadowColor: "#000000",
          shadowOpacity: 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: -4 },
          elevation: 8,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontFamily: fonts.subheading,
          marginTop: 6,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", tabBarIcon: tabIcon("home", "home-outline") }}
      />
      <Tabs.Screen
        name="challenges"
        listeners={() => overviewTabListeners("/(tabs)/challenges")}
        options={{
          title: "Challenges",
          popToTopOnBlur: true,
          tabBarIcon: tabIcon("flag", "flag-outline"),
        }}
      />
      <Tabs.Screen
        name="log"
        options={{
          title: "Log",
          tabBarLabelStyle: {
            fontSize: 12,
            fontFamily: fonts.heading,
            marginTop: 6,
            color: colors.primary,
          },
          tabBarIcon: () => (
            <View style={styles.logButton}>
              <Ionicons name="add" size={32} color="#FFFFFF" />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="memories"
        listeners={() => overviewTabListeners("/(tabs)/memories")}
        options={{
          title: "Memories",
          popToTopOnBlur: true,
          tabBarIcon: tabIcon("images", "images-outline"),
        }}
      />
      <Tabs.Screen
        name="family"
        listeners={() => overviewTabListeners("/(tabs)/family")}
        options={{
          title: "Family",
          popToTopOnBlur: true,
          tabBarIcon: tabIcon("people", "people-outline"),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  // Raised above the bar with a white ring so it reads as the main action.
  logButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    marginTop: -26,
    borderWidth: 4,
    borderColor: colors.surface,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.primary,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
