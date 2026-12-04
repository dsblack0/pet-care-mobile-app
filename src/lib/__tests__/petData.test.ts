import { beforeEach, expect, it, jest } from '@jest/globals';
import { addPet, editPet, saveStagedUserProfile, type NewPetInput } from '@/lib/petData';
import { uploadImage } from '@/lib/storage';
import { dataVersionStore, selectedPetStore } from '@/lib/store';
import { __all, __get, __seed, DocumentReference } from '../../../test/fakeFirestore';
jest.mock('@/lib/storage', () => ({uploadImage: jest.fn()}));
const upload = jest.mocked(uploadImage);
const input: NewPetInput = {name:'Lucy',species:'Dog',gender:'Female',age:4,breed:'Lab',birthday:'2022-01-01',weight:25,localPhotoUri:null};
const profile = {name:'Alex',email:'alex@example.com',age:26,profilePhotoUri:null};
beforeEach(()=>{upload.mockReset(); upload.mockImplementation(async (_uri,path)=>`https://example.com/${path}`);});
it('creates a pet and owner membership for an existing account',async()=>{
 __seed('users','u',{numberOfPets:2}); const version=dataVersionStore.get();
 const pet=await addPet('u',input);
 expect(pet).toMatchObject({name:'Lucy',petPhotoPath:null,numberOfMembers:1,totalPoints:0,level:1});
 const [[id,link]]=__all('userPets');
 expect(link).toMatchObject({userId:new DocumentReference('users','u'),petId:new DocumentReference('pets',pet.petId),role:'owner'});
 expect(__get('pets',pet.petId)).toMatchObject({createdBy:'u',ownerMembershipId:id});
 expect(__get('users','u')?.numberOfPets).toBe(3); expect(selectedPetStore.get()).toBe(pet.petId); expect(dataVersionStore.get()).toBe(version+1); expect(upload).not.toHaveBeenCalled();
});
it('creates a staged account and uploads both images',async()=>{
 const pet=await addPet('u',{...input,localPhotoUri:'file://pet'},{...profile,profilePhotoUri:'file://user'});
 expect(upload).toHaveBeenCalledWith('file://pet',`pets/${pet.petId}.jpg`); expect(upload).toHaveBeenCalledWith('file://user','users/u.jpg');
 expect(__get('users','u')).toMatchObject({name:'Alex',numberOfPets:1,profilePhotoPath:'https://example.com/users/u.jpg',notifications:{email:true,text:false,push:true}});
 expect(pet.petPhotoPath).toBe(`https://example.com/pets/${pet.petId}.jpg`);
});
it('updates a staged existing account without clearing its photo',async()=>{
 __seed('users','u',{numberOfPets:4,profilePhotoPath:'old'}); await addPet('u',input,profile);
 expect(__get('users','u')).toMatchObject({numberOfPets:5,profilePhotoPath:'old',name:'Alex'});
});
it('updates a staged existing account with a new photo',async()=>{
 __seed('users','u',{numberOfPets:1}); await addPet('u',input,{...profile,profilePhotoUri:'file://user'});
 expect(__get('users','u')).toMatchObject({numberOfPets:2,profilePhotoPath:'https://example.com/users/u.jpg'});
});
it('does not write documents when an upload fails',async()=>{
 upload.mockRejectedValueOnce(new Error('offline')); const version=dataVersionStore.get();
 await expect(addPet('u',{...input,localPhotoUri:'file://pet'},profile)).rejects.toThrow('offline');
 expect(__all('pets')).toEqual([]);expect(__all('userPets')).toEqual([]);expect(__all('users')).toEqual([]);expect(dataVersionStore.get()).toBe(version);
});
it('saves a new staged profile without a pet',async()=>{
 await saveStagedUserProfile('u',profile); expect(__get('users','u')).toMatchObject({name:'Alex',age:26,numberOfPets:0,profilePhotoPath:null});
});
it('updates an existing profile and preserves its pet count and photo',async()=>{
 __seed('users','u',{numberOfPets:3,profilePhotoPath:'old'});await saveStagedUserProfile('u',profile);
 expect(__get('users','u')).toMatchObject({numberOfPets:3,profilePhotoPath:'old',email:profile.email});
 await saveStagedUserProfile('u',{...profile,profilePhotoUri:'file://new'});expect(__get('users','u')?.profilePhotoPath).toBe('https://example.com/users/u.jpg');
});
it('edits a pet photo and details without resetting progression',async()=>{
 __seed('pets','p',{totalPoints:90,level:2,numberOfMembers:3});const version=dataVersionStore.get();
 await editPet('p',{...input,localPhotoUri:'file://new'});expect(__get('pets','p')).toMatchObject({name:'Lucy',weight:25,petPhotoPath:'https://example.com/pets/p.jpg',totalPoints:90,level:2,numberOfMembers:3});
 // Saving without picking a new photo keeps the saved one.
 await editPet('p',input);expect(__get('pets','p')?.petPhotoPath).toBe('https://example.com/pets/p.jpg');expect(dataVersionStore.get()).toBe(version+2);
});
it('does not invalidate data when editing a missing pet fails',async()=>{
 const version=dataVersionStore.get();await expect(editPet('missing',input)).rejects.toThrow('No document');expect(dataVersionStore.get()).toBe(version);
});
