// The button that stops the moving picture on the home page.
import { byId } from '../../../shared/dom.js';

const PLAY = 'M3 1l10 6-10 6z';
const PAUSE = 'M2 1h3.5v12H2zM8.5 1H12v12H8.5z';

export function startHero() {
  const button = byId('hero-pause');
  button.addEventListener('click', () => {
    const paused = byId('hero').classList.toggle('still');
    button.setAttribute('aria-label', paused ? 'Play the moving picture' : 'Pause the moving picture');
    button.querySelector('path').setAttribute('d', paused ? PLAY : PAUSE);
  });
}
