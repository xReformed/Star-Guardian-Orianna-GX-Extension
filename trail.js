// Stardust cursor trail: tiny blue stars come off the cursor as it moves, drift down and fade.
// A star is dropped every SPACING pixels the cursor travels, so faster movement leaves more stars.
(() => {
  if (window.__sgTrail) return;
  window.__sgTrail = true;

  if (
    window.matchMedia &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;

  const SPACING = 14;
  const COLORS = ["#ffffff", "#cfeaff", "#a8dcff", "#78c8ff", "#5a85ff"];
  const GLOW = "#78c8ff";
  const SIZE = [1.5, 3.2];
  const LIFE_MS = [450, 800];
  const SPARKLE_CHANCE = 0.12;

  const { add, rand, pick, count } = SG_STARS;

  // Where the cursor was at the previous move, and how far it has gone since the last star.
  let last = null;
  let sinceStar = 0;

  let enabled = false;
  SG_SETTINGS.watch("cursorTrail", (on) => {
    enabled = on;
    last = null;
  });

  function drop(x, y) {
    // Now and then a slightly bigger star that twinkles instead of fading straight out.
    const sparkle = Math.random() < SPARKLE_CHANCE;
    add({
      x: x + rand(-2, 2),
      y: y + rand(-2, 2),
      vx: rand(-0.35, 0.35),
      vy: rand(-0.5, 0.1),
      r: sparkle ? rand(3.5, 4.8) : rand(SIZE[0], SIZE[1]),
      rot: rand(0, Math.PI),
      vr: rand(-0.08, 0.08),
      max: rand(LIFE_MS[0], LIFE_MS[1]) * (sparkle ? 1.3 : 1),
      gravity: 0.025,
      drag: 0.96,
      shape: sparkle ? "twinkle" : "burst",
      color: pick(COLORS),
      glow: GLOW,
    });
  }

  addEventListener(
    "pointermove",
    (e) => {
      // Mouse and pen only: a finger dragging on a touch screen is usually scrolling.
      if (!enabled || !e.isTrusted || e.pointerType === "touch") return;
      const now = performance.now();
      const x = e.clientX;
      const y = e.clientY;

      // Start fresh after a pause or a jump (the cursor left this page or frame and came
      // back somewhere else), so no line of stars appears between the two spots.
      const prev = last;
      last = { x, y, at: now };
      if (!prev || now - prev.at > 120) {
        sinceStar = 0;
        return;
      }
      const dx = x - prev.x;
      const dy = y - prev.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist > 400) return;
      if (count() > 250) return;

      // Drop stars evenly along the path since the last move, every SPACING pixels.
      let at = SPACING - sinceStar;
      while (at <= dist) {
        drop(prev.x + (dx * at) / dist, prev.y + (dy * at) / dist);
        at += SPACING;
      }
      sinceStar = dist - (at - SPACING);
    },
    { passive: true, capture: true },
  );
})();
