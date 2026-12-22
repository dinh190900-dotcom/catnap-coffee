// The four pages are in one file. The part of the address after # says which one shows.
import { selectAll } from '../../../shared/dom.js';
import { closeAllWindows, isClosingWindow, isWindowStep } from '../windows/window.js';
import { drawPatterns } from './patterns.js';

const TITLES = {
  home: 'Catnap Coffee',
  menu: 'Menu | Catnap Coffee',
  store: 'Store | Catnap Coffee',
  about: 'About us | Catnap Coffee',
};

const scrollPositions = {};
let currentPage = 'home';
let scrollPosition = 0;
let startAtTop = false;

export function goTo(page) {
  if (isClosingWindow()) {
    setTimeout(() => goTo(page), 20);
    return;
  }
  startAtTop = true;
  if (window.location.hash === `#${page}`) showPage();
  else if (isWindowStep()) window.location.replace(`#${page}`);
  else window.location.hash = page;
}

function showPage({ moveFocus = true } = {}) {
  const requested = window.location.hash.slice(1);
  const page = Object.hasOwn(TITLES, requested) ? requested : 'home';
  if (page !== currentPage) {
    closeAllWindows();
    scrollPositions[currentPage] = scrollPosition;
  }
  currentPage = page;

  selectAll('.view').forEach((view) => (view.hidden = view.dataset.view !== page));
  selectAll('nav a').forEach((link) => {
    if (link.hash === `#${page}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  document.title = TITLES[page];
  drawPatterns();

  window.scrollTo({ top: startAtTop ? 0 : scrollPositions[page] || 0, behavior: 'instant' });
  if (moveFocus) document.querySelector(`[data-view=${page}] h1`).focus({ preventScroll: true });
  scrollPosition = window.scrollY;
  startAtTop = false;
}

function followLink(event) {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return; // let it open in a new tab
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  event.preventDefault();
  goTo(link.hash.slice(1));
}

export function startRouter() {
  window.addEventListener('scroll', () => (scrollPosition = window.scrollY), { passive: true });
  window.addEventListener('hashchange', () => showPage());
  document.addEventListener('click', followLink);
  showPage({ moveFocus: false });
}
