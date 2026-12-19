// Selection stardust: when you select text, a few stars sparkle along the highlight,
// sweeping through it in reading order like a wand passing over it.
(() => {
  if (window.__sgSelection) return;
  window.__sgSelection = true;

  if (
    window.matchMedia &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;

  const PER_PX = 70;
  const STARS = [3, 12];
  const COLORS = ["#ffffff", "#cfeaff", "#a8dcff", "#78c8ff"];
  const GLOW = "#78c8ff";
  const LIFE_MS = [420, 620];
  const SWEEP_MS = 450;
  const KEY_PAUSE_MS = 350;

  const { add, rand, pick, count } = SG_STARS;
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

  let enabled = false;
  SG_SETTINGS.watch("selectionSparkles", (on) => {
    enabled = on;
  });

  // The text nodes a selection covers, in reading order. Starts the walk at the selection's start
  // rather than the top of the page, and gives up after a few thousand nodes on huge selections.
  function* textNodes(range) {
    const root = range.commonAncestorContainer;
    if (root.nodeType === Node.TEXT_NODE) {
      yield root;
      return;
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = range.startContainer;
    if (node.nodeType !== Node.TEXT_NODE) node = node.childNodes[range.startOffset] || node;
    walker.currentNode = node;
    if (node.nodeType !== Node.TEXT_NODE) node = walker.nextNode();
    for (let seen = 0; node && seen < 3000; seen++, node = walker.nextNode()) {
      if (range.comparePoint(node, 0) > 0) return; // starts after the selection ends
      if (range.intersectsNode(node)) yield node;
    }
  }

  // One box per line of selected text that is on screen. Measured per text node, so a selected
  // paragraph gives its lines of text, not the whole paragraph's box with its empty space.
  function lineBoxes(range) {
    const boxes = [];
    const piece = document.createRange();
    for (const node of textNodes(range)) {
      const start = node === range.startContainer ? range.startOffset : 0;
      const end = node === range.endContainer ? range.endOffset : node.length;
      if (end <= start || !/\S/.test(node.data.slice(start, end))) continue;
      piece.setStart(node, start);
      piece.setEnd(node, end);
      for (const r of piece.getClientRects()) {
        const onScreen = r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
        if (onScreen && r.width > 1 && r.height > 1) boxes.push(r);
      }
      if (boxes.length >= 200) break;
    }
    return boxes;
  }

  function twinkle(x, y, lineHeight) {
    add({
      x,
      y,
      vx: rand(-0.15, 0.15),
      vy: rand(-0.35, -0.1),
      r: clamp(lineHeight * 0.3, 3, 9),
      rot: rand(0, Math.PI),
      vr: rand(-0.04, 0.04),
      max: rand(LIFE_MS[0], LIFE_MS[1]),
      shape: "twinkle",
      gravity: 0,
      color: pick(COLORS),
      glow: GLOW,
    });
  }

  function sparkle(range) {
    const boxes = lineBoxes(range);
    const total = boxes.reduce((sum, b) => sum + b.width, 0);
    if (!total) return;
    const stars = clamp(Math.round(total / PER_PX), STARS[0], STARS[1]);

    // Lay all the lines end to end, give each star its own stretch of that length so they
    // spread evenly, and time each one by how far along the selection it sits.
    for (let k = 0; k < stars; k++) {
      let along = ((k + rand(0.2, 0.8)) / stars) * total;
      const delay = (along / total) * SWEEP_MS;
      let box = boxes[0];
      for (box of boxes) {
        if (along <= box.width) break;
        along -= box.width;
      }
      const x = box.left + Math.min(along, box.width);
      const y = box.top + box.height * rand(0.25, 0.75);
      const height = box.height;
      setTimeout(() => {
        if (count() < 300) twinkle(x, y, height);
      }, delay);
    }
  }

  // The selection that last sparkled, so the same one doesn't sparkle twice.
  let last = null;

  function check() {
    if (!enabled) return;
    // Text inside input boxes isn't part of the page's selection, so there's nothing to measure.
    const active = document.activeElement;
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;

    const sel = document.getSelection();
    if (!sel || sel.type !== "Range" || !sel.rangeCount) {
      last = null;
      return;
    }
    const now = [sel.anchorNode, sel.anchorOffset, sel.focusNode, sel.focusOffset];
    if (last && now.every((v, i) => v === last[i])) return;
    last = now;
    sparkle(sel.getRangeAt(0));
  }

  // Mouse: check once the button is released and the selection has settled.
  addEventListener(
    "pointerup",
    (e) => {
      if (enabled && e.isTrusted && e.button === 0) requestAnimationFrame(check);
    },
    { passive: true, capture: true },
  );

  // Keyboard (Shift+arrows, Ctrl+A): check once the keys pause, so growing a selection
  // a letter at a time sparkles once at the end, not on every key.
  let keyTimer = 0;
  addEventListener(
    "keyup",
    (e) => {
      if (!enabled || !e.isTrusted) return;
      clearTimeout(keyTimer);
      keyTimer = setTimeout(check, KEY_PAUSE_MS);
    },
    { passive: true, capture: true },
  );
})();
