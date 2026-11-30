import { getPet, getRewards } from "@/lib/db";
export const isCollageReward = (reward: { name: string }) => reward.name.trim().toLowerCase() === "collage couture";
export async function canCreateCollage(petId: string): Promise<boolean> {
  const [pet, rewards] = await Promise.all([getPet(petId), getRewards()]);
  const reward = rewards.find(isCollageReward);
  return !!pet && !!reward && Number.isFinite(reward.pointRequirement) && pet.totalPoints >= reward.pointRequirement;
}
