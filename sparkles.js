(() => {
  if (window.__sgSparkles) return;
  window.__sgSparkles = true;

  if (
    window.matchMedia &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;

  const COUNT = 10;
  const COLORS = ["#ffffff", "#cfeaff", "#a8dcff", "#78c8ff", "#5a85ff"];
  const GLOW = "#78c8ff";
  const LIFE_MS = [450, 700];
  const SPEED = [1.6, 4.0];
  const SIZE = [3, 7];

  const { add, rand, pick } = SG_STARS;

  let enabled = false;
  SG_SETTINGS.watch("clickSparkles", (on) => {
    enabled = on;
  });

  function burst(x, y) {
    add({ x, y, r: 9, max: 260, color: "#ffffff", glow: GLOW });
    for (let i = 0; i < COUNT; i++) {
      const ang = (i / COUNT) * Math.PI * 2 + rand(-0.25, 0.25);
      const sp = rand(SPEED[0], SPEED[1]);
      add({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        r: rand(SIZE[0], SIZE[1]),
        rot: rand(0, Math.PI),
        vr: rand(-0.12, 0.12),
        max: rand(LIFE_MS[0], LIFE_MS[1]),
        color: pick(COLORS),
        glow: GLOW,
      });
    }
  }

  addEventListener(
    "pointerdown",
    (e) => {
      if (!enabled || e.button !== 0) return;
      burst(e.clientX, e.clientY);
    },
    { passive: true, capture: true },
  );
})();
