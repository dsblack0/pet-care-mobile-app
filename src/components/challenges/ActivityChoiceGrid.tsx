import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ActivityIcon } from "@/components/home/ActivityIcon";
import { colors, fonts } from "@/constants/theme";

const LABELS: Record<string, string> = {
  Feed: "Feeding",
  Walk: "Walks",
  Train: "Training",
  Play: "Play",
  Groom: "Grooming",
  Medication: "Medication",
};

/** Display name for a challenge activity, e.g. "Groom" -> "Grooming". */
export function choiceLabel(type: string): string {
  return LABELS[type] ?? type;
}

type Props = {
  options: readonly string[];
  selected: string[];
  onToggle: (type: string) => void;
};

/** Two-column tiles for picking several activity types. */
export function ActivityChoiceGrid({ options, selected, onToggle }: Props) {
  return (
    <View style={styles.grid}>
      {options.map((type) => {
        const on = selected.includes(type);
        return (
          <Pressable
            key={type}
            style={[styles.tile, on && styles.tileOn]}
            onPress={() => onToggle(type)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
          >
            <View style={!on && styles.faded}>
              <ActivityIcon activityType={type} />
            </View>
            <Text
              style={[styles.label, on && styles.labelOn]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {choiceLabel(type)}
            </Text>
            <View style={[styles.check, on && styles.checkOn]}>
              {on && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  tile: {
    width: "48.5%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 10,
  },
  // Picked tiles get a thicker border; padding shrinks to keep the size the same.
  tileOn: {
    borderWidth: 2.5,
    padding: 9,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  faded: { opacity: 0.5 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  label: { flex: 1, fontSize: 15, fontFamily: fonts.subheading, color: colors.text },
  labelOn: { color: colors.primary },
});
