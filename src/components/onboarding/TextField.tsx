import { Text, TextInput, View, type TextInputProps } from "react-native";

import { fieldStyles } from "@/components/form/fieldStyles";
import { colors } from "@/constants/theme";

/** Label + text box in the app's form style. */
export function TextField({
  label,
  required = false,
  ...input
}: { label: string; required?: boolean } & TextInputProps) {
  return (
    <View>
      <Text style={fieldStyles.label}>{label}{required ? " *" : ""}</Text>
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[fieldStyles.box, fieldStyles.inputText]}
        {...input}
      />
    </View>
  );
}
