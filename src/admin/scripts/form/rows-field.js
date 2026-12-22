// A list of rows that can grow, such as ingredients, opening hours or sizes with prices.
import { create } from '../../../shared/dom.js';
import { getAt, setAt } from '../values.js';
import { priceInput } from './price.js';

export function rowsField(field, form, { id, help }) {
  const rows = getAt(form.draft, field.path);
  const single = field.columns.length === 1; // then a row is one text, not a list of texts
  const list = create('div');
  const addButton = create('button', {
    type: 'button',
    className: 'text-button',
    textContent: field.addLabel,
    on: { click: addRow },
  });
  const title = field.titlePath ? titleInput() : '';

  function titleInput() {
    const input = create('input', {
      id: `${id}-title`,
      className: 'input',
      maxLength: 30,
      value: getAt(form.draft, field.titlePath),
      data: { path: field.titlePath },
      on: {
        input: () => {
          setAt(form.draft, field.titlePath, input.value);
          form.onChange();
        },
      },
    });
    const label = create('label', { className: 'help', htmlFor: input.id, textContent: field.titleLabel });
    return create('div', { className: 'choice-title' }, label, input);
  }

  function cell(row, rowIndex, column, columnIndex) {
    const value = single ? row : row[columnIndex];
    const write = (next) => {
      if (single) rows[rowIndex] = next;
      else row[columnIndex] = next;
      form.onChange();
    };
    const input = column.isPrice
      ? priceInput(value, write)
      : create('input', {
          className: 'input',
          maxLength: column.max,
          value,
          on: { input: () => write(input.value) },
        });
    input.placeholder = column.name;
    input.ariaLabel = `${field.label}, ${rowIndex + 1}: ${column.name}`;
    input.dataset.column = columnIndex;
    input.classList.toggle('narrow', Boolean(column.narrow));
    return input;
  }

  function removeRow(index) {
    rows.splice(index, 1);
    form.onChange();
    render();
    const neighbour = list.children[Math.min(index, rows.length - 1)];
    (neighbour?.querySelector('input') || addButton).focus();
  }

  /** A new price starts at the last price, or at the price that the product had before. */
  const blankCell = (column, index) =>
    column.isPrice ? (rows.length ? rows.at(-1)[index] : form.draft.price) || 0 : '';

  function addRow() {
    rows.push(single ? '' : field.columns.map(blankCell));
    form.onChange();
    render();
    const titleBox = title && title.querySelector('input');
    if (titleBox && !titleBox.value) titleBox.focus();
    else list.lastChild.querySelector('input').focus();
  }

  function render() {
    const removeButton = (index) =>
      create('button', {
        type: 'button',
        className: 'remove-button',
        textContent: '×',
        ariaLabel: `Remove ${field.label}, ${index + 1}`,
        disabled: rows.length <= field.min,
        on: { click: () => removeRow(index) },
      });
    list.replaceChildren(
      ...rows.map((row, index) =>
        create(
          'div',
          { className: 'row' },
          ...field.columns.map((column, i) => cell(row, index, column, i)),
          removeButton(index),
        ),
      ),
    );
    if (title) title.hidden = !rows.length;
    addButton.hidden = rows.length >= field.max;
    form.refresh();
  }

  render();
  const legend = create('legend', { textContent: field.label });
  return [create('fieldset', { data: { path: field.path } }, legend, help, title, list, addButton)];
}
