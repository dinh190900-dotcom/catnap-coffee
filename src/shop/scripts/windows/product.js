// A product: choose the size or colour and how many, then add it to the basket.
import { byId, create } from '../../../shared/dom.js';
import { money } from '../../../shared/money.js';
import { addToBasket, MAX_EACH } from '../basket/basket.js';
import { renderBasket, showBasket } from '../basket/basket-window.js';
import { optionGroups, unitPrice } from '../content.js';
import { productPicture } from '../pictures.js';
import { stepper } from '../stepper.js';
import { closeDetail, factList, openDetail, ROOMY_VIEW } from './detail.js';

function optionField(group, index, onChoose) {
  const choice = (name, position) =>
    create(
      'label',
      {},
      create('input', {
        type: 'radio',
        name: `option-${index}`,
        checked: position === 0,
        on: { change: () => onChoose(name) },
      }),
      create('span', { textContent: name }),
    );
  return create(
    'fieldset',
    { className: 'option' },
    create('legend', { textContent: group.title }),
    create('div', {}, ...group.names.map(choice)),
  );
}

export function openProduct(product) {
  const groups = optionGroups(product);
  const options = groups.map((group) => group.names[0]);
  let quantity = 1;

  const picture = () => {
    const drawing = productPicture(product, options);
    drawing.setAttribute('viewBox', ROOMY_VIEW);
    return drawing;
  };

  const choose = (index, name) => {
    options[index] = name;
    byId('detail-price').textContent = money(unitPrice(product, options));
    byId('detail-picture').replaceChildren(picture());
  };

  const message = create('p', { className: 'hint', role: 'status' });
  const add = () => {
    const alreadyThere = addToBasket(product.id, options, quantity);
    if (alreadyThere) {
      message.textContent = `We send up to ${MAX_EACH} of each. You already have ${alreadyThere} in your basket.`;
      message.scrollIntoView({ block: 'nearest' }); // on a small phone it is below the screen
      return;
    }
    renderBasket();
    closeDetail();
    showBasket();
  };

  openDetail({
    name: product.name,
    text: product.text,
    note: money(unitPrice(product, options)),
    picture: picture(),
    className: 'for-product',
    body: [
      factList(product.facts),
      ...groups.map((group, index) => optionField(group, index, (name) => choose(index, name))),
      create(
        'div',
        { className: 'buy-row' },
        stepper({ value: 1, max: MAX_EACH, label: product.name, onChange: (value) => (quantity = value) }),
        create('button', {
          type: 'button',
          className: 'button',
          textContent: 'Add to basket',
          on: { click: add },
        }),
      ),
      message,
    ],
  });
}
