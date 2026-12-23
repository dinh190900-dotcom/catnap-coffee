// The Catnap member app. Begin reading here: every screen is a function that returns its markup.
import { byId } from '../../shared/dom.js';
import { icon } from './art.js';
import { collectGifts } from './data/gifts.js';
import { forgetOldTable, isGuest, reload } from './data/people.js';
import { html } from './html.js';
import { back, currentRoute, onNavigate, render as renderScreen, startNavigation } from './navigation.js';
import { actions as noticeActions, hideNotice } from './notice.js';
import { actions as basketActions, basket, basketBar, voucherSheet } from './screens/basket.js';
import { actions as cardActions, card } from './screens/card.js';
import {
  actions as catActions,
  catScreen,
  catsScreen,
  codeSheet,
  moment,
  photoSheet,
} from './screens/cats.js';
import { actions as followingActions, following } from './screens/following.js';
import { actions as homeActions, home } from './screens/home.js';
import { actions as itemActions, itemSheet } from './screens/item-sheet.js';
import { actions as orderActions, order } from './screens/order.js';
import { actions as welcomeActions, signIn, welcome } from './screens/welcome.js';

const TABS = [
  ['home', 'Home'],
  ['order', 'Order'],
  ['cats', 'Cats'],
  ['card', 'Card'],
];

/**
 * A screen: { view(params), tab, isPlain (no tabs), onShow, onScroll, onTick }.
 * `cats` has two: the list, and one cat.
 */
const SCREENS = {
  home,
  order,
  basket,
  following,
  cats: catsScreen,
  card,
  moment,
  welcome,
  'sign-in': signIn,
};

const SHEETS = {
  item: { view: ([id]) => itemSheet.view(['item', id]), onClose: itemSheet.onClose },
  line: { view: ([index]) => itemSheet.view(['line', index]), onClose: itemSheet.onClose },
  voucher: voucherSheet,
  photo: photoSheet,
  code: codeSheet,
};

const actions = {
  back: (element) => back(element.dataset.value),
  'close-sheet': () => back(),
  ...noticeActions,
  ...welcomeActions,
  ...homeActions,
  ...orderActions,
  ...itemActions,
  ...basketActions,
  ...followingActions,
  ...catActions,
  ...cardActions,
};

const screen = byId('screen');
const sheet = byId('sheet');
const scrollOf = new Map(); // each page keeps its place
let shownPath = '';
let shownSheet = '';

function screenFor({ name, params }) {
  if (name === 'cats' && params.length) return catScreen;
  return Object.hasOwn(SCREENS, name) ? SCREENS[name] : home;
}

const SIGNS = ['id', 'name', 'value', 'data-do', 'data-value', 'href', 'aria-label'];

/** A selector that finds the same button or field after its screen was drawn again. */
const selectorOf = (element) =>
  SIGNS.filter((sign) => element.getAttribute(sign) && !(sign === 'value' && element.type === 'text'))
    .map((sign) => `[${sign}="${CSS.escape(element.getAttribute(sign))}"]`)
    .join('');

const focusOn = (root, selector) =>
  ((selector && root.querySelector(selector)) || root).focus({ preventScroll: true });

/** Drawing again replaces the elements, so the focus is given to the new one that does the same. */
function keepFocus(root, draw) {
  const focused = document.activeElement;
  const hadFocus = root.contains(focused) && focused !== root;
  const selector = hadFocus ? selectorOf(focused) : '';
  draw();
  if (hadFocus) focusOn(root, selector);
}

let opener = ''; // what opened the sheet, to go back to

function drawTabs(active) {
  const nav = byId('tabs');
  nav.hidden = !active;
  if (!active) return;
  nav.innerHTML = html`${TABS.map(
    ([id, name]) =>
      html`<a href="#/${id}" ${id === active ? 'aria-current=page' : ''}>${icon(id)}<span>${name}</span></a>`,
  )}`;
}

function drawSheet(route) {
  const [name, ...params] = route.sheet || [];
  const kind = Object.hasOwn(SHEETS, name ?? '') ? SHEETS[name] : null;
  const content = kind?.view(params);
  if (!content) {
    if (sheet.open) {
      sheet.close();
      focusOn(screen, opener);
    }
    SHEETS[shownSheet]?.onClose?.();
    shownSheet = '';
    return;
  }
  const top = sheet.querySelector('.sheet-body')?.scrollTop || 0;
  keepFocus(sheet, () => (sheet.innerHTML = content));
  if (!sheet.open) sheet.showModal();
  else sheet.querySelector('.sheet-body').scrollTop = top;
  shownSheet = name;
}

function draw() {
  if (currentRoute().sheet && !sheet.open && screen.contains(document.activeElement)) {
    opener = selectorOf(document.activeElement);
  }
  collectGifts();
  forgetOldTable();
  const route = currentRoute();
  const current = screenFor(route);
  const isNew = route.path !== shownPath;
  if (isNew) {
    if (shownPath) scrollOf.set(shownPath, screen.scrollTop);
    hideNotice();
  }
  const top = isNew ? scrollOf.get(route.path) || 0 : screen.scrollTop;
  keepFocus(screen, () => (screen.innerHTML = current.view(route.params)));
  screen.scrollTop = top;
  shownPath = route.path;

  byId('basket-bar').innerHTML = html`${!current.isPlain && !current.isLive && basketBar()}`;
  drawTabs(current.isPlain ? null : current.tab);
  drawSheet(route);
  document.body.dataset.screen = route.name;
  const heading = screen.querySelector('h1')?.textContent.trim();
  document.title = heading ? `${heading} · Catnap` : 'Catnap';
  if (isNew && !route.sheet) screen.focus({ preventScroll: true });
  if (isNew) current.onShow?.(screen);
  current.onScroll?.(screen);
}

/**
 * The second tap of a double tap would land on whatever has just appeared under the finger.
 * It is ignored: same place, right after a tap that changed the screen or the sheet.
 */
const DOUBLE_TAP = { milliseconds: 450, pixels: 30 };
let lastTap = null;

function isSecondTap(event) {
  if (!event.detail) return false; // a key
  const { timeStamp: time, clientX: x, clientY: y } = event;
  const isSame =
    lastTap?.address !== location.hash &&
    time - lastTap?.time < DOUBLE_TAP.milliseconds &&
    Math.hypot(x - lastTap.x, y - lastTap.y) < DOUBLE_TAP.pixels;
  if (!isSame) lastTap = { time, x, y, address: location.hash };
  return isSame;
}

/** Buttons, inputs and forms name what they do: data-do, data-change, data-input, data-submit. */
function listen(root) {
  root.addEventListener(
    'click',
    (event) => {
      if (!isSecondTap(event)) return;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true },
  );
  root.addEventListener('click', (event) => {
    const element = event.target.closest('[data-do]');
    if (element && !element.disabled) actions[element.dataset.do](element);
  });
  for (const type of ['change', 'input']) {
    root.addEventListener(type, (event) => {
      const element = event.target.closest(`[data-${type}]`);
      if (element) actions[element.dataset[type]](element);
    });
  }
  root.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target;
    actions[form.dataset.submit](form);
  });
}

const isTyping = () => document.activeElement?.matches('input:not([type=radio]), select');

function start() {
  listen(document);
  onNavigate(draw);
  startNavigation();
  screen.addEventListener('scroll', () => screenFor(currentRoute()).onScroll?.(screen), { passive: true });
  sheet.addEventListener('cancel', (event) => {
    event.preventDefault();
    back();
  });
  sheet.addEventListener('click', (event) => {
    if (event.target === sheet) back(); // beside the sheet
  });
  addEventListener('storage', () => {
    reload();
    renderScreen();
  });

  let minute = new Date().getMinutes();
  setInterval(() => {
    const route = currentRoute();
    screenFor(route).onTick?.(route.params);
    // Nap hour begins, the café closes: the words follow the clock.
    if (minute === new Date().getMinutes() || isTyping() || route.sheet) return;
    minute = new Date().getMinutes();
    renderScreen();
  }, 1000);

  if (!location.hash && isGuest()) history.replaceState(null, '', '#/welcome');
  renderScreen();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('app-worker.js').catch(() => {}); // the app works without it, only not offline
  }
}

start();
