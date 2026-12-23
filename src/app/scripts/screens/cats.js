// The cats, each cat's page, and the moment a cat comes down.
import { money } from '../../../shared/money.js';
import rules from '../../rules.json';
import { albumArt, art, icon, lyingCat } from '../art.js';
import {
  baristaCode,
  cats as allCats,
  catTask,
  farCats,
  finishTask,
  isAsleepBeside,
  isDone,
  isNear,
  nearCats,
  photosDone,
  photoTask,
  whyNotNow,
} from '../cats.js';
import { dayMonth, now } from '../clock.js';
import { me } from '../data/people.js';
import { keepPhoto, photoFromDrawing, photoFromFile, photoOf } from '../data/photos.js';
import { nameOf } from '../data/catalog.js';
import { html } from '../html.js';
import { back, currentRoute, go, openSheet, render } from '../navigation.js';
import { showNotice } from '../notice.js';
import { seasonEnds } from '../rules/days.js';
import { taskVoucherId } from '../rules/vouchers.js';
import { drawing } from '../../../shared/drawings.js';
import { playArrival, room } from './room.js';
import { untilText, voucherTitle } from './parts.js';
import { comeBackTo } from './welcome.js';

const NUMBERS = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];

const giftOf = (task) =>
  task.off
    ? `${money(task.off)} off`
    : `free ${task.free === 'drink' ? 'drink' : nameOf(task.free).toLowerCase()}`;

const lastDay = () => dayMonth(seasonEnds(now()) - 1);

// ---------- all cats ----------

const onSofa = (cat) => html`
  <li>
    <a href="#/cats/${cat.id}">
      ${lyingCat(cat, { awake: !isAsleepBeside(cat) })}
      <h2>${cat.name}</h2>
      <small>${isAsleepBeside(cat) ? catTask(cat).done : 'photo taken'}</small>
    </a>
  </li>
`;

const onShelf = (cat) => html`
  <li>
    <a href="#/cats/${cat.id}">
      ${lyingCat(cat, { awake: true })}
      <span class="words"
        ><h2>${cat.name}</h2>
        <small>${photoTask(cat).title}</small></span
      >
    </a>
  </li>
`;

/** Three cats fit on one sofa. */
const inRows = (list) =>
  Array.from({ length: Math.ceil(list.length / 3) }, (_, row) => list.slice(row * 3, row * 3 + 3));

function allPhotos() {
  const left = allCats.length - photosDone();
  const text = left
    ? `All ${NUMBERS[allCats.length]?.toLowerCase() ?? allCats.length} photos by ${lastDay()}: ${giftOf(rules.allPhotos)}. ${NUMBERS[left] ?? left} to go.`
    : 'All the photos are taken. The cheesecake is on your card.';
  return html`<section class="page all-photos">
    <span>${art('menu', 'cake')}</span>
    <p>${text}</p>
  </section>`;
}

const listView = () => html`
  <div class="cats">
    <header class="page">
      <h1>The cats</h1>
      <p class="soft">One photo with each order at a table. Let them sleep.</p>
    </header>
    ${inRows(nearCats()).map(
      (row) =>
        html`<ul class="seat">
          ${row.map(onSofa)}
        </ul>`,
    )}
    ${
      farCats().length > 0 &&
      html`<ul class="cat-shelves">
        ${farCats().map(onShelf)}
      </ul>`
    }
    ${allPhotos()}
  </div>
`;

export const catsScreen = { view: listView, tab: 'cats' };

// ---------- one cat ----------

/** What the member can do about a task now: a button, or why there is none. */
function taskState(cat, taskId, button) {
  if (isDone(cat, taskId)) {
    const voucher = me().vouchers.find(({ id }) => id === taskVoucherId(cat.id, taskId, now()));
    if (!voucher) return null;
    return html`<p class="done-line">
      ${icon('tick')} ${voucherTitle(voucher)}, ${voucher.used ? 'used' : untilText(voucher)}
    </p>`;
  }
  const reason = whyNotNow(taskId);
  if (!reason) return button;
  if (reason === 'guest')
    return html`<button class="button line" type="button" data-do="join-first">Get a card first</button>`;
  if (reason === 'photo taken')
    return html`<p class="note">One photo with each order. ${cat.name} will be here next time.</p>`;
  if (reason === 'soon') return html`<p class="note">Opens when we begin your order.</p>`;
  return html`<p class="note">Opens when you order at a table. <a class="link" href="#/order">Order</a></p>`;
}

function oneView([id]) {
  const cat = allCats.find((one) => one.id === id);
  if (!cat) return listView();
  const photo = photoTask(cat);
  const rare = catTask(cat);
  const own = photoOf(cat.id);
  return html`
    <div class="one-cat">
      <button class="round back" type="button" data-do="back" data-value="/cats" aria-label="Back">
        ${icon('back')}
      </button>
      <div class="hero">${albumArt(cat, 1)}</div>
      <div class="page">
        <h1>${cat.name}</h1>
        <p class="soft">${cat.job}, ${cat.age}. ${cat.notes[0]}</p>
        <section class="task">
          <span class="polaroid">
            ${own ? html`<img src="${own}" alt="Your photo of ${cat.name}" />` : html`<span class="blank">${icon('camera')}</span>`}
          </span>
          <div>
            <h2>${photo.title}</h2>
            <p>${giftOf(photo)}</p>
            <small>No flash, and please don’t wake ${cat.name}.</small>
          </div>
        </section>
        ${taskState(cat, 'photo', html`<button class="button" type="button" data-do="open-camera" data-value="${id}">Take the photo</button>`)}
        <section class="decides">
          <h2>${cat.name} decides</h2>
          <p>${rare.title}: ${giftOf(rare)}</p>
          <small>Nobody can ask for it. ${cat.notes[1]}</small>
          ${taskState(cat, 'cat', html`<button class="button line" type="button" data-do="open-code" data-value="${id}">Show the barista</button>`)}
        </section>
        <dl class="facts">
          <div>
            <dt>Breed</dt>
            <dd>${cat.breed}</dd>
          </div>
          <div>
            <dt>Loves</dt>
            <dd>${cat.loves}</dd>
          </div>
        </dl>
      </div>
    </div>
  `;
}

export const catScreen = { view: oneView, tab: 'cats' };

// ---------- the photo ----------

let picture = '';
let pictureProblem = '';

export const photoSheet = {
  onClose() {
    picture = '';
    pictureProblem = '';
  },
  view([id]) {
    const cat = allCats.find((one) => one.id === id);
    if (!cat || isDone(cat, 'photo')) return null;
    return html`
      <button class="round close" type="button" data-do="close-sheet" aria-label="Close">
        ${icon('close')}
      </button>
      <div class="sheet-body">
        <div class="sheet-words photo">
          <h1 id="sheet-title">${picture ? `Is that ${cat.name}?` : photoTask(cat).title}</h1>
          <span class="polaroid large">
            ${picture ? html`<img src="${picture}" alt="The photo you chose" />` : html`<span class="blank">${icon('camera')}</span>`}
          </span>
          <p class="problem" role="alert">${pictureProblem}</p>
          ${
            picture
              ? html`
                  <button class="button" type="button" data-do="keep-photo" data-value="${id}">
                    Keep it
                  </button>
                  <button class="link" type="button" data-do="other-photo">Take another</button>
                `
              : html`
                  <label class="button">
                    Open the camera
                    <input type="file" accept="image/*" capture="environment" data-change="photo-chosen" />
                  </label>
                  <label class="link">
                    Choose a photo
                    <input type="file" accept="image/*" data-change="photo-chosen" />
                  </label>
                  <button class="link" type="button" data-do="practice-photo" data-value="${id}">
                    No cat near? Use a drawing
                  </button>
                `
          }
          <small class="soft">The photo stays on this phone.</small>
        </div>
      </div>
    `;
  },
};

// ---------- the barista's code ----------

let codeProblem = '';

export const codeSheet = {
  onClose: () => (codeProblem = ''),
  view([id]) {
    const cat = allCats.find((one) => one.id === id);
    if (!cat || isDone(cat, 'cat')) return null;
    return html`
      <button class="round close" type="button" data-do="close-sheet" aria-label="Close">
        ${icon('close')}
      </button>
      <form class="sheet-body" data-submit="check-code" data-value="${id}" novalidate>
        <div class="sheet-words">
          <h1 id="sheet-title">Show this at the counter</h1>
          <div class="claim">
            ${lyingCat(cat)}
            <p>${cat.name} ${catTask(cat).done}</p>
          </div>
          <label class="field code">
            <span>The barista types today’s code</span>
            <input
              id="code"
              name="code"
              inputmode="numeric"
              autocomplete="off"
              maxlength="4"
              ${codeProblem ? 'aria-invalid=true' : ''}
              aria-describedby="code-problem"
            />
            <small class="problem" id="code-problem">${codeProblem}</small>
          </label>
          <button class="button" type="submit">Confirm</button>
          <small class="soft centred">You are practising, so here is the code: ${baristaCode(cat)}</small>
        </div>
      </form>
    `;
  },
};

// ---------- the moment ----------

/** Set when a task has just been done, so that the cat comes down only once. */
let arrivingCat = null;

function momentView([id, taskId]) {
  const cat = allCats.find((one) => one.id === id);
  const voucher = me().vouchers.find((one) => one.id === taskVoucherId(id, taskId, now()));
  if (!cat || !voucher) return listView();
  const own = photoOf(id);
  const isLast = taskId === 'photo' && photosDone() === allCats.length;
  return html`
    <div class="moment">
      <h1>${taskId === 'cat' ? `${cat.name} is asleep beside you` : `${cat.name} came down to your sofa`}</h1>
      <div class="room-frame">${room({ arriving: arrivingCat })}</div>
      <section class="ticket">
        <span class="polaroid">
          ${taskId === 'photo' && own ? html`<img src="${own}" alt="Your photo of ${cat.name}" />` : albumArt(cat, 0)}
        </span>
        <div>
          <h2>${voucherTitle(voucher)}</h2>
          <p>${voucher.off ? `any order from ${money(rules.offFrom)}` : 'with your next order'}</p>
          <small>Use it by ${dayMonth(voucher.ends)}</small>
        </div>
      </section>
      ${isLast && html`<p class="note">And that was the last one: ${giftOf(rules.allPhotos)} is on your card.</p>`}
      <a class="button" href="#/home">Back to the room</a>
      <button class="link" type="button" data-do="use-now" data-value="${voucher.id}">Use it now</button>
    </div>
  `;
}

export const moment = {
  view: momentView,
  tab: 'cats',
  isPlain: true,
  onShow(screen) {
    if (arrivingCat) playArrival(screen);
    arrivingCat = null;
  },
};

function celebrate(cat, taskId) {
  const wasNear = isNear(cat);
  if (!finishTask(cat, taskId).length) return;
  arrivingCat = wasNear ? null : cat;
  go(`/moment/${cat.id}/${taskId}`, { replace: true });
}

const catOf = (element) => allCats.find(({ id }) => id === element.dataset.value);

export const actions = {
  'join-first'() {
    comeBackTo(currentRoute().path);
    go('/welcome');
  },
  'open-camera': (element) => openSheet(`photo/${element.dataset.value}`),
  'open-code': (element) => openSheet(`code/${element.dataset.value}`),
  async 'photo-chosen'(element) {
    const [file] = element.files;
    if (!file) return;
    const { hash } = location;
    try {
      const chosen = await photoFromFile(file);
      if (location.hash !== hash) return; // the sheet was closed while a large photo was read
      picture = chosen;
      pictureProblem = '';
    } catch {
      pictureProblem = 'We can’t open this one. Please try another photo.';
    }
    render();
  },
  async 'practice-photo'(element) {
    pictureProblem = '';
    picture = await photoFromDrawing(drawing('photos', `${catOf(element).art}-0`, 'Miso-0'));
    render();
  },
  'other-photo'() {
    picture = '';
    render();
  },
  'keep-photo'(element) {
    const cat = catOf(element);
    if (whyNotNow('photo')) {
      back();
      return;
    }
    const kept = keepPhoto(cat.id, picture);
    celebrate(cat, 'photo');
    if (!kept) showNotice('This phone is full, so the photo is not kept. The voucher is yours.');
  },
  'check-code'(form) {
    const cat = catOf(form);
    const typed = form.elements.code.value.trim();
    if (whyNotNow('cat')) {
      back();
      return;
    }
    if (typed === baristaCode(cat)) {
      celebrate(cat, 'cat');
      return;
    }
    codeProblem = typed ? 'That code didn’t work. Ask for today’s.' : 'Hand the phone to the barista.';
    render();
    document.getElementById('code').select();
  },
};
