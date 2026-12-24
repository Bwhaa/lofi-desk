/* ---------------- Rain ---------------- */
const rainLayer = document.getElementById('rain-layer');
const DROP_COUNT = 60;
for (let i = 0; i < DROP_COUNT; i++) {
  const d = document.createElement('div');
  d.className = 'rain-drop';
  const left = Math.random() * 100;
  const height = 40 + Math.random() * 60;
  const duration = 1.4 + Math.random() * 1.6;
  const delay = Math.random() * 3;
  d.style.left = left + 'vw';
  d.style.height = height + 'px';
  d.style.animationDuration = duration + 's';
  d.style.animationDelay = delay + 's';
  rainLayer.appendChild(d);
}
