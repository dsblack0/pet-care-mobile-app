import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { SharedValue } from "react-native-reanimated";

import { getFaceSpec } from "@/components/pet/faceSpecs";
import { PetFace } from "@/components/pet/PetFace";
import { colors, fonts } from "@/constants/theme";
import type { PetMood } from "@/lib/care";
import type { Pet } from "@/types/firestore";

// About 20% smaller than before, so the cards below show sooner.
const FACE_SIZE = 136;
export const HALO_SIZE = 168;

type Props = {
  pet: Pet;
  mood: PetMood;
  /** What the pet "says" under its face. */
  line: string;
  /** Optional button in the bubble, e.g. "Play with me". */
  action?: { label: string; onPress: () => void };
  scrollY: SharedValue<number>;
  atBottom: SharedValue<number>;
};

// The pet hero: face on a soft halo with a speech bubble.
export function PetCard({
  pet,
  mood,
  line,
  action,
  scrollY,
  atBottom,
}: Props) {
  const { halo } = getFaceSpec(pet.species);

  return (
    <View style={styles.hero}>
      <View style={[styles.halo, { backgroundColor: halo }]}>
        <PetFace
          species={pet.species}
          mood={mood}
          size={FACE_SIZE}
          scrollY={scrollY}
          atBottom={atBottom}
        />
      </View>

      <View style={styles.bubble}>
        <View style={styles.bubbleTail} />
        <Text style={styles.bubbleText}>{line}</Text>
        {action && (
          <Pressable
            style={styles.action}
            onPress={action.onPress}
            accessibilityRole="button"
            hitSlop={8}
          >
            <Text style={styles.actionText}>{action.label}</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.primary} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center" },
  halo: {
    width: HALO_SIZE,
    height: HALO_SIZE,
    borderRadius: HALO_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  bubble: {
    marginTop: 14,
    maxWidth: 300,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bubbleTail: {
    position: "absolute",
    top: -7,
    alignSelf: "center",
    width: 12,
    height: 12,
    backgroundColor: colors.surface,
    borderLeftWidth: 1,
    borderTopWidth: 1,
    borderColor: colors.border,
    transform: [{ rotate: "45deg" }],
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.text,
    textAlign: "center",
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    marginTop: 6,
  },
  actionText: { fontSize: 15, fontFamily: fonts.heading, color: colors.primary },
});
