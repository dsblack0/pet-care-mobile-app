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


it('rejects acceptance by a different signed-in user',async()=>{
 preview.mockResolvedValue(invitePreview()); signIn({uid:'emma',email:'emma@example.com',emailVerified:true});
 const details=await fetchInviteDetails(TOKEN,'emma');
 await expect(acceptInvite(details!.invitation,'alex')).rejects.toThrow('Sign in'); expect(acceptInvitation).not.toHaveBeenCalled();
});
it('accepts an invitation and selects the joined pet',async()=>{
 preview.mockResolvedValue(invitePreview()); signIn({uid:'emma',email:'emma@example.com',emailVerified:true});
 jest.mocked(acceptInvitation).mockResolvedValue({petId:'milo'} as never);
 const details=await fetchInviteDetails(TOKEN,'emma'); await acceptInvite(details!.invitation,'emma');
 expect(acceptInvitation).toHaveBeenCalledWith(TOKEN); expect(selectedPetStore.get()).toBe('milo');
 expect(clearPendingInvitation).toHaveBeenCalled(); expect(sessionStore.set).toHaveBeenCalledWith('ready');
});
it('does not clear the pending invitation when acceptance fails',async()=>{
 preview.mockResolvedValue(invitePreview()); signIn({uid:'emma',email:'emma@example.com',emailVerified:true});
 jest.mocked(acceptInvitation).mockRejectedValueOnce(new Error('revoked'));
 const details=await fetchInviteDetails(TOKEN,'emma'); await expect(acceptInvite(details!.invitation,'emma')).rejects.toThrow('revoked');
 expect(clearPendingInvitation).not.toHaveBeenCalled(); expect(sessionStore.set).not.toHaveBeenCalled();
});
