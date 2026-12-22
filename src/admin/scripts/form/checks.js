// What must be right before saving. The server checks everything again.
import { getAt, setAt } from '../values.js';
import { isPrice, parsePrice } from './price.js';

const flat = (fields) => fields.flatMap((field) => (field.type === 'pair' ? field.fields : [field]));

const cellsOf = (row) => [row].flat();

const isFilledCell = (cell) =>
  typeof cell === 'number' ? cell > 0 || Number.isNaN(cell) : Boolean(cell.trim());

const isRightCell = (cell, column) =>
  column.isPrice ? isPrice(cell) : column.optional || Boolean(cell.trim());

/** Drops rows that were left empty. Returns true if there were any, so the form can be drawn again. */
export function dropEmptyRows(fields, draft) {
  let dropped = false;
  for (const field of fields.filter(({ type }) => type === 'rows')) {
    const rows = getAt(draft, field.path);
    const filled = rows.filter((row) => cellsOf(row).some(isFilledCell));
    if (filled.length < rows.length && filled.length >= field.min) {
      setAt(draft, field.path, filled);
      dropped = true;
    }
  }
  return dropped;
}

// Each check returns a list of { path, message, short }.
// With one problem, its message is shown. With more, the short names are listed.
const CHECKS = {
  text(field, value) {
    if (field.optional || value.trim()) return [];
    return [{ path: field.path, message: `Fill in “${field.label}”.`, short: field.label }];
  },

  number(field, value, draft) {
    if (field.isHidden?.(draft) || isPrice(value, field)) return [];
    const message =
      value === 0
        ? `“${field.label}” must be more than 0, such as 4.50.`
        : `“${field.label}” needs a number, such as 4.50.`;
    return [{ path: field.path, message, short: field.label }];
  },

  rows(field, rows, draft) {
    const problems = [];
    if (field.titlePath && rows.length && !getAt(draft, field.titlePath).trim()) {
      problems.push({
        path: field.titlePath,
        message: `Write what they choose in “${field.label}”, such as Size.`,
        short: `${field.label} (what it is called)`,
      });
    }

    const rowIsRight = (row) => field.columns.every((column, i) => isRightCell(cellsOf(row)[i], column));
    const names = rows.map((row) => String(cellsOf(row)[0]).trim());
    if (!rows.every(rowIsRight)) {
      const message = `“${field.label}” has an empty or wrong box.`;
      problems.push({ path: field.path, message, short: field.label });
    } else if (field.titlePath && new Set(names).size !== names.length) {
      const message = `Two lines in “${field.label}” have the same name.`;
      problems.push({ path: field.path, message, short: field.label });
    }
    return problems;
  },
};
CHECKS.textarea = CHECKS.text;

export function findProblems(fields, draft) {
  const problems = flat(fields).flatMap(
    (field) => CHECKS[field.type]?.(field, getAt(draft, field.path), draft) || [],
  );
  if (draft.extra?.items.length && !draft.choice.items.length) {
    problems.push({
      path: 'choice.items',
      message: 'Fill in the first choice before the second.',
      short: 'Sizes or colours',
    });
  }
  return problems;
}

export const problemText = (problems) =>
  problems.length === 1
    ? problems[0].message
    : `Please check: ${problems.map((problem) => problem.short).join(', ')}.`;

/** In a list of rows, the box to correct is the first one that is empty or not a price. */
function wrongInput(fieldset, field) {
  const inputs = [...fieldset.querySelectorAll('.row .input')];
  const isWrong = (input) => {
    const column = field.columns[input.dataset.column];
    return !isRightCell(column.isPrice ? parsePrice(input.value) : input.value, column);
  };
  return inputs.find(isWrong) || inputs[0] || fieldset.querySelector('button');
}

/** Marks the wrong boxes and puts the focus in the first one. */
export function markProblems(host, fields, problems) {
  for (const input of host.querySelectorAll('[aria-invalid]')) input.removeAttribute('aria-invalid');
  const inputs = problems.map(({ path }) => {
    const element = host.querySelector(`[data-path="${path}"]`);
    if (!element.matches('fieldset')) return element;
    return wrongInput(
      element,
      flat(fields).find((field) => field.path === path),
    );
  });
  for (const input of inputs) if (input.matches('.input')) input.setAttribute('aria-invalid', 'true');
  inputs[0]?.focus();
}

/** A mark goes away as soon as the person types in that box. */
export function clearMarksWhileTyping() {
  document.addEventListener('input', ({ target }) => target.removeAttribute('aria-invalid'));
}
