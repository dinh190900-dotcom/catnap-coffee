// Reading and writing JSON in the browser. Storage can be full or switched off, so neither may throw.
import { previewContent } from './preview.js';

/** A preview keeps things here instead, so trying the basket does not change the real one. */
const previewMemory = new Map();

export function readStored(key) {
  if (previewContent) return previewMemory.get(key) ?? null;
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

export function store(key, value) {
  if (previewContent) {
    previewMemory.set(key, structuredClone(value));
    return true;
  }
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
