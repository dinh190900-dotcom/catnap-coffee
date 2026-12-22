// The tabs, and the list of dishes, products or cats in the open tab.
import { byId, create, selectAll } from '../../shared/dom.js';
import { isSaving, whileSaving } from './busy.js';
import { KINDS } from './content/kinds.js';
import { getContent, saveContent } from './content/store.js';
import { thumbnail } from './content/thumbnail.js';
import { withMovedItem } from './editors/item-changes.js';
import { openEditor } from './editors/item-editor.js';
import { closeDraft, needsWarning, openDraft } from './editors/open-draft.js';
import { openPagesEditor, showPagesError } from './editors/pages-editor.js';
import { showNotice } from './notice.js';

const TABS = {
  ...Object.fromEntries(Object.entries(KINDS).map(([id, kind]) => [id, kind.tab])),
  pages: 'Pages and hours',
};

let tab = 'menu';
let search = '';

export const forgetSearch = () => (search = '');

const rowOf = (id) => selectAll('#list li').find((row) => row.dataset.id === id);

export function focusItem(id) {
  const row = rowOf(id);
  if (!row) return; // the search hides it
  row.querySelector('.button').focus({ preventScroll: true });
  row.scrollIntoView({ block: 'nearest' });
}

// ---------- tabs ----------

function chooseTab(next) {
  if (next === tab) return;
  if (needsWarning()) {
    showPagesError(
      'Your changes are not saved. Press Save, or choose the tab again to leave without saving.',
    );
    return;
  }
  tab = next;
  forgetSearch();
  closeDraft();
  renderList();
}

function tabButton([id, name]) {
  const button = create('button', { type: 'button', textContent: name, on: { click: () => chooseTab(id) } });
  if (id === tab) button.setAttribute('aria-current', 'page');
  return button;
}

// ---------- rows ----------

const QUICK = 700;
let lastMove = { id: '', time: 0 };

async function moveItem(item, target, direction) {
  if (isSaving()) return;
  // The list moves under the mouse, so a quick second press can land on the neighbour.
  if (item.id !== lastMove.id && Date.now() - lastMove.time < QUICK) return;
  const buttonOf = () => rowOf(item.id).querySelector(`[data-direction=${direction}]`);
  const position = buttonOf().getBoundingClientRect().top;
  const next = withMovedItem(getContent(), tab, item.id, target.id);
  const moved = await whileSaving(async () => {
    try {
      await saveContent(next);
      return true;
    } catch (error) {
      showNotice(error.message);
      return false;
    }
  });
  if (!moved) return;
  renderList();
  const row = rowOf(item.id);
  const button = buttonOf();
  window.scrollBy({ top: button.getBoundingClientRect().top - position, behavior: 'instant' });
  (button.disabled ? row.querySelector('.button') : button).focus({ preventScroll: true });
  row.classList.add('just-moved');
  lastMove = { id: item.id, time: Date.now() };
}

const moveButton = (item, target, direction) =>
  create('button', {
    type: 'button',
    className: 'move-button',
    textContent: direction === 'up' ? '↑' : '↓',
    ariaLabel: `Move ${item.name} ${direction}`,
    disabled: !target || Boolean(search.trim()),
    data: { direction },
    on: { click: () => moveItem(item, target, direction) },
  });

function badges(item) {
  const badge = (textContent, className) => create('span', { textContent, className });
  return [
    ...(item.show === false ? [badge('Hidden', 'badge')] : []),
    ...(item.loved ? [badge('Most loved', 'badge loved')] : []),
  ];
}

function listRow(item, index, group) {
  const kind = KINDS[tab];
  const editButton = create('button', {
    type: 'button',
    className: 'button',
    textContent: 'Edit',
    ariaLabel: `Edit ${item.name}`,
    on: { click: () => openEditor(tab, item.id) },
  });
  return create(
    'li',
    { className: item.show === false ? 'is-hidden' : '', data: { id: item.id } },
    thumbnail(item, tab),
    create(
      'div',
      {},
      create('b', {}, item.name, ...badges(item)),
      create('small', { textContent: kind.subtitle(item) }),
    ),
    create('span', { className: 'price', textContent: kind.price(item) }),
    create(
      'div',
      { className: 'row-actions' },
      moveButton(item, group[index - 1], 'up'),
      moveButton(item, group[index + 1], 'down'),
      editButton,
    ),
  );
}

const itemList = (items) => create('ul', { className: 'list' }, ...items.map(listRow));

function groupedLists(items, groups) {
  return Object.entries(groups).flatMap(([section, title]) => {
    const group = items.filter((item) => item.section === section);
    return group.length ? [create('h2', { textContent: title }), itemList(group)] : [];
  });
}

function foundItems() {
  const words = search.trim().toLowerCase();
  const items = getContent()[tab].filter((item) => item.name.toLowerCase().includes(words));
  if (!items.length) return [create('p', { className: 'no-match', textContent: 'Nothing has that name.' })];
  const { groups } = KINDS[tab];
  return groups ? groupedLists(items, groups) : [itemList(items)];
}

// ---------- the open tab ----------

export function renderList() {
  byId('tabs').replaceChildren(...Object.entries(TABS).map(tabButton));
  byId('list').hidden = tab === 'pages';
  byId('pages-form').hidden = tab !== 'pages';
  if (tab === 'pages') {
    if (!openDraft()?.changed) openPagesEditor(); // someone else may have saved newer words
    return;
  }

  const kind = KINDS[tab];
  const results = create('div', {}, ...foundItems());
  const searchInput = create('input', {
    type: 'search',
    className: 'input',
    placeholder: 'Find by name',
    ariaLabel: 'Find by name',
    value: search,
    on: {
      input: () => {
        search = searchInput.value;
        results.replaceChildren(...foundItems());
      },
    },
  });
  const addButton = create('button', {
    type: 'button',
    className: 'button primary',
    textContent: `Add a ${kind.one}`,
    on: { click: () => openEditor(tab) },
  });
  const toolbar = create(
    'div',
    { className: 'toolbar' },
    create('p', { textContent: kind.help }),
    create('div', { className: 'find' }, searchInput),
    addButton,
  );
  byId('list').replaceChildren(toolbar, results);
}
