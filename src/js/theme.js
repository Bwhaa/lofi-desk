/* ---------------- Theme ---------------- */
const THEME_KEY = 'lofi-desk-theme';
const settingsOverlay = document.getElementById('settings-overlay');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const closeSettingsBtn = document.getElementById('close-settings-btn');
const themeOptions = [...document.querySelectorAll('.theme-option')];

function applyTheme(themeName) {
  const name = themeName || 'default';
  document.body.dataset.theme = name;
  localStorage.setItem(THEME_KEY, name);

  themeOptions.forEach((option) => {
    const active = option.dataset.theme === name;
    option.classList.toggle('active', active);
  });
}

function openSettings() {
  settingsOverlay.classList.add('open');
  settingsOverlay.setAttribute('aria-hidden', 'false');
}

function closeSettings() {
  settingsOverlay.classList.remove('open');
  settingsOverlay.setAttribute('aria-hidden', 'true');
}

const savedTheme = localStorage.getItem(THEME_KEY) || 'default';
applyTheme(savedTheme);

themeToggleBtn.addEventListener('click', () => {
  openSettings();
});

closeSettingsBtn.addEventListener('click', () => {
  closeSettings();
});

themeOptions.forEach((button) => {
  button.addEventListener('click', () => {
    applyTheme(button.dataset.theme);
  });
});

settingsOverlay.addEventListener('click', (event) => {
  if (event.target === settingsOverlay) {
    closeSettings();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeSettings();
  }
});
