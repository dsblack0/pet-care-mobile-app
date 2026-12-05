import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { goBackToVisitedPage } from "@/lib/navigationHistory";

import { BackButton } from "@/components/BackButton";
import { PetSwitcherSheet } from "@/components/pet/PetSwitcherSheet";

import { colors, fonts } from "@/constants/theme";
import type { Pet } from "@/types/firestore";

type Props = {
  pet: Pet | null;
  pets: Pet[];
  onSelectPet: (petId: string) => void;
  /** Shown before the pet name, e.g. the mini pet face. */
  leading?: ReactNode;
  /** Small label above the pet name, e.g. "Log Activity". */
  eyebrow?: string;
  /** Icon-only Rewards button, for screens with less room. */
  compact?: boolean;
  /** Shown in place of the pet switcher, e.g. "Tutorials & FAQs". */
  title?: string;
  /** Show a back button, for screens opened on top of a tab. */
  showBack?: boolean;
  onBack?: () => void;
  /** Show the pet name with a switcher (Home and Family). Other pages show their title. */
  switchPet?: boolean;
  /** Show the Profile button (Home only). */
  showProfile?: boolean;
  /** Show Help on Home, Family and User Profile only. */
  showHelp?: boolean;
};

/**
 * Back to the previous screen. Header icons open some screens in another tab, where there may
 * be nothing to go back to, so fall back to Home instead of doing nothing.
 */
function goBack() {
  goBackToVisitedPage("/");
}

export function HomeHeader({
  pet,
  pets,
  onSelectPet,
  leading,
  eyebrow,
  compact,
  title,
  showBack,
  onBack,
  switchPet,
  showProfile = true,
  showHelp = false,
}: Props) {
  const [pickerOpen, setPickerOpen] = useState(false);
  // Pages without the switcher show their own name as a large title.
  const heading = switchPet ? (pet?.name ?? "") : (title ?? eyebrow ?? pet?.name ?? "");

  return (
    <View style={styles.bar}>
      <View style={styles.leading}>
        {showBack && <BackButton onPress={onBack ?? goBack} style={styles.back} />}
        <Pressable
          style={styles.petButton}
          onPress={() => setPickerOpen(true)}
          disabled={!switchPet}
          accessibilityRole="button"
          accessibilityLabel="Switch pet"
        >
          {leading}
          <View style={[styles.petNameRow, styles.shrink]}>
            <Text
              style={[styles.petName, styles.shrink]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              accessibilityRole="header"
            >
              {heading}
            </Text>
            {switchPet && (
              <Ionicons name="chevron-down" size={20} color={colors.text} />
            )}
          </View>
        </Pressable>
      </View>

      <View style={styles.actions}>
        {showHelp && (
          <Pressable
            style={styles.circle}
            onPress={() => router.push("/family/tutorials")}
            accessibilityRole="button"
            accessibilityLabel="Help"
          >
            <Ionicons name="help" size={20} color={colors.primary} />
          </Pressable>
        )}
        {(compact || showProfile) ? (
          <Pressable
            style={styles.circle}
            onPress={() => router.push("/challenges/rewards")}
            accessibilityRole="button"
            accessibilityLabel="Rewards"
          >
            <Ionicons name="gift" size={18} color={colors.primary} />
          </Pressable>
        ) : (
          <Pressable
            style={styles.rewards}
            onPress={() => router.push("/challenges/rewards")}
            accessibilityRole="button"
          >
            <Ionicons name="gift" size={16} color={colors.primary} />
            <Text style={styles.rewardsText}>Rewards</Text>
          </Pressable>
        )}
        {showProfile && (
          <Pressable
            style={styles.circle}
            onPress={() => router.push("/family/profile")}
            accessibilityRole="button"
            accessibilityLabel="Profile"
          >
            <Ionicons name="person" size={18} color={colors.primary} />
          </Pressable>
        )}
      </View>

      <PetSwitcherSheet
        visible={pickerOpen}
        pets={pets}
        currentPetId={pet?.petId}
        onSelect={onSelectPet}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: colors.background,
  },
  leading: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginRight: 8,
  },
  back: { marginRight: 10 },
  shrink: { flexShrink: 1 },
  petButton: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  petNameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  petName: { fontSize: 28, fontFamily: fonts.heading, color: colors.text },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  rewards: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
  },
  rewardsText: {
    fontSize: 16,
    fontFamily: fonts.subheading,
    color: colors.primary,
  },
});
