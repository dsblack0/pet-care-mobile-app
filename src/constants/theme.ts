export const colors = {
  // Cream and warm neutrals
  background: "#FCFAF6",
  surface: "#FFFFFF",
  border: "#E8E2D8",
  text: "#1E2B26",
  textMuted: "#66756E",

  // Deep green is reserved for actions and selection
  primary: "#12463A",
  primarySoft: "#E3EFE9",
  track: "#E6ECE8",

  // Sage and honey are fills only; they are too light for text on white
  sage: "#89BBA4",
  honey: "#E2BD7B",

  // Warm accents, each with a text color that reads on it
  peach: "#F6E3CF",
  peachText: "#8F4C24",
  butter: "#F6E9CF",
  butterText: "#7A5418",
  mint: "#DCEBE3",
  mintText: "#2F6B57",

  challengeOuter: "#F6E9CF",

  // Completed uses honey so it doesn't look like a green action
  doneBg: "#F6E9CF",
  doneText: "#7A5418",
  openBg: "#FDEBD8",
  openText: "#C06A1F",
  laterBg: "#E3EFE9",
  laterText: "#2F6B57",
};

export const fonts = {
  heading: "Nunito_800ExtraBold",
  subheading: "Nunito_700Bold",
};

export const activityTint: Record<string, { bg: string; fg: string }> = {
  Feed: { bg: "#F6E9CF", fg: "#7A5418" },
  Walk: { bg: "#F6E3CF", fg: "#8F4C24" },
  Medication: { bg: "#ECE3EE", fg: "#6E4E78" },
  Play: { bg: "#E1EEE7", fg: "#2F6B57" },
  Train: { bg: "#E0E9EE", fg: "#3E6478" },
  Groom: { bg: "#F3E1E3", fg: "#9A4F5C" },
  Photo: { bg: "#EFE9DF", fg: "#6B5D4A" },
  Other: { bg: "#E6ECE8", fg: "#66756E" },
};
