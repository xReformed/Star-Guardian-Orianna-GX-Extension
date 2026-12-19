// Toolbar popup: shows each effect's saved on/off state and saves changes as soon as a switch flips.
const { DEFAULTS } = SG_SETTINGS;
const switches = document.querySelectorAll('input[data-key]');

chrome.storage.sync.get(DEFAULTS).then((saved) => {
  for (const input of switches) input.checked = saved[input.dataset.key];
  // Only animate the star knobs after the saved state is shown, so opening the popup doesn't replay them.
  requestAnimationFrame(() => document.body.classList.add('ready'));
});

for (const input of switches) {
  input.addEventListener('change', () => {
    chrome.storage.sync.set({ [input.dataset.key]: input.checked });
  });
}
