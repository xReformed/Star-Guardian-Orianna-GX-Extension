// Starfield: small Star Guardian four-point stars twinkling around the edges of the page.
// Each star twinkles once, fades out, rests a moment and then appears somewhere new.
// Only the top page draws them, so they also cover embedded frames without repeating inside them.
// They never block clicks and are hidden when printing.
(() => {
  if (window.__sgStarfield) return;
  window.__sgStarfield = true;

  if (window !== window.top) return;

  const SIDES = ["top", "right", "bottom", "left"];
  const BAND = 2;
  const STARS = 16;
  const STAR_COLORS = ["#ffffff", "#cfeaff", "#a8dcff", "#78c8ff", "#5a85ff"];
  const STAR_SIZE = [5, 11];
  const TWINKLE_MS = [2400, 5200];
  const REST_MS = [300, 2500];
  const FADE_MS = 400;

  const reduceMotion =
    window.matchMedia &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[(Math.random() * list.length) | 0];

  // ("#78c8ff", 0.45) -> "rgba(120, 200, 255, 0.45)"
  function rgba(hex, alpha) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }

  const sides = SIDES.filter((side) => ["top", "right", "bottom", "left"].includes(side));

  // A custom tag, so the page's own styles for divs and the like don't reach it.
  const field = document.createElement("sg-starfield");
  field.setAttribute("aria-hidden", "true");
  field.style.cssText = [
    "all:initial",
    "display:block",
    "position:fixed",
    "inset:0",
    "pointer-events:none",
    // Just under the star canvas, so click and typing stars still show on top.
    "z-index:2147483646",
    "opacity:0",
  ].join(";");

  // The stars live in a closed shadow root, out of reach of the page's styles and scripts.
  const root = field.attachShadow({ mode: "closed" });
  const twinkles = [];

  function addStar() {
    const star = document.createElement("div");
    // A small soft halo, so each star shines a little.
    const halo = document.createElement("div");
    // The same four-point star as the click sparkles and the popup's switches.
    const core = document.createElement("div");
    star.append(halo, core);
    root.append(star);

    // Moves the star to a random spot near a random edge (longer edges more often), with a new
    // size and color. BAND is a share of the window's shorter side (vmin), so stars keep to the
    // edges on any screen and when the window is resized. They're never closer to the edge than
    // their own size, so none get cut off. The star is left hidden; its twinkle brings it in.
    function place() {
      const lengths = sides.map((s) => (s === "top" || s === "bottom" ? innerWidth : innerHeight));
      let r = Math.random() * lengths.reduce((a, b) => a + b, 0);
      let i = 0;
      while (i < sides.length - 1 && r > lengths[i]) r -= lengths[i++];

      const size = rand(STAR_SIZE[0], STAR_SIZE[1]);
      const along = `${rand(2, 98)}%`;
      const depth = `max(${size}px, ${rand(0.15, 1) * BAND}vmin)`;
      const [x, y] = {
        top: [along, depth],
        bottom: [along, `calc(100% - ${depth})`],
        left: [depth, along],
        right: [`calc(100% - ${depth})`, along],
      }[sides[i]];
      const color = pick(STAR_COLORS);

      star.style.cssText =
        `position:absolute;left:${x};top:${y};opacity:0;` +
        `width:${size}px;height:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px;`;
      halo.style.cssText =
        `position:absolute;inset:${-size}px;border-radius:50%;` +
        `background:radial-gradient(circle, ${rgba(color, 0.45)}, transparent 65%);`;
      core.style.cssText =
        `position:absolute;inset:0;background:${color};` +
        "clip-path:polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);";
    }

    place();

    if (reduceMotion) {
      star.style.opacity = String(rand(0.45, 0.9));
      return;
    }

    // Fade in, brighten, grow and turn a quarter, then fade out completely. The star is invisible
    // at both ends, so it can jump to its next spot without being seen. The first twinkle starts
    // at a random point in its cycle, so some stars are already showing when the page opens.
    const duration = rand(TWINKLE_MS[0], TWINKLE_MS[1]);
    const twinkle = star.animate(
      [
        { opacity: 0, transform: "scale(0.5) rotate(0deg)" },
        { opacity: 1, transform: "scale(1) rotate(45deg)" },
        { opacity: 0, transform: "scale(0.5) rotate(90deg)" },
      ],
      { duration, delay: -rand(0, duration), easing: "ease-in-out" },
    );

    // After each twinkle: move somewhere new, rest out of sight for a moment, twinkle again.
    twinkle.onfinish = () => {
      place();
      twinkle.effect.updateTiming({
        duration: rand(TWINKLE_MS[0], TWINKLE_MS[1]),
        delay: rand(REST_MS[0], REST_MS[1]),
      });
      twinkle.currentTime = 0;
      twinkle.play();
    };

    twinkle.pause();
    twinkles.push(twinkle);
  }

  if (sides.length) for (let i = 0; i < STARS; i++) addStar();

  let on = false;

  // Attached to <html> rather than <body>, so a page that transforms or swaps its body
  // can't move or drop it.
  function attach() {
    if (!field.isConnected) document.documentElement.appendChild(field);
    for (const t of twinkles) t.play();
  }

  // Twinkling pauses while the stars are off, so they cost nothing then.
  function detach() {
    field.remove();
    for (const t of twinkles) t.pause();
  }

  // Shows the saved state instantly when the page opens, and fades when the switch is flipped.
  function show(fade) {
    if (on) {
      const wasAttached = field.isConnected;
      attach();
      // Read the style once so fresh stars start hidden and the fade-in plays.
      if (fade && !wasAttached) getComputedStyle(field).opacity;
    }
    field.style.transition = fade ? `opacity ${FADE_MS}ms ease` : "none";
    field.style.opacity = on ? "1" : "0";
    if (!on && !fade) detach();
  }

  field.addEventListener("transitionend", (e) => {
    if (e.target === field && !on) detach();
  });

  let loaded = false;
  SG_SETTINGS.watch("starfield", (value) => {
    on = value;
    show(loaded && !reduceMotion);
    loaded = true;
  });

  // Some sites rebuild the page's top-level elements: put the stars back if they get removed.
  new MutationObserver(() => {
    if (on) attach();
  }).observe(document.documentElement, { childList: true });

  addEventListener("beforeprint", () => {
    field.style.display = "none";
  });
  addEventListener("afterprint", () => {
    field.style.display = "block";
  });
})();
