// Small helpers for the data that the admin page edits.

export const copy = (value) => structuredClone(value);

/** Reads and writes with a path, such as "choice.items" or "photos.0.text". */
export const getAt = (object, path) => path.split('.').reduce((part, key) => part[key], object);

export function setAt(object, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  keys.reduce((part, key) => part[key], object)[last] = value;
}
