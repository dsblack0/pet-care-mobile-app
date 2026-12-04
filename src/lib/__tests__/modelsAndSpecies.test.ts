import { expect,it } from '@jest/globals';
import { createPet } from '../../../models/pets';
import { createUser } from '../../../models/users';
import { createUserPet } from '../../../models/userPets';
import { getPetReference,getUserReference,saveUserPet } from '../../../firebaseServices/userPetsService';
import { __get,Timestamp } from '../../../test/fakeFirestore';
import { speciesKey,speciesIconName,activitiesFor,presetTemplates } from '@/constants/species';
it('defaults optional pet fields and initial progression',()=>{
 expect(createPet('Lucy','Dog','Female',4)).toEqual({name:'Lucy',species:'Dog',gender:'Female',age:4,breed:null,birthday:null,petPhotoPath:null,weight:null,numberOfMembers:1,totalPoints:0,level:1});
});
it('preserves explicit pet details',()=>{expect(createPet('Lucy','Dog','Female',4,'Lab','2022-01-01','photo',25)).toMatchObject({breed:'Lab',birthday:'2022-01-01',petPhotoPath:'photo',weight:25});});
it('creates default and explicit user profiles',()=>{
 const notifications={email:true,text:false,push:true};
 expect(createUser('Alex','a@example.com',notifications)).toMatchObject({age:null,gender:null,profilePhotoPath:null,numberOfPets:0,notifications,joinedAt:expect.any(Timestamp)});
 expect(createUser('Alex','a@example.com',notifications,'photo',25,'other')).toMatchObject({age:25,gender:'other',profilePhotoPath:'photo'});
});
it('persists member and owner roles with correct document references',async()=>{
 const user=getUserReference('u'),pet=getPetReference('p');expect(user.path).toBe('users/u');expect(pet.path).toBe('pets/p');
 const member=createUserPet(user,pet);expect(member).toMatchObject({userId:user,petId:pet,role:'member',joinedAt:expect.any(Timestamp)});
 const id=await saveUserPet(member);expect(__get('userPets',id)).toEqual(member);
 const owner=createUserPet(user,pet,'owner');expect(__get('userPets',await saveUserPet(owner))?.role).toBe('owner');
});
it.each([[' DOG ','dog','dog'],['Cat','cat','cat'],['Bunny','rabbit','rabbit'],['Rabbit','rabbit','rabbit'],['Bird','other','paw'],[null,'other','paw'],[undefined,'other','paw']] as const)('normalizes species %s', (species,key,icon)=>{
 expect(speciesKey(species)).toBe(key);expect(speciesIconName(species)).toBe(icon);expect(activitiesFor(species).includes('Walk')).toBe(key==='dog');
 const templates=presetTemplates(species,'Lucy');expect(templates.length).toBeGreaterThan(0);for(const t of templates){expect(activitiesFor(species)).toContain(t.activity);expect(t.title).toContain('Lucy');expect(t.goal).toBeGreaterThan(0);}
});
