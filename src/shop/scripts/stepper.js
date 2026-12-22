// The − 1 + control.
import { create } from '../../shared/dom.js';

export function stepper({ value, max, label, onChange }) {
  let current = value;
  const output = create('output');
  const button = (text, ariaLabel, change) =>
    create('button', {
      type: 'button',
      textContent: text,
      ariaLabel,
      on: {
        click: () => {
          current += change;
          update();
          onChange(current);
        },
      },
    });
  const fewer = button('−', `One fewer ${label}`, -1);
  const more = button('+', `One more ${label}`, 1);

  function update() {
    output.textContent = current;
    fewer.disabled = current <= 1;
    more.disabled = current >= max;
  }

  update();
  return create('div', { className: 'stepper' }, fewer, output, more);
}
