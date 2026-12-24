/* ---------------- Theme ---------------- */
import { store } from './store';

const THEME_KEY = 'lofi-desk-theme';
const themeOptions = [...document.querySelectorAll<HTMLButtonElement>('.theme-option')];

function applyTheme(requested: string | null | undefined): void {
  const known = themeOptions.some((option) => option.dataset.theme === requested);
  const name = known && requested ? requested : 'default';
  document.body.dataset.theme = name;
  store.setText(THEME_KEY, name);
  themeOptions.forEach((option) => {
    const active = option.dataset.theme === name;
    option.classList.toggle('active', active);
    option.setAttribute('aria-pressed', String(active));
  });
}

applyTheme(store.getText(THEME_KEY));

themeOptions.forEach((button) => {
  button.addEventListener('click', () => applyTheme(button.dataset.theme));
});
