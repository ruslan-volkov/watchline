import { otherProfile, otherUserId } from '@watchline/domain';

const ME = 'me-id';
const THEM = 'them-id';
const myProfile = { id: ME, username: 'me', avatar_url: null };
const theirProfile = { id: THEM, username: 'them', avatar_url: null };

// A friendship row goes from `user_id` (who asked) to `friend_id` (who was asked).
const iAsked = { user_id: ME, friend_id: THEM, requester: myProfile, addressee: theirProfile };
const theyAsked = { user_id: THEM, friend_id: ME, requester: theirProfile, addressee: myProfile };

describe('otherUserId', () => {
  it('is the person I asked when I sent the request', () => {
    expect(otherUserId(iAsked, ME)).toBe(THEM);
  });

  it('is the person who asked me when they sent the request', () => {
    expect(otherUserId(theyAsked, ME)).toBe(THEM);
  });

  it('is read from the row even when their profile is withheld', () => {
    expect(otherUserId({ ...iAsked, addressee: null }, ME)).toBe(THEM);
    expect(otherUserId({ ...theyAsked, requester: null }, ME)).toBe(THEM);
  });
});

describe('otherProfile', () => {
  it('is the profile of the person I asked when I sent the request', () => {
    expect(otherProfile(iAsked, ME)).toBe(theirProfile);
  });

  it('is the profile of the person who asked me when they sent the request', () => {
    expect(otherProfile(theyAsked, ME)).toBe(theirProfile);
  });

  it('is null when their profile is withheld', () => {
    expect(otherProfile({ ...iAsked, addressee: null }, ME)).toBeNull();
    expect(otherProfile({ ...theyAsked, requester: null }, ME)).toBeNull();
  });
});
