// A picture that the owner uploads. Without one, a drawing or the first photo is used.
import { create, selectAll } from '../../../shared/dom.js';
import { drawing } from '../../../shared/drawings.js';
import { image } from '../content/thumbnail.js';
import { ACCEPTED_TYPES, uploadPicture } from '../content/upload.js';
import { getAt, setAt } from '../values.js';

const CHOOSE = 'Choose a picture';

function drawingSelect(form) {
  const options = selectAll(`template[data-kind=${form.kind}]`).map(({ id, dataset }) =>
    create('option', {
      value: id.replace(`drawing-${form.kind}-`, ''),
      textContent: `Drawing: ${dataset.name}`,
    }),
  );
  const select = create(
    'select',
    {
      className: 'input',
      ariaLabel: 'Drawing',
      on: {
        change: () => {
          form.draft.art = select.value;
          form.onChange();
          form.refresh(); // a cat's photos follow its drawing
        },
      },
    },
    ...options,
  );
  select.value = form.draft.art;
  return select;
}

export function pictureField(field, form, { id, help }) {
  const thumb = create('span', { className: field.wide ? 'thumb wide' : 'thumb' });
  const error = create('p', { className: 'error', role: 'alert' });
  const select = field.choosesDrawing ? drawingSelect(form) : '';
  const chooseLabel = create('label', { className: 'button', htmlFor: id, textContent: CHOOSE });
  const fileInput = create('input', {
    id,
    type: 'file',
    className: 'file',
    accept: ACCEPTED_TYPES,
    ariaLabel: `${field.label}: choose a picture`,
    on: { change: addPicture },
  });
  const removeButton = create('button', {
    type: 'button',
    className: 'text-button',
    textContent: field.firstPhoto ? 'Use the first photo' : 'Use the drawing',
    on: {
      click: () => {
        write('');
        fileInput.focus();
      },
    },
  });

  function shownPicture(url) {
    if (url) return image(url);
    if (field.isLeftOut?.(form.draft)) return '';
    if (field.firstPhoto) return image(field.firstPhoto);
    const [kind, name] = field.drawingOf?.(form.draft) || [form.kind, form.draft.art];
    return drawing(kind, name) || '';
  }

  function render() {
    const url = getAt(form.draft, field.path);
    thumb.replaceChildren(shownPicture(url));
    removeButton.hidden = !url;
    if (select) select.hidden = Boolean(url);
  }

  function write(url) {
    setAt(form.draft, field.path, url);
    form.onChange();
    render();
  }

  async function addPicture() {
    const [file] = fileInput.files;
    fileInput.value = ''; // so the same file can be chosen again
    if (!file) return;
    error.textContent = '';
    chooseLabel.textContent = 'Adding…';
    try {
      write(await uploadPicture(file, field.maxSide));
    } catch (failure) {
      error.textContent = failure.message;
      error.scrollIntoView({ block: 'center' });
    }
    chooseLabel.textContent = CHOOSE;
  }

  form.refreshers.push(render);
  const buttons = create('div', { className: 'picture-buttons' }, fileInput, chooseLabel, removeButton);
  return [
    create('p', { className: 'field-label', textContent: field.label }),
    create('div', { className: 'picture-field' }, thumb, create('div', {}, buttons, select, help, error)),
  ];
}
