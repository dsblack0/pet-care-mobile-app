import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { HomeHeader } from "@/components/home/HomeHeader";
import { SectionHeader } from "@/components/log/SectionHeader";
import { currentUserId } from "@/lib/auth";
import * as Clipboard from "expo-clipboard";
import { colors, fonts } from "@/constants/theme";
import { daysLeft } from "@/lib/format";
import { usePets } from "@/hooks/usePets";
import {
  fetchPendingInvites,
  resendInvite,
  sendInvite,
} from "@/lib/inviteData";
import { dataVersionStore, selectedPetStore } from "@/lib/store";
import type { Invitation } from "@/types/firestore";

export default function InviteScreen() {
  const [pending, setPending] = useState<Invitation[]>([]);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [resent, setResent] = useState<string[]>([]);

  const dataVersion = dataVersionStore.useValue();
  const { pets, pet } = usePets();
  const petId = pet?.petId;

  useEffect(() => {
    if (!petId) return;
    (async () => setPending(await fetchPendingInvites(petId)))();
  }, [petId, dataVersion]);

  const selectPet = (id: string) => {
    selectedPetStore.set(id);
    setError(null);
    setSentTo(null);
    setLatestCode(null);
    setResent([]);
  };

  const send = async () => {
    if (!pet || sending) return;
    setSending(true);
    setError(null);
    setSentTo(null);
    const result = await sendInvite(pet.petId, currentUserId(), email);
    setSending(false);
    if (result.ok) {
      setSentTo(email.trim());
      setError(result.shareError ?? null);
      setEmail("");
    } else {
      setError(result.error);
    }
  };

  const resend = async (id: string) => {
    const result = await resendInvite(id);
    setResent((cur) => [...cur, id]);
    if (result.shareError) setError(result.shareError);
  };

  const copyInviteCode = async (invitationId: string) => {
    try {
      await Clipboard.setStringAsync(invitationId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not copy invite code.");
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <HomeHeader
        pet={pet}
        pets={pets}
        onSelectPet={selectPet}
        eyebrow="Invite Family Member"
        compact
        showBack
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.form}>
            <SectionHeader title="Who would you like to invite?" />
            <Text style={styles.label}>Email address</Text>
            <View style={[styles.input, error && styles.inputError]}>
              <Ionicons
                name="mail-outline"
                size={20}
                color={colors.textMuted}
              />
              <TextInput
                value={email}
                onChangeText={(t) => {
                  setEmail(t);
                  setError(null);
                }}
                placeholder="name@example.com"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                returnKeyType="send"
                onSubmitEditing={send}
                style={styles.inputText}
              />
            </View>
            {error ? (
              <Text style={styles.error}>{error}</Text>
            ) : sentTo ? (
              <Text style={styles.success}>Invite code ready for {sentTo}.</Text>
            ) : (
              <Text style={styles.helper}>
                We'll open your device's share sheet with the invite code. Only
                the invited verified email can join. Expires in 7 days.
              </Text>
            )}

            <Pressable
              style={[
                styles.button,
                (!email.trim() || sending) && styles.buttonDisabled,
              ]}
              onPress={send}
              disabled={!email.trim() || sending}
              accessibilityRole="button"
            >
              <Ionicons name="paper-plane-outline" size={20} color="#FFFFFF" />
              <Text style={styles.buttonText}>
                Share {pet?.name ?? "your"}&apos;s family invite code
              </Text>
            </Pressable>
          </View>

          <View>
            <SectionHeader
              title="Pending invitations"
              hint={`${pending.length} pending`}
            />
            <View style={styles.card}>
              {pending.length === 0 && (
                <Text style={styles.empty}>No pending invitations.</Text>
              )}
              {pending.map((inv, i) => {
                const wasResent = resent.includes(inv.invitationId);
                const left = daysLeft(inv.expiryDate.toDate());
                return (
                  <View
                    key={inv.invitationId}
                    style={[
                      styles.row,
                      i < pending.length - 1 && styles.divider,
                    ]}
                  >
                    <View style={styles.mailIcon}>
                      <Ionicons
                        name="mail-outline"
                        size={20}
                        color={colors.primary}
                      />
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.email} numberOfLines={1}>
                        {inv.toEmailAddress}
                      </Text>
                      <Text style={styles.meta}>
                        Sent{" "}
                        {inv.createdAt.toDate().toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}{" "}
                        · expires in {left} {left === 1 ? "day" : "days"}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => void copyInviteCode(inv.invitationId)}
                      accessibilityRole="button"
                      accessibilityLabel={`Copy invite code for ${inv.toEmailAddress}`}
                      hitSlop={8}
                      style={styles.copyIconButton}
                    >
                      <Ionicons
                        name="copy-outline"
                        size={18}
                        color={colors.primary}
                      />
                    </Pressable>
                    <View style={styles.pendingBadge}>
                      <Text style={styles.pendingText}>Pending</Text>
                    </View>
                    <Pressable
                      onPress={() => resend(inv.invitationId)}
                      disabled={wasResent}
                      accessibilityRole="button"
                      accessibilityLabel={`Generate and share a replacement invite code for ${inv.toEmailAddress}`}
                      hitSlop={8}
                    >
                      <Ionicons
                        name="refresh-outline"
                        size={18}
                        color={wasResent ? colors.textMuted : colors.primary}
                      />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: 20, paddingTop: 12, gap: 28, paddingBottom: 40 },
  form: { gap: 8 },
  label: {
    fontSize: 15,
    fontFamily: fonts.subheading,
    color: colors.text,
    marginTop: -4,
  },
  input: {
    height: 56,
    paddingHorizontal: 16,
    gap: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
  },
  inputError: { borderColor: colors.openText },
  inputText: { flex: 1, fontSize: 16, color: colors.text },
  helper: { fontSize: 14, color: colors.textMuted },
  error: { fontSize: 14, color: colors.openText },
  success: {
    fontSize: 14,
    fontFamily: fonts.subheading,
    color: colors.doneText,
  },
  button: {
    marginTop: 12,
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { fontSize: 17, fontFamily: fonts.heading, color: "#FFFFFF" },
  card: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
  },
  empty: { fontSize: 14, color: colors.textMuted, paddingVertical: 16 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 16,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  mailIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  email: { fontSize: 16, fontFamily: fonts.subheading, color: colors.text },
  meta: { fontSize: 13, color: colors.textMuted },
  copyIconButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  pendingBadge: {
    backgroundColor: colors.openBg,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  pendingText: {
    fontSize: 12,
    fontFamily: fonts.subheading,
    color: colors.openText,
  },
});
