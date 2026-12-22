// Scatters beans, paws and leaves behind the shelves, clear of words and drawings.
import { selectAll } from '../../../shared/dom.js';

const CLEARANCE = 29;
const ATTEMPTS = 5000;
const TEXT_AND_DRAWINGS = '.cat, b, small, .menu-group h2, .shelf svg, .plank, .price-tag, .badge';
const DRAWINGS = 'svg, .plank, .price-tag, .badge';

/** The same seed always gives the same pattern, so it does not jump when a page opens again. */
function randomFrom(seed) {
  let state = seed;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
  next();
  return next;
}

function areasToAvoid(panel, frame) {
  const boxesOf = (element) => {
    if (element.matches(DRAWINGS)) return [...element.getClientRects()];
    const range = document.createRange();
    range.selectNodeContents(element);
    return [...range.getClientRects()];
  };
  return selectAll(TEXT_AND_DRAWINGS, panel)
    .flatMap(boxesOf)
    .map((box) => ({
      left: box.left - frame.left - CLEARANCE,
      top: box.top - frame.top - CLEARANCE,
      right: box.right - frame.left + CLEARANCE,
      bottom: box.bottom - frame.top + CLEARANCE,
    }));
}

function drawPattern(pattern, index) {
  const frame = pattern.getBoundingClientRect();
  if (!frame.width) return; // this page is hidden

  const panel = pattern.parentNode;
  const random = randomFrom(index + 7);
  const avoid = areasToAvoid(panel, frame);
  const gap = Number(pattern.dataset.gap) * (frame.width < 861 ? 0.72 : 1);
  const defs = pattern.querySelector('defs');
  const shape = defs.querySelector(`[data-season=${panel.dataset.season}]`) || defs.firstElementChild;

  selectAll(':scope > g', pattern).forEach((old) => old.remove());
  const placed = [];
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const x = random() * frame.width;
    const y = random() * frame.height;
    const covers = avoid.some((area) => x > area.left && x < area.right && y > area.top && y < area.bottom);
    if (covers || placed.some((other) => Math.hypot(other.x - x, other.y - y) < gap)) continue;

    placed.push({ x, y });
    const angle = (random() * 90 - 45).toFixed();
    const scale = (0.85 + random() * 0.3).toFixed(2);
    const copy = shape.cloneNode(true);
    copy.setAttribute(
      'transform',
      `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle}) scale(${scale})`,
    );
    pattern.append(copy);
  }
}

export const drawPatterns = () => selectAll('.pattern').forEach(drawPattern);

export function startPatterns() {
  let drawnAt = 0;
  window.addEventListener('resize', () => {
    if (window.innerWidth === drawnAt) return; // a phone hiding its address bar
    drawnAt = window.innerWidth;
    drawPatterns();
  });
  document.fonts.ready.then(drawPatterns);
}
