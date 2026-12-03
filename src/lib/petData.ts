// Creating a pet in Firestore. Built with the team's models/pets and models/userPets.
import {
  collection,
  doc,
  getDoc,
  increment,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";

import type { StagedUserProfile } from "@/lib/signUpData";
import { uploadImage } from "@/lib/storage";
import { dataVersionStore, selectedPetStore } from "@/lib/store";
import type { Pet } from "@/types/firestore";
import { db } from "../../firebaseConfig";
import { getUserReference } from "../../firebaseServices/userPetsService";
import { createPet } from "../../models/pets";
import { createUser } from "../../models/users";
import { createUserPet } from "../../models/userPets";

export type NewPetInput = {
  name: string;
  species: string;
  gender: "Male" | "Female";
  age: number;
  breed: string | null;
  /** YYYY-MM-DD */
  birthday: string | null;
  weight: number | null;
  /** Local image from the picker. Uploaded to Storage; only its path is saved. */
  localPhotoUri: string | null;
};

/** Create the pet, make the creator its owner, and switch the app to it. */
export async function addPet(
  ownerId: string,
  input: NewPetInput,
  stagedUserProfile?: StagedUserProfile,
): Promise<Pet> {
  const petRef = doc(collection(db, "pets"));
  const petId = petRef.id;
  const membershipRef = doc(collection(db, "userPets"));
  const ownerRef = getUserReference(ownerId);
  const existingOwner = stagedUserProfile ? await getDoc(ownerRef) : null;

  const [photoPath, profilePhotoPath] = await Promise.all([
    input.localPhotoUri
      ? uploadImage(input.localPhotoUri, `pets/${petId}.jpg`)
      : Promise.resolve(null),
    stagedUserProfile?.profilePhotoUri
      ? uploadImage(stagedUserProfile.profilePhotoUri, `users/${ownerId}.jpg`)
      : Promise.resolve(null),
  ]);

  const newPet = createPet(
    input.name,
    input.species,
    input.gender,
    input.age,
    input.breed,
    input.birthday,
    photoPath,
    input.weight,
  );
  // setDoc (not savePet's addDoc) so the document uses the id the photo is named after.
  const batch = writeBatch(db);
  batch.set(petRef, {
    ...newPet,
    createdBy: ownerId,
    ownerMembershipId: membershipRef.id,
  });
  batch.set(
    membershipRef,
    createUserPet(getUserReference(ownerId), petRef, "owner"),
  );
  if (stagedUserProfile) {
    const profileUpdates = {
      name: stagedUserProfile.name,
      email: stagedUserProfile.email,
      ageRange: stagedUserProfile.ageRange,
      interests: stagedUserProfile.interests,
      ...(profilePhotoPath ? { profilePhotoPath } : {}),
    };
    if (existingOwner?.exists()) {
      batch.update(ownerRef, {
        ...profileUpdates,
        numberOfPets: increment(1),
      });
    } else {
      batch.set(ownerRef, {
        ...createUser(
          stagedUserProfile.name,
          stagedUserProfile.email,
          { email: true, text: false, push: true },
          profilePhotoPath,
        ),
        ageRange: stagedUserProfile.ageRange,
        interests: stagedUserProfile.interests,
        numberOfPets: 1,
      });
    }
  } else {
    batch.update(ownerRef, { numberOfPets: increment(1) });
  }
  await batch.commit();
  const pet: Pet = { petId, ...newPet };

  selectedPetStore.set(petId);
  dataVersionStore.set(dataVersionStore.get() + 1);
  return pet;
}

/** Save a staged user profile for a new member joining an existing pet family. */
export async function saveStagedUserProfile(
  userId: string,
  profile: StagedUserProfile,
): Promise<void> {
  const userRef = getUserReference(userId);
  const existingUser = await getDoc(userRef);
  const profilePhotoPath = profile.profilePhotoUri
    ? await uploadImage(profile.profilePhotoUri, `users/${userId}.jpg`)
    : null;

  if (existingUser.exists()) {
    await updateDoc(userRef, {
      name: profile.name,
      email: profile.email,
      ageRange: profile.ageRange,
      interests: profile.interests,
      ...(profilePhotoPath ? { profilePhotoPath } : {}),
    });
  } else {
    await setDoc(userRef, {
      ...createUser(
        profile.name,
        profile.email,
        { email: true, text: false, push: true },
        profilePhotoPath,
      ),
      ageRange: profile.ageRange,
      interests: profile.interests,
    });
  }
  dataVersionStore.set(dataVersionStore.get() + 1);
}

/** Update a staged pet profile after it has already been created. */
export async function editPet(
  petId: string,
  input: NewPetInput,
): Promise<void> {
  const photoPath = input.localPhotoUri
    ? await uploadImage(input.localPhotoUri, `pets/${petId}.jpg`)
    : null;

  await updateDoc(doc(db, "pets", petId), {
    name: input.name,
    species: input.species,
    gender: input.gender,
    age: input.age,
    breed: input.breed,
    birthday: input.birthday,
    weight: input.weight,
    petPhotoPath: photoPath,
  });
  dataVersionStore.set(dataVersionStore.get() + 1);
}
