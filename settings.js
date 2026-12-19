// Settings shared by the toolbar popup and the page effects.
// Each effect has one on/off switch, saved in the browser's extension storage. All start on.
(() => {
  if (globalThis.SG_SETTINGS) return;

  const DEFAULTS = Object.freeze({
    clickSparkles: true,
    cursorTrail: true,
    typingSparkles: true,
    scrollTop: true,
    loadStar: true,
  });

  // Calls fn(on) once the saved value of `key` has loaded, then again whenever it changes
  // (for example when the switch is flipped in the popup), so open tabs update right away.
  function watch(key, fn) {
    chrome.storage.sync.get({ [key]: DEFAULTS[key] })
      .then((saved) => fn(saved[key]))
      .catch(() => {});
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'sync' && key in changes) fn(changes[key].newValue ?? DEFAULTS[key]);
    });
  }

  globalThis.SG_SETTINGS = Object.freeze({ DEFAULTS, watch });
})();
