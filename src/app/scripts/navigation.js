// Addresses such as #/cats/Miso. The part after a ! is a sheet on top of the screen: #/order!item/latte
let draw = () => {};
let steps = 0; // how many of our own pages are behind this one

export const onNavigate = (renderer) => (draw = renderer);

export const render = () => draw();

function decode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text; // a broken address, such as one with a lonely %
  }
}

const split = (text) => text.split('/').filter(Boolean).map(decode);

/** { path: '/cats/Miso', name: 'cats', params: ['Miso'], sheet: ['item', 'latte'] or null } */
export function currentRoute() {
  const [path, sheet] = (location.hash.slice(1) || '/home').split('!');
  const [name = 'home', ...params] = split(path);
  return { path, name, params, sheet: sheet ? split(sheet) : null };
}

export function go(path, { replace = false } = {}) {
  if (location.hash === `#${path}`) {
    render();
    return;
  }
  if (replace) history.replaceState({ steps }, '', `#${path}`);
  else {
    steps += 1;
    history.pushState({ steps }, '', `#${path}`);
  }
  render();
}

export const openSheet = (path) => go(`${currentRoute().path}!${path}`);

/** One page back. When the app was opened on this page, there is none, so `fallback` is shown. */
export function back(fallback = currentRoute().path) {
  if (steps > 0) history.back();
  else go(fallback, { replace: true });
}

export function startNavigation() {
  steps = history.state?.steps || 0;
  addEventListener('popstate', (event) => {
    steps = event.state?.steps || 0;
    render();
  });
  // Links are followed here, so that every page knows how many are behind it.
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#/"]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    go(link.getAttribute('href').slice(1));
  });
}
