import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { HomeHeader } from "@/components/home/HomeHeader";
import { SectionHeader } from "@/components/log/SectionHeader";
import { colors, fonts } from "@/constants/theme";
import { usePets } from "@/hooks/usePets";
import { selectedPetStore } from "@/lib/store";

const steps = (petName: string) => [
  {
    title: `Choose ${petName}`,
    body: "Use the pet name in the header to switch pets.",
  },
  { title: "Log daily care", body: "Add walks, meals, play, and medication." },
  { title: "Complete challenges", body: "Work together and earn Points." },
  { title: "Save memories", body: "Turn family activities into stories." },
];

const faqGroups = [
  {
    "title": "Logging Memories",
    "icon": "camera-outline",
    "questions": [
      {
        "q": "How do I log a memory?",
        "a": "Select Log from the navigation bar, choose an activity, enter its details, and save your memory. You can also include a photo, notes and participating family members."
      },
      {
        "q": "Can I log a memory from an earlier date?",
        "a": "Yes! Select the date and time when the activity took place before saving your memory."
      },
      {
        "q": "Do I need to include a photo with every memory?",
        "a": "No. Photos are optional, but adding them is a great way to capture special moments with your pet."
      },
      {
        "q": "How do I log an activity with another family member?",
        "a": "Select the family members who participated in the activity when logging your memory. Shared activities may also contribute towards Together Bonuses and family challenges."
      },
      {
        "q": "Can I edit or delete a memory?",
        "a": "Open the memory from the Memories page to access its editing and deletion options. Changes to memories may also affect associated challenge progress, completed care tasks and points."
      },
      {
        "q": "How do I record a walk?",
        "a": "Select Walk when logging a memory and use the walk recording feature to track your route. Make sure location permissions are enabled on your device."
      },
      {
        "q": "Why isn't walk tracking working?",
        "a": "Walk tracking requires location permissions and a compatible version of Pawmily. If you are testing the app through Expo Go, use a development build to access the full walk tracking functionality."
      },
      {
        "q": "Why does the Log page show challenge and task progress?",
        "a": "This preview shows how your memory may contribute towards active challenges and scheduled care tasks based on the information you enter. Progress is officially updated when you save the memory."
      }
    ]
  },
  {
    "title": "Challenges",
    "icon": "trophy-outline",
    "questions": [
      {
        "q": "What are challenges?",
        "a": "Challenges encourage you and your family to participate in activities that support your pet's care and well-being. Completing challenges helps your pet earn points and progress."
      },
      {
        "q": "How do I complete a challenge?",
        "a": "Log memories that match the challenge's activity, participation and other requirements. Eligible memories automatically contribute towards challenge progress."
      },
      {
        "q": "Do I need to select a challenge when logging a memory?",
        "a": "No. Pawmily automatically checks whether your memory meets the requirements of active challenges."
      },
      {
        "q": "Can one memory contribute towards multiple challenges?",
        "a": "Yes. A memory can contribute towards multiple active challenges when it meets their individual requirements."
      },
      {
        "q": "What is the difference between individual and family challenges?",
        "a": "Individual challenges focus on activities completed by a particular family member, while family challenges encourage multiple family members to contribute towards a shared goal."
      },
      {
        "q": "What is a Together Bonus?",
        "a": "Together Bonuses reward family members for participating in eligible activities together. Include everyone who participated when logging your memory."
      },
      {
        "q": "How do I change my family's challenge preferences?",
        "a": "Open the Family page and access the challenge preferences section. You can customize the types of activities and participating family members used for future challenges."
      },
      {
        "q": "How often are new challenges generated?",
        "a": "Pawmily offers weekly challenges to encourage regular pet care and family participation."
      },
      {
        "q": "What happens if I don't finish a challenge?",
        "a": "You will not receive the completion reward for that challenge, but your logged memories will remain saved."
      },
      {
        "q": "What happens if I edit or delete a memory that contributed to a challenge?",
        "a": "Challenge progress and associated rewards are recalculated to reflect the updated memories. A previously completed challenge may become incomplete."
      },
      {
        "q": "How does my pet earn points and level up?",
        "a": "Your pet earns points through eligible activities, completed challenges and bonuses. As your pet accumulates points, it progresses through different levels."
      },
      {
        "q": "Where can I view my pet's rewards?",
        "a": "Select the Rewards icon in the app header to view your pet's progression and available rewards."
      }
    ]
  },
  {
    "title": "Daily Tasks",
    "icon": "calendar-outline",
    "questions": [
      {
        "q": "What is the Care Plan?",
        "a": "The Care Plan is a shared schedule that helps your family organize your pet's daily care activities, assign responsibilities and build consistent routines."
      },
      {
        "q": "How do I view today's tasks?",
        "a": "You can view today's scheduled care tasks on the Home page or open the Care Plan to view the full weekly schedule."
      },
      {
        "q": "How do I add a care task?",
        "a": "Open the Care Plan and select Add. Enter the task's activity, name, scheduled date and any optional details."
      },
      {
        "q": "Can I create recurring tasks?",
        "a": "Yes! When creating a task, you can choose a recurrence option so you don't need to manually schedule the same activity every time."
      },
      {
        "q": "Can I assign a task to a specific family member?",
        "a": "Yes. You can assign a task to a family member or select Anyone can do to allow any eligible family member to complete it."
      },
      {
        "q": "How do I complete a care task?",
        "a": "Select the scheduled task and log a memory for the activity. Once the eligible memory is saved, the task will be marked as completed."
      },
      {
        "q": "Can I complete a task before or after its scheduled time?",
        "a": "Yes! The scheduled time is provided for reference only. You can complete the task at any time on its scheduled date."
      },
      {
        "q": "Can someone else complete a task assigned to me?",
        "a": "Only the assigned family member can complete an assigned task. Tasks marked Anyone can do may be completed by any eligible family member."
      },
      {
        "q": "Can a care task also contribute towards a challenge?",
        "a": "Yes. The memory used to complete a care task can also contribute towards eligible challenges and Together Bonuses."
      },
      {
        "q": "Can I edit or remove a scheduled task?",
        "a": "Yes. Tasks scheduled for today or a future date can be edited or removed, regardless of their scheduled time. Tasks from previous dates cannot be edited or removed."
      },
      {
        "q": "Can I edit just one occurrence of a recurring task?",
        "a": "Yes. When editing or removing a recurring task, you can choose whether the change applies to that occurrence, the remainder of the week or future occurrences."
      },
      {
        "q": "What is the weekly Care Plan bonus?",
        "a": "Your pet can earn an additional five points when your family completes all scheduled care tasks on at least five days within the same week."
      },
      {
        "q": "Do the five completed days need to be consecutive?",
        "a": "No. Any five qualifying days within the same Sunday-to-Saturday week count towards the bonus."
      },
      {
        "q": "Does a day with no scheduled tasks count towards the weekly bonus?",
        "a": "No. A day must have at least one scheduled task, and all scheduled tasks for that day must be completed."
      },
      {
        "q": "When are weekly Care Plan bonus points awarded?",
        "a": "The bonus becomes eligible after the week ends on Saturday. Pawmily checks and awards eligible bonus points when the app is subsequently opened or resumed."
      },
      {
        "q": "What happens if I delete a memory that completed a care task?",
        "a": "The associated task completion and any affected weekly bonus points are recalculated."
      },
      {
        "q": "What happens to assigned tasks when a family member leaves?",
        "a": "Past care records are preserved. Their future assigned tasks become available for other family members to complete."
      }
    ]
  },
  {
    "title": "Pet/Family Management",
    "icon": "paw-outline",
    "questions": [
      {
        "q": "How do I add another pet?",
        "a": "Open your user profile or tap your current pet's name to open the pet switcher. Select Join or Add a Pet, then choose Add my pet."
      },
      {
        "q": "How do I switch between pets?",
        "a": "Tap your current pet's name to open the pet switcher and select the pet you want to view. Each pet has its own memories, challenges, Care Plan and progression."
      },
      {
        "q": "How do I edit my pet's information or profile picture?",
        "a": "Open the Family page and select Edit in your pet's details section. Authorized family members can update the pet's information and profile picture."
      },
      {
        "q": "How do I invite someone to my pet's family?",
        "a": "Open the Family page and use the invitation feature to invite another family member. They can join using the invitation code you share with them."
      },
      {
        "q": "How do I join an existing pet family?",
        "a": "Select Join or Add a Pet from your profile or pet switcher, choose the option to join your family's pet, and enter your invitation code. The invitation must match your account's email address."
      },
      {
        "q": "Can I belong to multiple pet families?",
        "a": "Yes! You can create your own pet families and join existing ones using invitation codes."
      },
      {
        "q": "How do I remind another family member to care for our pet?",
        "a": "Use the Nudge feature on the Family page to send a reminder to another family member."
      },
      {
        "q": "Why isn't my family member receiving nudge notifications?",
        "a": "Make sure they have enabled notifications in their device settings. Receiving nudge push notifications is currently supported only on Android. We recommend disabling push notifications on Apple devices."
      },
      {
        "q": "How do I leave a pet family?",
        "a": "Open the Family page and use the option to leave the family. Memories you previously contributed will remain available to the other family members."
      },
      {
        "q": "How do I remove someone from my pet's family?",
        "a": "The pet family owner can remove members through the Family page. Their previously contributed memories will remain part of the pet's history."
      },
      {
        "q": "What happens if I delete my pet's family?",
        "a": "Deleting a pet family permanently removes its associated family data, including memories, challenges and care plans. This action cannot be undone."
      }
    ]
  },
  {
    "title": "Account Management",
    "icon": "person-circle-outline",
    "questions": [
      {
        "q": "How do I update my profile information?",
        "a": "Open your user profile to access your personal information and account preferences."
      },
      {
        "q": "How do I change my password?",
        "a": "Open your user profile and select Change Password. Enter your current password, your new password and confirm your new password before saving."
      },
      {
        "q": "What are the password requirements?",
        "a": "Your password must contain at least six characters. We recommend using a strong, unique password to keep your account secure."
      },
      {
        "q": "How do I enable or disable notifications?",
        "a": "You can manage notification permissions through your device's settings. Receiving nudge push notifications is currently supported only on Android."
      },
      {
        "q": "How do I sign out?",
        "a": "Open your user profile and select Sign Out. Your account and pet family information will remain saved."
      },
      {
        "q": "Can I use the same account on multiple devices?",
        "a": "Yes! Sign in using the same email address and password to access your pet families and saved information on another compatible device."
      },
      {
        "q": "How do I delete my account?",
        "a": "Open your user profile and select Delete Account. You will need to confirm your password before permanently deleting your account."
      },
      {
        "q": "What happens to my memories when I delete my account?",
        "a": "Memories you contributed to other pet families will be deleted, and affected progression will be recalculated. Any pet families you own will also be deleted."
      },
      {
        "q": "What is the difference between leaving a pet family and deleting my account?",
        "a": "Leaving a pet family only removes your membership in that family and preserves your contributed memories. Deleting your account permanently removes your account, contributed memories and any pet families you own."
      }
    ]
  }
] as const;

export default function TutorialsScreen() {
  const [openGroup, setOpenGroup] = useState<number | null>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const { pets, pet } = usePets();
  const petName = pet?.name ?? "your pet";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <HomeHeader
        pet={pet}
        pets={pets}
        onSelectPet={(id) => selectedPetStore.set(id)}
        eyebrow="Help Center"
        title="Tutorials & FAQs"
        compact
        showBack
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.intro}>
          A quick guide to caring for {petName}, sharing activities, and saving
          your favorite moments.
        </Text>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Quick-start tutorial</Text>
            <Text style={styles.link}>4 steps</Text>
          </View>
          {steps(petName).map((s, i) => (
            <View key={s.title} style={styles.step}>
              <View style={styles.stepNum}>
                <Text style={styles.stepNumText}>{i + 1}</Text>
              </View>
              <View style={styles.stepText}>
                <Text style={styles.stepTitle}>{s.title}</Text>
                <Text style={styles.stepBody}>{s.body}</Text>
              </View>
            </View>
          ))}
        </View>

        <View>
          <SectionHeader title="Frequently asked questions" />
          <View style={styles.faqGroups}>
            {faqGroups.map((group, groupIndex) => {
              const expanded = openGroup === groupIndex;
              return (
                <View key={group.title} style={[styles.card, styles.faqCard]}>
                  <Pressable
                    style={styles.faqRow}
                    onPress={() => {
                      setOpenGroup(expanded ? null : groupIndex);
                      setOpenIndex(null);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                  >
                    <View style={styles.stepNum}>
                      <Ionicons name={group.icon} size={22} color={colors.primary} />
                    </View>
                    <View style={styles.stepText}>
                      <Text style={styles.stepTitle}>{group.title}</Text>
                      <Text style={styles.stepBody}>{group.questions.length} questions</Text>
                    </View>
                    <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={20} color={colors.primary} />
                  </Pressable>
                  {expanded && group.questions.map((f, i) => {
                    const open = openIndex === i;
                    return (
                      <View key={f.q} style={styles.divider}>
                        <Pressable
                          style={styles.faqRow}
                          onPress={() => setOpenIndex(open ? null : i)}
                          accessibilityRole="button"
                          accessibilityState={{ expanded: open }}
                        >
                          <Text style={styles.faqQ}>{f.q}</Text>
                          <Ionicons name={open ? "remove" : "add"} size={20} color={colors.primary} />
                        </Pressable>
                        {open && <Text style={styles.faqA}>{f.a}</Text>}
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingTop: 12, gap: 24, paddingBottom: 40 },
  intro: { fontSize: 16, lineHeight: 23, color: colors.textMuted },
  card: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 18,
    gap: 16,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  cardTitle: { fontSize: 19, fontFamily: fonts.heading, color: colors.text },
  link: { fontSize: 14, fontFamily: fonts.subheading, color: colors.primary },
  step: { flexDirection: "row", alignItems: "center", gap: 14 },
  stepNum: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.peach,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: { fontSize: 16, fontFamily: fonts.heading, color: colors.peachText },
  stepText: { flex: 1, gap: 2 },
  stepTitle: { fontSize: 16, fontFamily: fonts.subheading, color: colors.text },
  stepBody: { fontSize: 14, color: colors.textMuted },
  faqGroups: { gap: 12 },
  faqCard: { paddingVertical: 4, gap: 0 },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  faqRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 16,
  },
  faqQ: {
    flex: 1,
    fontSize: 16,
    fontFamily: fonts.subheading,
    color: colors.text,
  },
  faqA: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
    paddingBottom: 16,
  },
});
