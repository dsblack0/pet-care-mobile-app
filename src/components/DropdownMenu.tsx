import Ionicons from "@expo/vector-icons/Ionicons";
import {
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type ReactNode,
} from "react";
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

import { colors } from "@/constants/theme";

export type DropdownItem = {
  label: string;
  icon?: ComponentProps<typeof Ionicons>["name"];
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
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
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
        style={[style, !!anchor && styles.triggerOpen]}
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
            {items.map((item) => (
              <Pressable
                key={item.label}
                style={({ pressed }) => [
                  styles.item,
                  pressed && styles.triggerOpen,
                ]}
                onPress={() => {
                  close();
                  item.onPress();
                }}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: !!item.selected }}
              >
                {item.icon && (
                  <Ionicons name={item.icon} size={19} color={colors.text} />
                )}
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
  triggerOpen: { backgroundColor: colors.track },
  menu: {
    position: "absolute",
    minWidth: 220,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: colors.surface,
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  item: {
    height: 44,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  text: { flex: 1, fontSize: 15, fontWeight: "500", color: colors.text },
});
