// Shows what is wrong beside each field. The error of field "x" is in the element "x-error".
import { byId } from '../../shared/dom.js';

const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;

export const emailProblem = (email) =>
  EMAIL.test(email) ? '' : 'Check the email. It should look like name@example.com.';

/** Pass text, or elements when the message holds a button. No message clears the error. */
export function setError(fieldId, ...message) {
  const text = message.filter(Boolean);
  byId(`${fieldId}-error`).replaceChildren(...text);
  if (text.length) byId(fieldId).setAttribute('aria-invalid', 'true');
  else byId(fieldId).removeAttribute('aria-invalid');
}

/**
 * Checks a form against its rules: { fieldId: (value) => 'what is wrong' or '' }.
 * A field that showed an error is checked again while the person types.
 */
export function createValidator(rules) {
  const fields = Object.keys(rules);

  const isRight = (field) => {
    const problem = rules[field](byId(field).value.trim());
    setError(field, problem);
    return !problem;
  };

  for (const field of fields) {
    byId(field).addEventListener('input', () => {
      if (byId(`${field}-error`).textContent) isRight(field);
    });
  }

  return {
    /** True when everything is right. Otherwise the first wrong field gets the focus. */
    check() {
      const wrong = fields.filter((field) => !isRight(field));
      if (wrong.length) byId(wrong[0]).focus();
      return !wrong.length;
    },
    clear: () => fields.forEach((field) => setError(field)),
  };
}
