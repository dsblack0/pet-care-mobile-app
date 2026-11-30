import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Animated, {
  interpolate,
  Extrapolation,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { LogFeedbackBanner } from "@/components/challenges/LogFeedbackBanner";
import { HomeHeader } from "@/components/home/HomeHeader";
import { LevelRewardCard } from "@/components/home/LevelRewardCard";
import { HALO_SIZE, PetCard } from "@/components/home/PetCard";
import {
  TodayMomentsCard,
  UpcomingCareCard,
} from "@/components/home/TodayCard";
import { WeeklyChallengeCard } from "@/components/home/WeeklyChallengeCard";
import { PetFace } from "@/components/pet/PetFace";
import { colors, fonts } from "@/constants/theme";
import { currentUserId } from "@/lib/auth";
import { useHomeData } from "@/hooks/useHomeData";
import { getCareRows, getMood, getPetLine } from "@/lib/care";
import { checkLevelUp } from "@/lib/levelSeen";

const BOTTOM_SLOP = 24;

/** "Good morning, Vaish!" using the first word of the user's name. */
function greetingFor(name: string | undefined, now = new Date()) {
  const hour = now.getHours();
  const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const first = name?.trim().split(/\s+/)[0];
  return first ? `Good ${part}, ${first}!` : `Good ${part}!`;
}

export default function HomeScreen() {
  const { user, pets, pet, data, loading, error, selectPet } =
    useHomeData(currentUserId());

  const scrollY = useSharedValue(0);
  const atBottom = useSharedValue(0);
  const heroBottom = useSharedValue(400);

  // Whether the pet leveled up since this phone last showed Home for it.
  const petId = pet?.petId;
  const petLevel = pet?.level;
  const [levelUp, setLevelUp] = useState<{ petId: string; up: boolean } | null>(
    null,
  );
  useEffect(() => {
    if (!petId || petLevel === undefined) return;
    let cancelled = false;
    void checkLevelUp(petId, petLevel).then((up) => {
      if (!cancelled) setLevelUp({ petId, up });
    });
    return () => {
      cancelled = true;
    };
  }, [petId, petLevel]);

  // The scroll view remounts after a pet switch, so start the face from the top again.
  useEffect(() => {
    if (loading) {
      scrollY.set(0);
      atBottom.set(0);
    }
  }, [loading, scrollY, atBottom]);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
    const distanceToEnd =
      e.contentSize.height - e.layoutMeasurement.height - e.contentOffset.y;
    atBottom.set(distanceToEnd < BOTTOM_SLOP ? 1 : 0);
  });

  // The small face in the header fades in once the big one scrolls out of view.
  const miniFaceStyle = useAnimatedStyle(() => {
    const t = interpolate(
      scrollY.get(),
      [heroBottom.get() - 80, heroBottom.get() - 20],
      [0, 1],
      Extrapolation.CLAMP,
    );
    return { opacity: t, width: 40 * t, overflow: "hidden" };
  });

  const careRows = data
    ? getCareRows(data.schedules, data.memories, data.usersById)
    : [];
  const mood = getMood(careRows);
  const petLine =
    pet && data
      ? getPetLine(careRows, {
          memories: data.memories,
          challengeRemaining: data.challenge
            ? data.challenge.goal - data.challenge.progress
            : undefined,
          challengeActivity: data.challenge?.activityTypes[0],
          pointsToReward: data.nextReward
            ? data.nextReward.pointRequirement - pet.totalPoints
            : undefined,
          leveledUp: levelUp?.petId === pet.petId && levelUp.up,
        })
      : null;
  // The bubble's button opens Log with the activity the pet asked for.
  const petAction = petLine?.action
    ? {
        label: petLine.action.label,
        onPress: () =>
          router.navigate({
            pathname: "/log",
            params: petLine.action?.activity
              ? { activity: petLine.action.activity, t: String(Date.now()) }
              : {},
          }),
      }
    : undefined;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <HomeHeader
        pet={pet}
        pets={pets}
        onSelectPet={selectPet}
        switchPet
        showProfile
        leading={
          pet && (
            <Animated.View style={miniFaceStyle}>
              <PetFace
                species={pet.species}
                mood={mood}
                size={40}
                scrollY={scrollY}
                atBottom={atBottom}
                tappable={false}
              />
            </Animated.View>
          )
        }
      />

      <View style={styles.banner}>
        <LogFeedbackBanner />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.error}>{error}</Text>
        </View>
      ) : (
        <Animated.ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {user && (
            <Text style={styles.greeting}>{greetingFor(user.name)}</Text>
          )}

          {pet && data && (
            <>
              {/* The header's mini face fades in once the big face scrolls out of view. */}
              <View
                onLayout={(e) =>
                  heroBottom.set(e.nativeEvent.layout.y + HALO_SIZE)
                }
              >
                <PetCard
                  pet={pet}
                  mood={mood}
                  line={petLine?.text ?? ""}
                  action={petAction}
                  scrollY={scrollY}
                  atBottom={atBottom}
                />
              </View>
              <LevelRewardCard
                pet={pet}
                level={data.level}
                levelStart={data.levelStart}
                nextReward={data.nextReward}
              />
              {data.challenge && (
                <WeeklyChallengeCard challenge={data.challenge} />
              )}
              <UpcomingCareCard
                schedules={data.schedules}
                memories={data.memories}
                usersById={data.usersById}
              />
              <TodayMomentsCard pet={pet} memories={data.memories} />
            </>
          )}
        </Animated.ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  banner: { paddingHorizontal: 20 },
  scroll: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingTop: 8, gap: 26, paddingBottom: 40 },
  greeting: { fontSize: 22, fontFamily: fonts.heading, color: colors.text },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  error: { color: colors.openText, padding: 20, textAlign: "center" },
});
