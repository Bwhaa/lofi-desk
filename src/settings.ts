/* ---------------- The Settings panel ----------------
 * On wide screens it sits over the timer column and the rest stays usable. On
 * narrow screens it covers everything, so a YouTube video is paused first:
 * YouTube doesn't allow anything on top of its player. */
import { byId } from './dom';
import { pauseVideo } from './youtube';

const dialog = byId('settings-dialog', HTMLDialogElement);
const openBtn = byId('settings-btn', HTMLButtonElement);
const closeBtn = byId('close-settings-btn', HTMLButtonElement);
// Keep in step with the single-column breakpoint in layout.css.
const narrow = window.matchMedia('(max-width: 900px)');

function openSettings(): void {
  if (narrow.matches) {
    pauseVideo();
    dialog.showModal();
  } else {
    dialog.show();
  }
}

openBtn.addEventListener('click', () => {
  if (dialog.open) dialog.close();
  else openSettings();
});
closeBtn.addEventListener('click', () => dialog.close());
narrow.addEventListener('change', () => dialog.close());

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && dialog.open) dialog.close();
});
document.addEventListener('pointerdown', (event) => {
  if (!dialog.open || !(event.target instanceof Node) || openBtn.contains(event.target)) return;
  // A click on the backdrop has the dialog itself as its target.
  if (event.target === dialog || !dialog.contains(event.target)) dialog.close();
});
