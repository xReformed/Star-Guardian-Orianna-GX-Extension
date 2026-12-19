(() => {
  if (globalThis.SG_STARS) return;

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483647;";
  const ctx = canvas.getContext("2d");
  let dpr = 1,
    stars = [],
    running = false,
    last = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[(Math.random() * list.length) | 0];

  // [size, opacity] over a star's life, t from 0 to 1
  const SHAPES = {
    burst: (t) => [t < 0.15 ? t / 0.15 : 1, 1 - t],
    twinkle: (t) => [Math.sin(Math.PI * t), 1],
  };

  function resize() {
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  }

  function drawStar(x, y, r, rot, color, glow, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 8 * dpr;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rr = i % 2 === 0 ? r : r * 0.28;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function add(star) {
    if (!canvas.isConnected)
      (document.body || document.documentElement).appendChild(canvas);
    stars.push({
      vx: 0,
      vy: 0,
      rot: 0,
      vr: 0,
      gravity: 0.035,
      drag: 0.95,
      glow: "#78c8ff",
      shape: "burst",
      ...star,
      life: 0,
    });
    if (!running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    const dt = Math.min(now - last, 50);
    last = now;
    const f = dt / 16.67;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    stars = stars.filter((s) => (s.life += dt) < s.max);
    for (const s of stars) {
      const damp = Math.pow(s.drag, f);
      s.vx *= damp;
      s.vy = s.vy * damp + s.gravity * f;
      s.x += s.vx * f;
      s.y += s.vy * f;
      s.rot += s.vr * f;
      const [size, alpha] = SHAPES[s.shape](s.life / s.max);
      drawStar(
        s.x * dpr,
        s.y * dpr,
        s.r * size * dpr,
        s.rot,
        s.color,
        s.glow,
        alpha,
      );
    }
    if (stars.length) {
      requestAnimationFrame(tick);
    } else {
      running = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  addEventListener("resize", resize, { passive: true });
  resize();

  globalThis.SG_STARS = Object.freeze({
    add,
    rand,
    pick,
    count: () => stars.length,
  });
})();
