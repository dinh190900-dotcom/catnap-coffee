// Joining, or signing in with a card from the website.
import testAccounts from '../../../test-accounts.json';
import { emailProblem } from '../../../shop/scripts/validation.js';
import { faceArt, lyingCat } from '../art.js';
import { cats } from '../cats.js';
import { now } from '../clock.js';
import { enter, isMember, join, tidyEmail } from '../data/people.js';
import { html } from '../html.js';
import { go, render } from '../navigation.js';
import { showNotice } from '../notice.js';

const MONTHS = Array.from({ length: 12 }, (_, month) =>
  new Date(2026, month, 1).toLocaleString('en-US', { month: 'long' }),
);

let typed = {};
let problems = {};

const field = (name, label, type, autocomplete) => html`
  <label class="field">
    <span>${label}</span>
    <input
      id="${name}"
      name="${name}"
      type="${type}"
      autocomplete="${autocomplete}"
      maxlength="${name === 'name' ? 24 : 80}"
      value="${typed[name] || ''}"
      ${problems[name] ? 'aria-invalid=true' : ''}
      aria-describedby="${name}-problem"
      data-input="welcome-typing"
    />
    <small class="problem" id="${name}-problem">${problems[name]}</small>
  </label>
`;

const favourite = () => cats.find(({ id }) => id === typed.favourite) || cats[1] || cats[0];

const since = () => new Date(now()).toLocaleString('en-US', { month: 'long', year: 'numeric' });

const card = () => html`
  <div class="member small-card" aria-hidden="true">
    ${lyingCat(favourite())}
    <h2 id="preview-name">${typed.name || 'Your name'}</h2>
    <small>Friend of <span id="preview-cat">${favourite().name}</span> since ${since()}</small>
  </div>
`;

const joinView = () => html`
  <form class="page welcome" data-submit="join" novalidate>
    <h1>Take a seat</h1>
    <p class="soft">Six cats live here. They like people they know.</p>
    ${card()} ${field('name', 'Your first name', 'text', 'given-name')}
    ${field('email', 'Your email', 'email', 'email')}
    <fieldset class="field">
      <legend>Your favourite cat</legend>
      <div class="faces">
        ${cats.map(
          (cat) => html`
            <label>
              <input
                type="radio"
                name="favourite"
                value="${cat.id}"
                data-change="welcome-cat"
                ${cat === favourite() ? 'checked' : ''}
              />
              <span>${faceArt(cat)}${cat.name}</span>
            </label>
          `,
        )}
      </div>
    </fieldset>
    <label class="field">
      <span>Your birthday month</span>
      <select name="birthMonth" data-change="welcome-typing">
        <option value="0">I’d rather not say</option>
        ${MONTHS.map(
          (name, index) => html`
            <option value="${index + 1}" ${Number(typed.birthMonth) === index + 1 ? 'selected' : ''}>
              ${name}
            </option>
          `,
        )}
      </select>
      <small>That month, one drink is on us.</small>
    </label>
    <button class="button" type="submit">Get my card</button>
    <div class="link-row">
      <a class="link" href="#/sign-in">I have a card</a>
      <button class="link" type="button" data-do="look-around">Just looking</button>
    </div>
    <small class="soft centred">Practice app. Everything stays on this phone.</small>
  </form>
`;

const signInView = () => html`
  <form class="page welcome" data-submit="sign-in" novalidate>
    <h1>Welcome back</h1>
    <p class="soft">The card from our website works here too.</p>
    <div class="sleeper">${lyingCat(cats[1] || cats[0])}</div>
    ${field('email', 'Your email', 'email', 'email')}
    <button class="button" type="submit">Sign in</button>
    <div class="link-row">
      <button class="link" type="button" data-do="fill-test-member">Use the test card, Sam</button>
      <a class="link" href="#/welcome">Get a card</a>
    </div>
    <small class="soft centred">No password: this practice app sends nothing.</small>
  </form>
`;

export const welcome = { view: joinView, isPlain: true };
export const signIn = { view: signInView, isPlain: true };

function showProblems(found) {
  problems = found;
  render();
  document.querySelector('[aria-invalid]')?.focus();
  return Object.values(found).some(Boolean);
}

export const actions = {
  'welcome-typing'(element) {
    typed[element.name] = element.value;
    const name = document.getElementById('preview-name');
    if (name && element.name === 'name') name.textContent = element.value.trim() || 'Your name';
  },
  'welcome-cat'(element) {
    typed.favourite = element.value;
    render();
  },
  join() {
    const email = tidyEmail(typed.email || '');
    const name = (typed.name || '').trim();
    const failed = showProblems({
      name: name ? '' : 'Tell us what to call you.',
      email: isMember(email)
        ? 'This email already has a card. Tap “I have a card”.'
        : email
          ? emailProblem(email)
          : 'We need an email for your card.',
    });
    if (failed) return;
    const birthMonth = Number(typed.birthMonth) || 0;
    const isSaved = join({ email, name, favouriteCat: favourite().id, birthMonth });
    finish();
    if (!isSaved)
      showNotice('This phone is full, so your card is gone when you close the app.', { stays: true });
  },
  'sign-in'() {
    const email = tidyEmail(typed.email || '');
    const problem = email ? emailProblem(email) : 'Type the email of your card.';
    const unknown = isMember(email) ? '' : 'No card has this email yet. You can get one for free.';
    if (showProblems({ email: problem || unknown })) return;
    enter(email);
    finish();
  },
  'fill-test-member'() {
    typed.email = testAccounts.member.email;
    problems = {};
    render();
    document.querySelector('.button[type=submit]').focus();
  },
  'look-around'() {
    problems = {};
    go('/home', { replace: true });
  },
};

function finish() {
  typed = {};
  problems = {};
  go(returnTo || '/home', { replace: true });
  returnTo = '';
}

/** Where to go after joining, such as the basket. */
let returnTo = '';
export const comeBackTo = (path) => (returnTo = path);
