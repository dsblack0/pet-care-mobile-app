import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "firebase/auth";
import { useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { HomeHeader } from "@/components/home/HomeHeader";
import { fieldStyles } from "@/components/form/fieldStyles";
import { colors, fonts } from "@/constants/theme";
import { usePets } from "@/hooks/usePets";
import { auth } from "@/lib/auth";
import { selectedPetStore } from "@/lib/store";

function PasswordField({ label, value, onChangeText, placeholder, current = false, busy }: {
  label: string; value: string; onChangeText: (value: string) => void;
  placeholder: string; current?: boolean; busy: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <View>
      <Text style={fieldStyles.label}>{label} *</Text>
      <View style={fieldStyles.box}>
        <TextInput accessibilityLabel={label} style={fieldStyles.text}
          value={value} onChangeText={onChangeText} placeholder={placeholder}
          placeholderTextColor={colors.textMuted} secureTextEntry={!visible}
          autoCapitalize="none" autoCorrect={false} editable={!busy}
          autoComplete={current ? "current-password" : "new-password"}
          textContentType={current ? "password" : "newPassword"} />
        <Pressable accessibilityRole="button" accessibilityLabel={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          onPress={() => setVisible(!visible)} hitSlop={8}>
          <Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={22} color={colors.textMuted} />
        </Pressable>
      </View>
    </View>
  );
}

export default function ChangePasswordScreen() {
  const { pet, pets } = usePets();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  const submit = async () => {
    if (submitting.current) return;
    setError("");
    if (!current || !next || !confirm) return setError("Please fill in all password fields.");
    if (next.length < 6) return setError("Use a password with at least 6 characters.");
    if (next !== confirm) return setError("New passwords do not match.");
    if (current === next) return setError("Choose a password different from your current password.");
    const user = auth.currentUser;
    if (!user?.email) return setError("Sign in to change your password.");
    submitting.current = true;
    setBusy(true);
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current));
      if (auth.currentUser?.uid !== user.uid) throw new Error("Account changed");
      await updatePassword(user, next);
      setCurrent(""); setNext(""); setConfirm("");
      Alert.alert("Password updated", "Your password has been changed successfully.", [
        { text: "OK", onPress: () => router.replace("/family/profile") },
      ], { cancelable: false });
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code === "auth/wrong-password" || code === "auth/invalid-credential") setError("Your current password is incorrect.");
      else if (code === "auth/weak-password" || code === "auth/password-does-not-meet-requirements") setError("Your new password does not meet the password requirements.");
      else if (code === "auth/network-request-failed") setError("No connection. Check your internet and try again.");
      else if (code === "auth/too-many-requests") setError("Too many attempts. Please try again later.");
      else if (code === "auth/requires-recent-login" || code === "auth/user-token-expired") setError("Please sign in again before changing your password.");
      else setError("Could not change your password. Please try again.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <HomeHeader pet={pet} pets={pets} onSelectPet={(id) => selectedPetStore.set(id)} title="Change Password" compact showBack />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.subtitle}>Update your account password to keep your account secure.</Text>
          <View style={styles.card}>
            <PasswordField label="Current Password" value={current} onChangeText={setCurrent} placeholder="Enter current password" current busy={busy} />
            <PasswordField label="New Password" value={next} onChangeText={setNext} placeholder="At least 6 characters" busy={busy} />
            <PasswordField label="Confirm New Password" value={confirm} onChangeText={setConfirm} placeholder="Re-enter new password" busy={busy} />
          </View>
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => void submit()} style={[styles.button, busy && { opacity: 0.6 }]}>
            <Text style={styles.buttonText}>{busy ? "Updating..." : "Update Password"}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: 20, paddingTop: 12, gap: 20, paddingBottom: 40 },
  subtitle: { color: colors.textMuted, fontSize: 15, lineHeight: 22 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 20, padding: 16, gap: 18 },
  error: { color: "#A33A32", fontSize: 14 },
  button: { height: 56, borderRadius: 18, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  buttonText: { fontSize: 17, fontFamily: fonts.heading, color: "#FFFFFF" },
});
