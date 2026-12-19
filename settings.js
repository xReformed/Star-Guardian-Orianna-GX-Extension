// Settings shared by the toolbar popup and the page effects.
// Each effect has one on/off switch, saved in the browser's extension storage.
// All start on except the orb companion and the twinkling stars, which are on screen all the time
// and so wait to be asked for.
(() => {
  if (globalThis.SG_SETTINGS) return;

  const DEFAULTS = Object.freeze({
    clickSparkles: true,
    cursorTrail: true,
    orb: false,
    typingSparkles: true,
    selectionSparkles: true,
    loadStar: true,
    starfield: false,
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
