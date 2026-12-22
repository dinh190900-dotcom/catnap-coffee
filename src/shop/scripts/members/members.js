// Member cards. This practice shop has no member accounts on the server:
// cards stay in the visitor's own browser, so an email is enough to sign in.
import testAccounts from '../../../test-accounts.json';
import { readStored, store } from '../../../shared/storage.js';

export const MEMBERS_KEY = 'catnap-members-v2';

const TEST_MEMBER = testAccounts.member;

const isCard = (card) => Boolean(card) && typeof card.name === 'string' && Array.isArray(card.usedVouchers);

/** Damaged cards are left out, so that they cannot stop the shop. */
function readState() {
  const saved = readStored(MEMBERS_KEY);
  const cards = Object.entries(saved?.cards || {}).filter(([, card]) => isCard(card));
  const next = { cards: Object.fromEntries(cards), signedIn: saved?.signedIn };
  next.cards[TEST_MEMBER.email] ||= {
    name: TEST_MEMBER.name,
    favouriteCat: TEST_MEMBER.favouriteCat,
    usedVouchers: [],
  };
  if (!Object.hasOwn(next.cards, next.signedIn)) next.signedIn = null;
  return next;
}

/** { cards: { [email]: { name, favouriteCat, usedVouchers } }, signedIn: email or null } */
let state = readState();

const save = () => store(MEMBERS_KEY, state);

export const reloadMembers = () => (state = readState());

export const tidyEmail = (email) => email.trim().toLowerCase();
export const isMember = (email) => Object.hasOwn(state.cards, email);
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
