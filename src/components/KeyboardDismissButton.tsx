import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useEffect, useState } from "react";
import { Keyboard, Platform, Pressable, StyleSheet } from "react-native";

import { colors } from "@/constants/theme";

/** A small dismiss-keyboard button that sits above the keyboard and closes it. */
export function KeyboardDismissButton() {
  const [keyboardHeight, setKeyboardHeight] = useState<number | null>(null);

  useEffect(() => {
    // iOS reports before the keyboard moves, so the button moves with it.
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, (e) =>
      setKeyboardHeight(e.endCoordinates.height),
    );
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardHeight(null));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (keyboardHeight === null) return null;

  return (
    <Pressable
      // Android already shrinks the screen above the keyboard.
      style={[
        styles.button,
        { bottom: (Platform.OS === "ios" ? keyboardHeight : 0) + 8 },
      ]}
      onPress={() => Keyboard.dismiss()}
      accessibilityRole="button"
      accessibilityLabel="Hide keyboard"
      hitSlop={8}
    >
      <MaterialCommunityIcons
        name="keyboard-close"
        size={22}
        color={colors.primary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: "absolute",
    right: 12,
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
});
