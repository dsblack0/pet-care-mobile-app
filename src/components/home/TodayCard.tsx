import { currentUserId } from "@/lib/auth";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Link, router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { ActivityIcon } from "@/components/home/ActivityIcon";
import { MemoryPhoto } from "@/components/memories/MemoryPhoto";
import { colors, fonts } from "@/constants/theme";
import { getCareRows, partOfDay } from "@/lib/care";
import { formatTime, isSameDay } from "@/lib/format";
import { toDate } from "@/lib/homeData";
import { memoryActivityName } from "@/lib/memoryActivityName";
import type { CareSchedule, Memory, Pet, User } from "@/types/firestore";

const TILE = 124;

/** How a scheduled care task reads in a title, e.g. "Evening feeding". */
const CARE_NOUN: Record<string, string> = {
  Feed: "feeding",
  Walk: "walk",
  Medication: "medication",
  Play: "playtime",
  Groom: "grooming",
  Train: "training",
};

function careTitle(s: CareSchedule): string {
  const noun = CARE_NOUN[s.activityType] ?? s.activityType.toLowerCase();
  if (!s.scheduledTime) return noun.charAt(0).toUpperCase() + noun.slice(1);
  const hour = Number(s.scheduledTime.split(":")[0]);
  return `${partOfDay(hour)} ${noun}`;
}

type CareProps = {
  schedules: CareSchedule[];
  memories: Memory[];
  usersById: Record<string, User>;
};

/** Scheduled care that hasn't been logged yet today. Hidden when nothing is scheduled. */
export function UpcomingCareCard({ schedules, memories, usersById }: CareProps) {
  const rows=getCareRows(schedules,memories,usersById);
  const done=rows.filter(r=>r.status==="Done").length;
  return <View style={styles.section}><View style={styles.headerRow}><Text style={styles.heading}>Daily Care</Text><Link href="/family/care-plan" style={styles.viewAll}>View plan ›</Link></View>
  <Text style={styles.count}>{rows.length?`${done} of ${rows.length} completed`:"No care tasks planned today"}</Text>
  {rows.map(row=>{const s=row.schedule,allowed=!s.assignedTo||s.assignedTo===currentUserId();return <Pressable key={s.careScheduleId} disabled={row.status==="Done"||!allowed} style={[styles.card,styles.careRow]} onPress={()=>router.navigate({pathname:"/log",params:{activity:s.activityType,careTaskId:s.careScheduleId,t:String(Date.now())}})}><ActivityIcon activityType={s.activityType}/><View style={styles.careText}><Text style={styles.careTitle}>{s.name??careTitle(s)}</Text><Text style={styles.careSubtitle}>{row.status==="Done"?row.subtitle:`${s.scheduledTime??"Anytime"} · ${!s.assignedTo?"Anyone can do":allowed?"You":usersById[s.assignedTo]?.name??"Family member"}`}</Text></View>{row.status==="Done"?<Text style={styles.viewAll}>✓</Text>:allowed?<View style={styles.careLog}><Text style={styles.careLogText}>Log</Text></View>:null}</Pressable>;})}
  {rows.length>0&&done===rows.length&&<Text style={styles.doneText}>Today's care is complete!</Text>}</View>;
}

type MomentsProps = {
  pet: Pet;
  memories: Memory[]; // newest first
};

/** Today's logs as a carousel, or an invitation to make one. */
export function TodayMomentsCard({ pet, memories }: MomentsProps) {
  const now = new Date();
  // Oldest first so the carousel reads in order through the day.
  const todays = memories
    .filter((m) => isSameDay(toDate(m.occurredAt), now))
    .reverse();
  const points = (m: Memory) => (m.basePoints ?? 0) + (m.bonusPoints ?? 0);
  const earned = todays.reduce((sum, m) => sum + points(m), 0);

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Today with {pet.name}</Text>
        <Link href="/memories" style={styles.viewAll}>
          View all
        </Link>
      </View>

      {todays.length === 0 ? (
        <View style={[styles.card, styles.emptyCard]}>
          <Ionicons name="camera-outline" size={28} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>Make a memory with {pet.name}</Text>
          <Text style={styles.emptyText}>Little moments together add up.</Text>
          <Pressable
            style={styles.emptyLink}
            onPress={() => router.navigate("/log")}
            accessibilityRole="button"
          >
            <Ionicons name="add" size={18} color={colors.primary} />
            <Text style={styles.emptyLinkText}>Log an activity</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.summaryRow}>
            <Text style={styles.count}>
              {todays.length} {todays.length === 1 ? "moment" : "moments"} today
            </Text>
            {earned > 0 && (
              <Text style={styles.earned}>+{earned} pts earned</Text>
            )}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.carousel}
            contentContainerStyle={styles.carouselContent}
          >
            {todays.map((m) => (
              <Link
                key={m.memoryId}
                href={{
                  pathname: "/memories/[memoryId]",
                  params: { memoryId: m.memoryId },
                }}
                asChild
              >
                <Pressable style={styles.tile} accessibilityRole="button">
                  <MemoryPhoto memory={m} pet={pet} style={styles.tilePhoto} />
                  <Text style={styles.tileTitle} numberOfLines={1}>
                    {memoryActivityName(m)}
                  </Text>
                  <Text style={styles.tileMeta} numberOfLines={1}>
                    {formatTime(toDate(m.occurredAt))}
                    {points(m) > 0 ? ` · +${points(m)} pts` : ""}
                  </Text>
                </Pressable>
              </Link>
            ))}
          </ScrollView>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  careLog: {padding:10,borderRadius:12,backgroundColor:colors.primary},
  careLogText: {fontFamily:fonts.subheading,color:"white"},
  section: { gap: 12 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heading: { fontSize: 22, fontFamily: fonts.heading, color: colors.text },
  count: { fontSize: 15, color: colors.textMuted },
  viewAll: { fontSize: 15, fontFamily: fonts.subheading, color: colors.primary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.7 },
  list: { gap: 10 },
  careRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  careText: { flex: 1, gap: 2 },
  careTitle: { fontSize: 17, fontFamily: fonts.subheading, color: colors.text },
  careSubtitle: { fontSize: 14, color: colors.textMuted },
  overdue: { color: colors.openText },
  doneCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  doneText: { fontSize: 15, color: colors.text },
  emptyCard: {
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 22,
  },
  emptyTitle: {
    marginTop: 4,
    fontSize: 17,
    fontFamily: fonts.heading,
    color: colors.text,
    textAlign: "center",
  },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: "center" },
  emptyLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
    paddingVertical: 4,
  },
  emptyLinkText: {
    fontSize: 15,
    fontFamily: fonts.subheading,
    color: colors.primary,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  earned: {
    fontSize: 15,
    fontFamily: fonts.subheading,
    color: colors.butterText,
  },
  // The carousel runs edge to edge, past the screen's 20pt padding.
  carousel: { marginHorizontal: -20 },
  carouselContent: { paddingHorizontal: 20, gap: 10 },
  tile: {
    width: TILE + 16,
    padding: 8,
    gap: 2,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  tilePhoto: { width: TILE, height: TILE, borderRadius: 12 },
  tileTitle: {
    marginTop: 6,
    fontSize: 15,
    fontFamily: fonts.subheading,
    color: colors.text,
  },
  tileMeta: { fontSize: 13, color: colors.textMuted },
});
