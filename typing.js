(() => {
  if (window.__sgTyping) return;
  window.__sgTyping = true;

  if (
    window.matchMedia &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;

  const SIZE = 0.34;
  const LIFE_MS = 380;
  const GLOW = "#ff8fd8";
  const FLECKS = 2;
  const FLECK_COLORS = ["#ffffff", "#ffd6f2", "#d9c8ff", "#cfeaff"];
  const MIN_GAP_MS = 40;

  const { add, rand, pick, count } = SG_STARS;

  let enabled = false;
  SG_SETTINGS.watch("typingSparkles", (on) => {
    enabled = on;
  });

  const TEXT_TYPES = new Set([
    "text",
    "search",
    "url",
    "tel",
    "password",
    "email",
    "number",
  ]);

  const MIRROR_PROPS = [
    "direction",
    "fontStyle",
    "fontVariant",
    "fontWeight",
    "fontStretch",
    "fontSize",
    "fontFamily",
    "fontFeatureSettings",
    "fontKerning",
    "lineHeight",
    "letterSpacing",
    "wordSpacing",
    "textAlign",
    "textTransform",
    "textIndent",
    "tabSize",
    "wordBreak",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
  ];

  const DOT = String.fromCharCode(0x2022);
  const ZERO_WIDTH = String.fromCharCode(0x200b);

  const px = (v) => parseFloat(v) || 0;
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

  function lineHeight(cs) {
    const lh = parseFloat(cs.lineHeight);
    return Number.isNaN(lh) ? px(cs.fontSize) * 1.2 : lh;
  }

  function caretIndex(el) {
    try {
      const i =
        el.selectionDirection === "backward"
          ? el.selectionStart
          : el.selectionEnd;
      if (i != null) return i;
    } catch {}
    return el.value.length;
  }

  // The character just before the caret, or "" if there is none or it's a line break.
  function lastChar(text) {
    const ch = [...text.slice(-2)].pop() || "";
    return ch === "\n" || ch === "\r" ? "" : ch;
  }

  // Inputs and textareas don't expose where their text is drawn, so lay the
  // text out again in a hidden copy with the same font and width and measure
  // the letter just typed (or, with no letter, the caret).
  // Borders and padding come from the computed style: for <input>, Chrome's
  // clientLeft/clientWidth describe the inner text area, not the box.
  function fieldSpot(el, onLetter) {
    const cs = getComputedStyle(el);
    const isInput = el instanceof HTMLInputElement;
    const pos = caretIndex(el);
    const shown = (s) =>
      el.type === "password" ? DOT.repeat([...s].length) : s;

    const box = el.getBoundingClientRect();
    const borderL = px(cs.borderLeftWidth);
    const borderT = px(cs.borderTopWidth);
    const padX = px(cs.paddingLeft) + px(cs.paddingRight);
    const padY = px(cs.paddingTop) + px(cs.paddingBottom);
    const contentW = isInput
      ? box.width - borderL - px(cs.borderRightWidth) - padX
      : el.clientWidth - padX;

    const before = el.value.slice(0, pos);
    const letter = onLetter ? lastChar(before) : "";

    const mirror = document.createElement("div");
    for (const p of MIRROR_PROPS) mirror.style[p] = cs[p];
    Object.assign(mirror.style, {
      display: "block",
      position: "absolute",
      top: "0",
      left: "-9999px",
      visibility: "hidden",
      boxSizing: "content-box",
      border: "0",
      margin: "0",
      width: `${contentW}px`,
      whiteSpace: isInput ? "pre" : cs.whiteSpace,
      overflowWrap: isInput ? "normal" : cs.overflowWrap,
    });
    mirror.textContent = shown(before.slice(0, before.length - letter.length));
    const marker = document.createElement("span");
    marker.style.cssText = "display:inline;position:static;";
    // With no letter, a zero-width space marks the caret without moving any text.
    marker.textContent = shown(letter) || ZERO_WIDTH;
    mirror.append(marker, shown(el.value.slice(pos)));
    document.documentElement.appendChild(mirror);
    const m = mirror.getBoundingClientRect();
    const r = marker.getBoundingClientRect();
    mirror.remove();

    const fontSize = px(cs.fontSize);
    const x = box.left + borderL + (r.left - m.left) + r.width / 2 - el.scrollLeft;
    if (!isInput) {
      const y =
        box.top + borderT + (r.top - m.top) + r.height / 2 - el.scrollTop;
      return { x, y, box, fontSize };
    }
    const contentTop = box.top + borderT + px(cs.paddingTop);
    const contentH = box.height - borderT - px(cs.borderBottomWidth) - padY;
    return { x, y: contentTop + contentH / 2, box, fontSize };
  }

  function editableSpot(host, onLetter) {
    const root = host.getRootNode();
    const sel =
      (root.getSelection && root.getSelection()) || document.getSelection();
    if (!sel || !sel.rangeCount) return null;
    const caret = sel.getRangeAt(0).cloneRange();
    caret.collapse(false);
    const box = host.getBoundingClientRect();
    const node = caret.startContainer;
    const offset = caret.startOffset;
    const styled =
      node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    const fontSize = px(getComputedStyle(styled || host).fontSize);

    if (onLetter && node.nodeType === Node.TEXT_NODE) {
      const letter = lastChar(node.data.slice(0, offset));
      if (letter) {
        const range = document.createRange();
        range.setStart(node, offset - letter.length);
        range.setEnd(node, offset);
        const r = range.getBoundingClientRect();
        if (r.width || r.height) {
          return {
            x: r.left + r.width / 2,
            y: r.top + r.height / 2,
            box,
            fontSize,
          };
        }
      }
    }

    const r = caret.getClientRects()[0];
    if (r && (r.width || r.height)) {
      return { x: r.left, y: r.top + r.height / 2, box, fontSize };
    }

    // An empty line has no text to measure: use the element the caret sits in.
    let line = node;
    if (line.nodeType === Node.ELEMENT_NODE) {
      line = line.childNodes[offset] || line;
    }
    if (line.nodeType !== Node.ELEMENT_NODE) line = line.parentElement;
    if (!line) return null;
    const lr = line.getBoundingClientRect();
    const lcs = getComputedStyle(line);
    return {
      x: lr.left + px(lcs.paddingLeft),
      y: lr.top + px(lcs.paddingTop) + lineHeight(lcs) / 2,
      box,
      fontSize,
    };
  }

  function spotOf(el, onLetter) {
    if (el instanceof HTMLTextAreaElement) return fieldSpot(el, onLetter);
    if (el instanceof HTMLInputElement) {
      return TEXT_TYPES.has(el.type) ? fieldSpot(el, onLetter) : null;
    }
    if (el instanceof HTMLElement && el.isContentEditable) {
      return editableSpot(el, onLetter);
    }
    return null;
  }

  let lastAt = 0;

  function twinkle(el, onLetter) {
    const now = performance.now();
    if (now - lastAt < MIN_GAP_MS || count() > 300) return;
    const spot = spotOf(el, onLetter);
    if (!spot) return;
    lastAt = now;

    const { box } = spot;
    const x = clamp(spot.x, box.left, box.right);
    const y = clamp(spot.y, box.top, box.bottom);

    add({
      x,
      y,
      r: clamp(spot.fontSize * SIZE, 3, 14),
      max: LIFE_MS,
      shape: "twinkle",
      color: "#ffffff",
      glow: GLOW,
      gravity: 0,
      vr: 0.03,
    });
    for (let i = 0; i < FLECKS; i++) {
      add({
        x: x + rand(-2, 2),
        y,
        vx: rand(-0.7, 0.7),
        vy: rand(-1.3, -0.5),
        r: rand(1.4, 2.4),
        rot: rand(0, Math.PI),
        vr: rand(-0.1, 0.1),
        max: rand(350, 550),
        gravity: 0,
        drag: 0.93,
        color: pick(FLECK_COLORS),
        glow: GLOW,
      });
    }
  }

  // Measure on the next frame, once the browser has scrolled the box to keep
  // the caret in view. Several input events in one frame make one twinkle.
  // Typed letters get the star on the letter; deletes and new lines, on the caret.
  let pending = null;

  addEventListener(
    "input",
    (e) => {
      if (!enabled || !e.isTrusted) return;
      const first = !pending;
      pending = {
        el: e.composedPath()[0],
        onLetter: (e.inputType || "").startsWith("insert"),
      };
      if (!first) return;
      requestAnimationFrame(() => {
        const { el, onLetter } = pending;
        pending = null;
        twinkle(el, onLetter);
      });
    },
    { passive: true, capture: true },
  );
})();
