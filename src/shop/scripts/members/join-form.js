// The form on the About page that makes a member card.
import { byId, create } from '../../../shared/dom.js';
import { lines } from '../basket/basket.js';
import { showBasket } from '../basket/basket-window.js';
import { cats, findCat } from '../content.js';
import { goTo } from '../pages/router.js';
import { fillList } from '../pages/shelves.js';
import { catFace } from '../pictures.js';
import { createValidator, emailProblem, setError } from '../validation.js';
import { openAccount } from './account-window.js';
import { renderCard } from './member-card.js';
import { addMember, currentMember, isMember, tidyEmail } from './members.js';
import { enterAs } from './session.js';

const form = byId('join-form');

const validator = createValidator({
  'join-name': (name) => (name ? '' : 'Tell us what to write on the card.'),
  'join-email': (email) => (email ? emailProblem(email) : 'We need an email for your free drink.'),
});

const favouriteOption = (cat, index) =>
  create(
    'label',
    {},
    create('input', {
      type: 'radio',
      name: 'favourite',
      id: `favourite-${index}`,
      value: cat.id,
      defaultChecked: index === 0,
    }),
    create('span', {}, catFace(cat), cat.name),
  );

function offerSignIn(email) {
  const signInstead = create('button', {
    type: 'button',
    className: 'text-button',
    textContent: 'Sign in instead',
    on: { click: () => openAccount({ email }) },
  });
  setError('join-email', 'This email already has a card.', signInstead);
  byId('join-email').focus();
}

function join(event) {
  event.preventDefault();
  if (!validator.check()) return;
  const email = tidyEmail(byId('join-email').value);
  if (isMember(email)) {
    offerSignIn(email);
    return;
  }
  addMember(email, byId('join-name').value.trim(), new FormData(form).get('favourite'));
  enterAs(email);
  form.reset();
  byId('joined-title').focus();
}

export function clearJoinForm() {
  form.reset();
  validator.clear();
}

/** Shows the form to guests and a welcome to members. */
export function renderJoinSection() {
  const member = currentMember();
  form.hidden = Boolean(member);
  byId('joined').hidden = !member;
  byId('joined-action').textContent = lines().length
    ? 'Use a voucher in your basket'
    : 'Use a voucher in the store';
  if (!member) return;
  byId('joined-title').textContent = `Welcome, ${member.name}`;
  byId('joined-text').textContent = `${findCat(member.favouriteCat).name} gave you the first stamp.`;
}

export function startJoinForm() {
  fillList('favourite-list', cats.map(favouriteOption));
  form.addEventListener('input', renderCard);
  form.addEventListener('submit', join);
  byId('joined-action').addEventListener('click', () => (lines().length ? showBasket() : goTo('store')));
}
