// Member cards. This practice shop has no member accounts on the server:
// cards stay in the visitor's own browser, so an email is enough to sign in.
import testAccounts from '../../../test-accounts.json';
import { readStored, store } from '../../../shared/storage.js';

export const MEMBERS_KEY = 'catnap-members-v2';

const TEST_MEMBER = testAccounts.member;

/** { cards: { [email]: { name, favouriteCat, usedVouchers } }, signedIn: email or null } */
let state = readState();

function readState() {
  const saved = readStored(MEMBERS_KEY);
  const next = saved?.cards ? saved : { cards: {}, signedIn: null };
  next.cards[TEST_MEMBER.email] ||= {
    name: TEST_MEMBER.name,
    favouriteCat: TEST_MEMBER.favouriteCat,
    usedVouchers: [],
  };
  if (!next.cards[next.signedIn]) next.signedIn = null;
  return next;
}

const save = () => store(MEMBERS_KEY, state);

export const reloadMembers = () => (state = readState());

export const tidyEmail = (email) => email.trim().toLowerCase();
export const isMember = (email) => Boolean(state.cards[email]);
export const signedInEmail = () => state.signedIn;

/** The card of the person who is signed in, or undefined for a guest. */
export const currentMember = () => state.cards[state.signedIn];

export function signIn(email) {
  state.signedIn = email;
  save();
}

export function signOut() {
  state.signedIn = null;
  save();
}

export function addMember(email, name, favouriteCat) {
  state.cards[email] = { name, favouriteCat, usedVouchers: [] };
  save();
}

export function markVoucherUsed(code) {
  currentMember().usedVouchers.push(code);
  save();
}
