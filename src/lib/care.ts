import { toDate } from "@/lib/homeData";
import { formatScheduledTime, formatTime, isSameDay } from "@/lib/format";
import type { CareSchedule, Memory, User } from "@/types/firestore";

export type CareStatus = "Done" | "Open" | "Later";

export type CareRow = {
  schedule: CareSchedule;
  status: CareStatus;
  subtitle: string;
  doneBy?: string; // name of whoever logged it, when Done
};

// How the pet feels about today's care. Drives the animated face.
export type PetMood = "happy" | "waiting" | "calm";

export function partOfDay(hour: number): string {
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}

export function getCareRows(
  schedules: CareSchedule[],
  memories: Memory[],
  usersById: Record<string, User>,
  now = new Date(),
): CareRow[] {
  const todays = memories.filter((m) => isSameDay(toDate(m.occurredAt), now));

  return schedules.map((s) => {
    const done = todays.find((m) => m.careScheduleId?.id === s.careScheduleId);

    if (done) {
      const doneBy = usersById[done.createdBy.id]?.name ?? "someone";
      return {
        schedule: s,
        status: "Done",
        subtitle: `${formatTime(toDate(done.occurredAt))} · by ${doneBy}`,
        doneBy,
      };
    }
    // No set time: due sometime today, never overdue.
    if (!s.scheduledTime) {
      return { schedule: s, status: "Later", subtitle: "Anytime today" };
    }
    const [h, min] = s.scheduledTime.split(":").map(Number);
    const due = new Date(now);
    due.setHours(h, min, 0, 0);
    if (now >= due) {
      return {
        schedule: s,
        status: "Open",
        subtitle: `${partOfDay(h)} ${s.activityType.toLowerCase()} still needed`,
      };
    }
    return {
      schedule: s,
      status: "Later",
      subtitle: `Due at ${formatScheduledTime(s.scheduledTime)}`,
    };
  });
}

// waiting: something is overdue. happy: everything due so far is done. calm: nothing due yet.
export function getMood(rows: CareRow[]): PetMood {
  if (rows.some((r) => r.status === "Open")) return "waiting";
  if (rows.some((r) => r.status === "Done")) return "happy";
  return "calm";
}

// What the pet "says" under its face, in its own voice.
const MY_THING: Record<string, string> = {
  Feed: "my food",
  Walk: "my walk",
  Medication: "my medicine",
  Play: "playtime",
  Groom: "my brushing",
  Train: "training",
};

/** What else the pet can talk about besides today's care. */
export type PetLineContext = {
  memories: Memory[]; // newest first
  /** Goal minus progress of the week's challenge, if one is in progress. */
  challengeRemaining?: number;
  /** The activity that week's challenge counts. */
  challengeActivity?: string;
  /** Points until the next reward, if there is one. */
  pointsToReward?: number;
  /** True the first time Home is opened after the pet levels up. */
  leveledUp?: boolean;
  now?: Date;
};

/** What the pet says, and optionally an activity it asks for (opens Log with it picked). */
export type PetLine = {
  text: string;
  action?: { label: string; activity?: string };
};

/** Within this many points of a reward, the pet says it's almost here. */
const NEAR_REWARD_POINTS = 50;

/** The bubble's button, in the pet's voice. */
const ASK_FOR: Record<string, string> = {
  Feed: "Feed me",
  Walk: "Take me for a walk",
  Medication: "Give me my medicine",
  Play: "Play with me",
  Groom: "Brush me",
  Train: "Practice tricks with me",
};

const ask = (activity: string) => ({
  label: ASK_FOR[activity] ?? "Spend time with me",
  activity,
});

export function getPetLine(rows: CareRow[], ctx: PetLineContext): PetLine {
  const now = ctx.now ?? new Date();
  const open = rows.find((r) => r.status === "Open");

  // A level-up is shown once, right after it happens.
  if (ctx.leveledUp) return { text: "Look how much we've grown!" };

  // Care that's overdue comes next, since it matters most.
  if (open)
    return {
      text: `I'm still waiting on ${MY_THING[open.schedule.activityType] ?? open.schedule.activityType.toLowerCase()}...`,
      action: ask(open.schedule.activityType),
    };

  // Then the family's progress: a goal or reward that's nearly reached.
  if (ctx.challengeRemaining === 1)
    return {
      text: "One more activity. We can do it!",
      action: ctx.challengeActivity ? ask(ctx.challengeActivity) : undefined,
    };
  if (
    ctx.pointsToReward !== undefined &&
    ctx.pointsToReward > 0 &&
    ctx.pointsToReward <= NEAR_REWARD_POINTS
  )
    return {
      text: "We're almost at our next reward!",
      action: { label: "Spend time with me" },
    };

  // Anything logged today, scheduled or not.
  if (ctx.memories.some((m) => isSameDay(toDate(m.occurredAt), now)))
    return { text: "I had so much fun today!" };

  return { text: "I'd love some playtime!", action: ask("Play") };
}
