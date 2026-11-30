import Ionicons from "@expo/vector-icons/Ionicons";
import { useRef, useState, type ReactNode } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { colors, fonts } from "@/constants/theme";

export type DropdownItem = {
  label: string;
  onPress: () => void;
  /** Shows a checkmark, for menus that pick one option. */
  selected?: boolean;
};

type Props = {
  items: DropdownItem[];
  /** Which edge of the trigger the menu lines up with. */
  align?: "left" | "right";
  style?: StyleProp<ViewStyle>;
  accessibilityLabel: string;
  children: ReactNode;
};

/** A button that opens a small menu anchored just below it. */
export function DropdownMenu({
  items,
  align = "right",
  style,
  accessibilityLabel,
  children,
}: Props) {
  const trigger = useRef<View>(null);
  const { width } = useWindowDimensions();
  const [anchor, setAnchor] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);

  const open = () =>
    trigger.current?.measureInWindow((x, y, w, h) =>
      setAnchor({ x, y, w, h }),
    );
  const close = () => setAnchor(null);

  return (
    <>
      <Pressable
        ref={trigger}
        style={style}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        {children}
      </Pressable>
      <Modal
        visible={!!anchor}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={close}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityLabel="Close menu"
        />
        {anchor && (
          <View
            style={[
              styles.menu,
              { top: anchor.y + anchor.h + 6 },
              align === "right"
                ? { right: width - (anchor.x + anchor.w) }
                : { left: anchor.x },
            ]}
          >
            {items.map((item, i) => (
              <Pressable
                key={item.label}
                style={[styles.item, i > 0 && styles.divider]}
                onPress={() => {
                  close();
                  item.onPress();
                }}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: !!item.selected }}
              >
                <Text style={styles.text}>{item.label}</Text>
                {item.selected && (
                  <Ionicons name="checkmark" size={18} color={colors.primary} />
                )}
              </Pressable>
            ))}
          </View>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: "absolute",
    minWidth: 200,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    overflow: "hidden",
  },
  item: {
    minHeight: 48,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  text: { fontSize: 16, fontFamily: fonts.subheading, color: colors.text },
});
