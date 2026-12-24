/* ---------------- Clock ---------------- */
import { byId } from './dom';

const clock = byId('clock', HTMLElement);

function updateClock(): void {
  clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
updateClock();
setInterval(updateClock, 1000);
