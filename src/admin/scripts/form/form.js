// Builds a form from a list of fields. Every field reads from and writes to the draft.
import { create } from '../../../shared/dom.js';
import { getAt, setAt } from '../values.js';
import { pictureField } from './picture-field.js';
import { priceInput } from './price.js';
import { rowsField } from './rows-field.js';

let fieldNumber = 0;

/**
 * `form` is what the fields share: { draft, kind, onChange, refreshers }.
 * Some fields depend on others, such as a price that hides when sizes have their own prices.
 * They add a function to `refreshers`, and it runs after every such change.
 */
const FIELDS = {
  heading: (field) => [create('h2', { textContent: field.label })],

  pair: (field, form) => [
    create(
      'div',
      { className: 'pair' },
      ...field.fields.map((inner) => create('div', {}, ...buildField(inner, form))),
    ),
  ],

  check(field, form, { id, help, describe }) {
    const write = writer(field, form);
    const input = create('input', {
      id,
      type: 'checkbox',
      checked: getAt(form.draft, field.path),
      on: { change: () => write(input.checked) },
    });
    return [create('label', { className: 'check' }, describe(input), field.label), help];
  },

  text(field, form, tools) {
    const write = writer(field, form);
    const input = create('input', {
      id: tools.id,
      className: 'input',
      maxLength: field.max,
      value: getAt(form.draft, field.path),
      on: {
        input: () => {
          write(input.value);
          if (field.optional) form.refresh(); // the photo beside it may be left out now
        },
      },
    });
    return [labelled(field, input, tools)];
  },

  textarea(field, form, tools) {
    const write = writer(field, form);
    const input = create('textarea', {
      id: tools.id,
      className: 'input',
      maxLength: field.max,
      value: getAt(form.draft, field.path),
      on: { input: () => write(input.value) },
    });
    return [labelled(field, input, tools)];
  },

  select(field, form, tools) {
    const write = writer(field, form);
    const options = Object.entries(field.options).map(([value, textContent]) =>
      create('option', { value, textContent }),
    );
    const input = create(
      'select',
      {
        id: tools.id,
        className: 'input',
        on: { change: () => write(field.isNumber ? Number(input.value) : input.value) },
      },
      ...options,
    );
    const value = getAt(form.draft, field.path);
    input.value = field.isNumber ? Number(value) : value;
    return [labelled(field, input, tools)];
  },

  number(field, form, tools) {
    const input = priceInput(getAt(form.draft, field.path), writer(field, form), field);
    input.id = tools.id;
    const box = labelled(field, input, tools);
    if (field.isHidden) form.refreshers.push(() => (box.hidden = field.isHidden(form.draft)));
    return [box];
  },

  picture: pictureField,
  rows: rowsField,
};

function writer(field, form) {
  return (value) => {
    setAt(form.draft, field.path, value);
    form.onChange();
  };
}

const labelled = (field, input, { id, help, describe }) =>
  create('div', {}, create('label', { htmlFor: id, textContent: field.label }), describe(input), help);

function buildField(field, form) {
  fieldNumber += 1;
  const id = `field-${fieldNumber}`;
  const help = field.help
    ? create('p', { className: 'help', id: `${id}-help`, textContent: field.help })
    : '';
  const describe = (input) => {
    if (field.help) input.setAttribute('aria-describedby', `${id}-help`);
    input.dataset.path = field.path;
    return input;
  };
  return FIELDS[field.type](field, form, { id, help, describe });
}

/** `kind` is 'menu', 'goods', 'cats' or nothing. It says which drawings can be chosen. */
export function buildForm(host, fields, draft, { kind, onChange }) {
  const form = {
    draft,
    kind,
    onChange,
    refreshers: [],
    refresh: () => form.refreshers.forEach((refresher) => refresher()),
  };
  // The first button of a form is the one that Enter presses. Without this hidden one,
  // Enter would add a row instead of saving.
  const enterButton = create('button', { hidden: true });
  host.replaceChildren(enterButton, ...fields.flatMap((field) => buildField(field, form)));
  form.refresh();
}
