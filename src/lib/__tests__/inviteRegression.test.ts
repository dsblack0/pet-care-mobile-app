import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { auth, sessionStore } from '@/lib/auth';
import { acceptInvite, fetchInviteDetails, sendInvite, fetchPendingInvites, resendInvite } from '@/lib/inviteData';
import { clearPendingInvitation } from '@/lib/pendingInvite';
import { selectedPetStore } from '@/lib/store';
import {
  acceptInvitation,
  inviteMember,
  previewInvitation,
  shareInvitation,
  pendingInvitations,
  replaceInvitation,
} from '../../../modelViews/invitationController';
import { __seed, DocumentReference, Timestamp } from '../../../test/fakeFirestore';

// The invitation controller calls Cloud Functions; here it is replaced with mocks so the tests
// cover only how inviteData turns its answers into what the screens show.
jest.mock('../../../modelViews/invitationController', () => ({
  acceptInvitation: jest.fn(),
  inviteMember: jest.fn(),
  pendingInvitations: jest.fn(),
  previewInvitation: jest.fn(),
  replaceInvitation: jest.fn(),
  shareInvitation: jest.fn(),
}));
jest.mock('@/lib/auth', () => ({
  auth: { currentUser: null },
  sessionStore: { set: jest.fn(), get: jest.fn() },
}));
jest.mock('@/lib/storage', () => ({ uploadImage: jest.fn(async () => 'https://images.example/profile.jpg') }));
jest.mock('@/lib/pendingInvite', () => ({ clearPendingInvitation: jest.fn() }));

const TOKEN = 'abcdefghijklmnopqrstuv';
const DAY = 24 * 60 * 60 * 1000;
const preview = jest.mocked(previewInvitation);

type FakeUser = { uid: string; email: string; emailVerified: boolean } | null;
const signIn = (user: FakeUser) => {
  (auth as { currentUser: FakeUser }).currentUser = user;
};

function invitePreview(overrides: Partial<Awaited<ReturnType<typeof previewInvitation>>> = {}) {
  return {
    petId: 'milo',
    senderId: 'alex',
    petName: 'Milo',
    petSpecies: 'Dog',
    toEmailAddress: 'emma@example.com',
    createdAt: Date.now() - DAY,
    expiresAt: Date.now() + 6 * DAY,
    accepted: false,
    revoked: false,
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  signIn(null);
  const petRef = new DocumentReference('pets', 'milo');
  __seed('pets', 'milo', { name: 'Milo', species: 'Dog', breed: 'Labrador', age: 3 });
  __seed('users', 'alex', { name: 'Alex Johnson', email: 'alex@example.com', joinedAt: Timestamp.now() });
  __seed('users', 'emma', { name: 'Emma Johnson', email: 'emma@example.com', joinedAt: Timestamp.now() });
  __seed('userPets', 'milo_alex', {
    petId: petRef,
    userId: new DocumentReference('users', 'alex'),
    role: 'owner',
  });
});


it('maps pending invitations and supplies missing timestamps',async()=>{
 signIn({uid:'alex',email:'alex@example.com',emailVerified:true});
 jest.mocked(pendingInvitations).mockResolvedValue([{invitationId:'i',toEmailAddress:'emma@example.com'}] as never);
 const rows=await fetchPendingInvites('milo');
 expect(rows[0]).toMatchObject({invitationId:'i',petId:new DocumentReference('pets','milo'),senderId:new DocumentReference('users','alex'),acceptanceStatus:false,deliveryStatus:'pending'});
 expect(rows[0].createdAt.toMillis()).toBeGreaterThan(0);
});
it('resends using the replacement code',async()=>{jest.mocked(replaceInvitation).mockResolvedValue({token:TOKEN} as never);await expect(resendInvite('old')).resolves.toMatchObject({token:TOKEN});expect(replaceInvitation).toHaveBeenCalledWith('old');expect(shareInvitation).toHaveBeenCalledWith(TOKEN);});
it('does not share if replacement fails',async()=>{jest.mocked(replaceInvitation).mockRejectedValue(new Error('expired'));await expect(resendInvite('old')).rejects.toThrow('expired');expect(shareInvitation).not.toHaveBeenCalled();});
it('handles non-Error invitation failures',async()=>{signIn({uid:'alex',email:'alex@example.com',emailVerified:true});jest.mocked(inviteMember).mockRejectedValue('offline');expect(await sendInvite('milo','alex','emma@example.com')).toEqual({ok:false,error:'offline'});});
it('recognizes existing family membership even before acceptance',async()=>{preview.mockResolvedValue(invitePreview());signIn({uid:'emma',email:'emma@example.com',emailVerified:true});__seed('userPets','emma_link',{petId:new DocumentReference('pets','milo'),userId:new DocumentReference('users','emma')});expect((await fetchInviteDetails(TOKEN,'emma'))?.state).toBe('member');});
