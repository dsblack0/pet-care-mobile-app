import { PetAvatar } from "@/components/pet/PetAvatar";
import type { Pet } from "@/types/firestore";

/** Uses the uploaded pet photo, or the matching species face as fallback. */
export function PetMemoryFace({ pet, size = 96 }: { pet: Pet; size?: number }) {
  return <PetAvatar pet={pet} size={size} />;
}
