/* ---------------- Theme and the Settings panel ---------------- */
import { byId } from './dom';
import { store } from './store';

const THEME_KEY = 'lofi-desk-theme';
const settingsOverlay = byId('settings-overlay', HTMLElement);
const themeToggleBtn = byId('theme-toggle-btn', HTMLButtonElement);
const closeSettingsBtn = byId('close-settings-btn', HTMLButtonElement);
const themeOptions = [...document.querySelectorAll<HTMLButtonElement>('.theme-option')];

function applyTheme(requested: string | null | undefined): void {
  const known = themeOptions.some((option) => option.dataset.theme === requested);
  const name = known && requested ? requested : 'default';
  document.body.dataset.theme = name;
  store.setText(THEME_KEY, name);
  themeOptions.forEach((option) => option.classList.toggle('active', option.dataset.theme === name));
}

function setSettingsOpen(open: boolean): void {
  settingsOverlay.classList.toggle('open', open);
  settingsOverlay.setAttribute('aria-hidden', String(!open));
}

applyTheme(store.getText(THEME_KEY));

themeToggleBtn.addEventListener('click', () => setSettingsOpen(true));
closeSettingsBtn.addEventListener('click', () => setSettingsOpen(false));
themeOptions.forEach((button) => {
  button.addEventListener('click', () => applyTheme(button.dataset.theme));
});
settingsOverlay.addEventListener('click', (event) => {
  if (event.target === settingsOverlay) setSettingsOpen(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setSettingsOpen(false);
});
