// The paper-like card on the About page, and the name on the account button.
import { byId, selectAll } from '../../../shared/dom.js';
import { copyDrawing } from '../../../shared/drawings.js';
import { findCat } from '../content.js';
import { catFace } from '../pictures.js';
import { currentMember } from './members.js';

const pageCard = () => document.querySelector('.club .member-card');

const chosenFavourite = () => document.querySelector('[name=favourite]:checked').value;

function awakeFace(cat) {
  const face = catFace(cat);
  face.setAttribute('class', 'awake');
  return face;
}

/** Shows the member's card. For a guest, it fills in while they type in the join form. */
export function renderCard() {
  const member = currentMember();
  const cat = findCat(member ? member.favouriteCat : chosenFavourite());
  byId('card-name').textContent = member ? member.name : byId('join-name').value.trim() || 'Your name';
  byId('card-favourite').textContent = cat.name;
  byId('card-status').textContent = member ? 'Member' : 'Regular';
  byId('card-face').replaceChildren(awakeFace(cat));
  pageCard().classList.toggle('is-member', Boolean(member));
}

/** A second card for the account window. */
export function copyOfCard() {
  const card = pageCard().cloneNode(true);
  for (const id of ['card-name', 'card-favourite', 'card-status', 'card-face']) {
    card.querySelector(`#${id}`).removeAttribute('id');
  }
  return copyDrawing(card);
}

export function renderAccountButtons() {
  const member = currentMember();
  for (const button of selectAll('.account-button')) {
    button.querySelector('.account-label').textContent = member ? member.name : 'Sign in';
    button.ariaLabel = member ? `Your card, ${member.name}` : 'Sign in, or continue as a guest';
    button
      .querySelector('.account-face')
      .replaceChildren(...(member ? [awakeFace(findCat(member.favouriteCat))] : []));
  }
}
