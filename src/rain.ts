/* ---------------- Rain ---------------- */
import { byId } from './dom';

const DROP_COUNT = 60;
const rainLayer = byId('rain-layer', HTMLElement);

for (let i = 0; i < DROP_COUNT; i++) {
  const drop = document.createElement('div');
  drop.className = 'rain-drop';
  drop.style.left = `${Math.random() * 100}vw`;
  drop.style.height = `${40 + Math.random() * 60}px`;
  drop.style.animationDuration = `${1.4 + Math.random() * 1.6}s`;
  drop.style.animationDelay = `${Math.random() * 3}s`;
  rainLayer.appendChild(drop);
}
