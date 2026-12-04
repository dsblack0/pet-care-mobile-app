import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { BackButton } from "@/components/BackButton";
import { colors } from "@/constants/theme";
import { goBackToVisitedPage } from "@/lib/navigationHistory";

type Props = {
  /** Where back goes, e.g. from a theme back to the theme list. */
  onBack?: () => void;
};

/** Back to the previous screen, falling back to Home if there's nothing to go back to. */
function goBack() {
  goBackToVisitedPage("/");
}

/** The collage page's header: the round back button and the usual icons, with no title. */
export function CollageHeader({ onBack }: Props) {
  return (
    <View style={styles.bar}>
      <BackButton onPress={onBack ?? goBack} />

      <View style={styles.actions}>
        <Pressable
          style={styles.circle}
          onPress={() => router.push("/family/tutorials")}
          accessibilityRole="button"
          accessibilityLabel="Help"
        >
          <Ionicons name="help" size={20} color={colors.primary} />
        </Pressable>
        <Pressable
          style={styles.circle}
          onPress={() => router.push("/challenges/rewards")}
          accessibilityRole="button"
          accessibilityLabel="Rewards"
        >
          <Ionicons name="gift" size={18} color={colors.primary} />
        </Pressable>
        <Pressable
          style={styles.circle}
          onPress={() => router.push("/family/profile")}
          accessibilityRole="button"
          accessibilityLabel="Profile"
        >
          <Ionicons name="person" size={18} color={colors.primary} />
        </Pressable>
      </View>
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
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
});
