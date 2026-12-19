// Orb companion: a small winged ball, after Orianna's Ball, that floats along with the cursor.
// It's drawn as a 3D model: a teal sphere with an owl-like face (gold eyes and brows, a pale
// diamond and a gold beak), a white band round its lower half, and white wings on white caps at
// its sides. It stays close to the cursor, like a pet on your shoulder: it trails a little behind
// as you move, and when you stop it settles on its perch just beside the arrow's tip. It turns to
// look at the cursor while its eyes are open; when the cursor rests, it closes them and dozes.
// While it's on screen it bobs, sways, flaps its wings and glances about, and light glints off its
// diamond and eyes. When you click, it pulses and lets out a few stars. It fades out when the
// cursor leaves the page.
// Only the top page draws it, so there's never more than one. It never blocks clicks.
(() => {
  if (window.__sgOrb) return;
  window.__sgOrb = true;

  if (window !== window.top) return;
  if (
    window.matchMedia &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;

  const SIZE = 32;
  const DISTANCE = 30;
  const PERCH = -20;
  const FOLLOW_MS = 70;
  const SLEEP_AFTER_MS = 1200;
  const TURN = 30;
  const TILT = 18;
  const BURST = 6;
  const COLORS = ["#ffffff", "#c8f2ff", "#6fd6f5", "#f3cf6e"];
  const GLOW = "#5cc8ff";

  const { add, rand, pick } = SG_STARS;
  const TAU = Math.PI * 2;
  const RAD = Math.PI / 180;

  // ---- building blocks ----
  // Everything is built element by element (no HTML strings), so it works on every site.

  const NS = "http://www.w3.org/2000/svg";
  function svg(tag, attrs = {}, ...children) {
    const el = document.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    el.append(...children);
    return el;
  }
  const shape = (attrs) => svg("path", attrs);
  const stop = (offset, color, opacity = 1) =>
    svg("stop", { offset, "stop-color": color, "stop-opacity": opacity });
  function div(css) {
    const el = document.createElement("div");
    el.style.cssText = `position:absolute;${css}`;
    return el;
  }
  // A four-point sparkle, the same shape as the click sparkles.
  const SPARKLE =
    "clip-path:polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);";
  const OUTLINE = "#6e4216";
  const TEAL_EDGE = "#0d4a72";
  const WHITE_EDGE = "rgba(96,108,175,0.6)";

  // ---- the 3D model ----
  // The ball is a sphere 100 units across, centred on the origin, scaled down to SIZE pixels on
  // screen. Points are [x, y, z]: x points right, y down and z toward you. The shapes on the ball
  // are drawn as they look when it faces you, then lifted onto the sphere, so they bend round it
  // as it turns.

  const R = 50;
  const lift = ([x, y]) => [x, y, Math.sqrt(Math.max(0, R * R - x * x - y * y))];

  // Outlines in that front view, as lists of [x, y] points.
  function bezier(points, steps = 10) {
    const out = [];
    for (let i = 1; i <= steps; i++) {
      // Repeatedly blend neighbouring control points until one is left.
      let pts = points;
      while (pts.length > 1) {
        pts = pts.slice(1).map((p, j) => [0, 1].map((k) => pts[j][k] + (p[k] - pts[j][k]) * (i / steps)));
      }
      out.push(pts[0]);
    }
    return out;
  }
  // A start point followed by curves, each given as its control points and end point.
  function curve(start, ...segments) {
    const pts = [start];
    for (const seg of segments) pts.push(...bezier([pts.at(-1), ...seg]));
    return pts;
  }
  // An ellipse (a circle when rx equals ry), turned by `turn` degrees.
  function ellipse(cx, cy, rx, ry = rx, turn = 0, steps = 32) {
    const c = Math.cos(turn * RAD);
    const s = Math.sin(turn * RAD);
    return Array.from({ length: steps }, (_, i) => {
      const x = Math.cos((i / steps) * TAU) * rx;
      const y = Math.sin((i / steps) * TAU) * ry;
      return [cx + x * c - y * s, cy + x * s + y * c];
    });
  }
  // A polygon with extra points along its sides, so they can bend round the sphere.
  function polygon(corners, step = 3) {
    const pts = [];
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let j = 0; j < n; j++) pts.push([0, 1].map((k) => a[k] + ((b[k] - a[k]) * j) / n));
    });
    return pts;
  }
  // The outline around a set of [x, y] points, as if a rubber band were stretched round them.
  function hull(points) {
    const pts = points.map(([x, y]) => [x, y]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => {
      const h = [];
      for (const p of list) {
        while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
        h.push(p);
      }
      h.pop();
      return h;
    };
    return [...half(pts), ...half(pts.slice().reverse())];
  }

  // Which way the ball faces, in radians: yaw turns its face right, pitch tips it down.
  let yaw = 0;
  let pitch = 0;
  let cosYaw = 1;
  let sinYaw = 0;
  let cosPitch = 1;
  let sinPitch = 0;
  // How far its eyes have closed: 0 is wide awake, 1 is shut.
  let drowsy = 0;
  function turn3([x, y, z]) {
    const y1 = y * cosPitch + z * sinPitch;
    const z1 = z * cosPitch - y * sinPitch;
    return [x * cosYaw + z1 * sinYaw, y1, z1 * cosYaw - x * sinYaw];
  }
  // Where a turned point on the sphere shows on screen. One that has gone round the back is drawn
  // at the sphere's edge, so shapes wrap round the edge instead of showing through.
  function flatten([x, y, z]) {
    if (z >= 0) return [x, y];
    const k = R / (Math.hypot(x, y) || 1);
    return [x * k, y * k];
  }
  const onSphere = (p) => flatten(turn3(p));
  const xy = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const line = (pts, closed) => "M" + pts.map(xy).join("L") + (closed ? "Z" : "");

  // Shapes painted on the sphere, redrawn as it turns. `parts` is a list of [outline, closed];
  // every element given gets the same outline.
  const painted = [];
  function paint(parts, ...els) {
    painted.push({ parts: parts.map(([pts, closed]) => [pts.map(lift), closed]), els });
    return els;
  }

  // ---- drawing the ball ----

  // A line drawn three times: a dark edge, the colour, and a thin highlight along it.
  const trim = (color, edge, width) => [
    shape({ fill: "none", stroke: edge, "stroke-width": width + 3, "stroke-linecap": "round", opacity: 0.6 }),
    shape({ fill: "none", stroke: color, "stroke-width": width, "stroke-linecap": "round" }),
    shape({ fill: "none", stroke: "#ffffff", "stroke-width": 1.2, opacity: 0.45 }),
  ];

  const seams = paint(
    [
      [curve([-36, -34], [[-30, -16], [-42, 0]]), false],
      [curve([36, -34], [[30, -16], [42, 0]]), false],
    ],
    shape({ fill: "none", stroke: "rgba(12,80,125,0.35)", "stroke-width": 1.5 }),
  );

  // The white band round the lower half: the circle where a tilted plane cuts the sphere.
  const BAND_TILT = 36 * RAD;
  const BAND_DROP = 16;
  const bandRadius = Math.sqrt(R * R - BAND_DROP * BAND_DROP);
  const BAND = Array.from({ length: 96 }, (_, i) => {
    const a = (i / 96) * TAU;
    const along = Math.sin(a) * bandRadius;
    return [
      Math.cos(a) * bandRadius,
      BAND_DROP * Math.cos(BAND_TILT) + along * Math.sin(BAND_TILT),
      along * Math.cos(BAND_TILT) - BAND_DROP * Math.sin(BAND_TILT),
    ];
  });
  const band = trim("url(#sgo-white)", WHITE_EDGE, 12.5);
  // Only the part of the band facing you is drawn, from the edge on one side to the other.
  function bandOutline() {
    const pts = BAND.map(turn3);
    const n = pts.length;
    let mid = 0;
    pts.forEach((p, i) => {
      if (p[2] > pts[mid][2]) mid = i;
    });
    const run = [pts[mid]];
    for (const dir of [1, -1]) {
      for (let i = 1; i < n / 2; i++) {
        const p = pts[(mid + dir * i + n) % n];
        if (dir > 0) run.push(p);
        else run.unshift(p);
        if (p[2] < 0) break;
      }
    }
    return line(run.map(flatten), false);
  }

  const plate = paint(
    [[polygon([[-6, 38.5], [6, 38.5], [6, 43.5], [-6, 43.5]], 2), true]],
    shape({ fill: "url(#sgo-gold)", stroke: OUTLINE, "stroke-width": 1 }),
  );

  // Gold brows that meet in a point above the diamond, like an owl's.
  const brows = paint(
    [[curve([-46, -4], [[-42, -26], [-22, -24]], [[-7, -23], [0, -42]], [[7, -23], [22, -24]], [[42, -26], [46, -4]]), false]],
    ...trim("url(#sgo-gold)", OUTLINE, 7),
  );

  // The gold eyes, each with a streak of light that sweeps across it now and then, and gold lids
  // that close over it.
  const EYE_X = 23;
  const EYE_Y = 4;
  const EYE_R = 13.5;
  function drawEye(cx, id) {
    const rim = shape({ fill: "url(#sgo-gold)", stroke: OUTLINE, "stroke-width": 1.5 });
    const disc = shape({ fill: "url(#sgo-disc)", stroke: "rgba(110,66,22,0.6)", "stroke-width": 1.5 });
    const highlight = shape({ fill: "#ffffff", opacity: 0.55 });
    // The same outline as the disc, so the streak and lids only show on the disc.
    const lens = shape({});
    const streak = svg("rect", { x: -3.5, y: -22, width: 7, height: 44, fill: "url(#sgo-streak)" });
    // Only the lids' edges fall inside the disc, so only those get the dark line.
    const lid = () => shape({ fill: "url(#sgo-lid)", stroke: OUTLINE, "stroke-width": 2.4, "stroke-linejoin": "round" });
    const upper = lid();
    const lower = lid();
    paint([[ellipse(cx, EYE_Y, 18), true]], rim);
    paint([[ellipse(cx, EYE_Y, EYE_R), true]], disc, lens);
    paint([[ellipse(cx - 5, EYE_Y - 6, 5, 3, -30, 16), true]], highlight);
    return {
      els: [rim, disc, highlight],
      clip: svg("clipPath", { id }, lens),
      shine: svg("g", { "clip-path": `url(#${id})` }, streak),
      lids: svg("g", { "clip-path": `url(#${id})` }, lower, upper),
      upper,
      lower,
      streak,
      cx,
      centre: lift([cx, EYE_Y]),
    };
  }
  // The lids' edges dip a little in the middle, so a closed eye is a gentle curve, like ‿.
  const LID_SAG = 4;
  // How far each lid's edge sits from the middle of the eye when it's open.
  const LID_OPEN = EYE_R + LID_SAG + 2;
  // Moves an eye's lids: 0 is open, 1 is closed. Each lid's edge comes in from above or below
  // until the two meet across the middle.
  function drawLids(eye, closed) {
    const reach = EYE_R + 3;
    const gap = LID_OPEN * (1 - closed);
    const edge = (offset) =>
      Array.from({ length: 13 }, (_, i) => {
        const x = -reach + (i / 12) * reach * 2;
        return [eye.cx + x, EYE_Y + offset + LID_SAG * (1 - (x / reach) ** 2)];
      });
    // Each lid runs from its edge out past the disc; the disc's outline trims it to shape.
    const far = LID_OPEN + LID_SAG + 2;
    const upper = [...edge(-gap), [eye.cx + reach, EYE_Y - far], [eye.cx - reach, EYE_Y - far]];
    const lower = [...edge(gap), [eye.cx + reach, EYE_Y + far], [eye.cx - reach, EYE_Y + far]];
    eye.upper.setAttribute("d", line(upper.map((p) => onSphere(lift(p))), true));
    eye.lower.setAttribute("d", line(lower.map((p) => onSphere(lift(p))), true));
  }
  const eyeLeft = drawEye(-EYE_X, "sgo-eye-left");
  const eyeRight = drawEye(EYE_X, "sgo-eye-right");

  // The pale diamond on the forehead, and the gold beak between the eyes.
  const DIAMOND_CENTRE = lift([0, -18]);
  const diamond = [
    ...paint(
      [[polygon([[0, -32], [10, -18], [0, -4], [-10, -18]]), true]],
      shape({ fill: "url(#sgo-diamond)", stroke: "#ffffff", "stroke-width": 1, "stroke-linejoin": "round" }),
    ),
    ...paint(
      [[polygon([[0, -26], [5, -18], [0, -10], [-5, -18]]), true]],
      shape({ fill: "none", stroke: "rgba(40,150,200,0.55)", "stroke-width": 0.8 }),
    ),
  ];
  const beak = [
    ...paint(
      [[polygon([[0, 9], [7, 22], [0, 30], [-7, 22]]), true]],
      shape({ fill: "url(#sgo-gold)", stroke: OUTLINE, "stroke-width": 1.2, "stroke-linejoin": "round" }),
    ),
    ...paint([[polygon([[0, 9], [7, 22], [0, 22]]), true]], shape({ fill: "#ffffff", opacity: 0.3 })),
  ];

  // The white caps on the ball's sides, and the wings fixed to them. Each cap is a short, thick
  // disc set into the sphere, facing out and a little forward. `sign` is -1 for the left side.
  const CAP_R = 15;
  const front = svg("g");
  const back = svg("g");
  function drawSide(sign) {
    const side = sign < 0 ? "left" : "right";
    const out = [sign * Math.sin(70 * RAD), 0, Math.cos(70 * RAD)];
    const across = [out[2], 0, -out[0]];
    // A circle in the cap's plane, `depth` units out from the ball's centre.
    const circle = (depth, r, steps = 24) =>
      Array.from({ length: steps }, (_, i) => {
        const c = Math.cos((i / steps) * TAU) * r;
        const s = Math.sin((i / steps) * TAU) * r;
        return [out[0] * depth + s * across[0], 1 + c, out[2] * depth + s * across[2]];
      });
    const inner = circle(51, CAP_R);
    const outer = circle(57, CAP_R);
    const gem = circle(57.6, 4.5, 16);
    // Three white blades, swept up and back, given as they look on the left wing facing you.
    // They're stored as distance out from the wing's root and distance down.
    const feathers = [
      curve([-42, -14], [[-54, -34], [-74, -50], [-96, -56]], [[-84, -40], [-70, -20], [-46, -2]]),
      curve([-44, -4], [[-60, -18], [-80, -26], [-98, -28]], [[-86, -14], [-68, -2], [-46, 6]]),
      curve([-45, 4], [[-58, 2], [-74, 6], [-88, 14]], [[-74, 20], [-58, 18], [-46, 12]]),
    ].map((pts) => pts.map(([x, y]) => [-x - 46, y - 1]));
    const root = [out[0] * 54, 1, out[2] * 54];

    const blades = feathers.map(() =>
      shape({ fill: `url(#sgo-wing-${side})`, stroke: WHITE_EDGE, "stroke-width": 1.5, "stroke-linejoin": "round" }),
    );
    const capEl = shape({ fill: "url(#sgo-white)", stroke: WHITE_EDGE, "stroke-width": 1.2, "stroke-linejoin": "round" });
    const faceEl = shape({ fill: "url(#sgo-cap-face)", stroke: WHITE_EDGE, "stroke-width": 1 });
    const gemEl = shape({ fill: "url(#sgo-gold)", stroke: OUTLINE, "stroke-width": 1 });
    const group = svg("g", {}, ...blades, capEl, faceEl, gemEl);

    // `flap` lifts the wing tips and `sweep` swings them back, both in radians.
    return function draw(flap, sweep) {
      const wing = [sign * Math.cos(sweep), 0, -Math.sin(sweep)];
      const cf = Math.cos(flap);
      const sf = Math.sin(flap);
      feathers.forEach((pts, i) => {
        const placed = pts.map(([s, t]) => {
          const along = s * cf + t * sf;
          return turn3([root[0] + along * wing[0], root[1] + t * cf - s * sf, root[2] + along * wing[2]]);
        });
        blades[i].setAttribute("d", line(placed, true));
      });
      capEl.setAttribute("d", line(hull([...inner, ...outer].map(turn3)), true));
      // The side turned toward you is drawn in front of the sphere, the other behind it.
      const facing = turn3(out)[2] > 0;
      faceEl.style.display = gemEl.style.display = facing ? "" : "none";
      if (facing) {
        faceEl.setAttribute("d", line(outer.map(turn3), true));
        gemEl.setAttribute("d", line(gem.map(turn3), true));
      }
      const layer = facing ? front : back;
      if (group.parentNode !== layer) layer.appendChild(group);
    };
  }
  const drawLeft = drawSide(-1);
  const drawRight = drawSide(1);

  const model = svg(
    "svg",
    {
      viewBox: "-110 -80 220 160",
      width: 220,
      height: 160,
      style: "position:absolute;left:-110px;top:-80px;overflow:visible;",
    },
    svg(
      "defs",
      {},
      svg("radialGradient", { id: "sgo-sphere", cx: "35%", cy: "25%", r: "80%" },
        stop(0, "#b9f1fc"), stop(0.3, "#55c6e8"), stop(0.7, "#2196c9"), stop(1, "#11618f")),
      // Shading laid over the painted shapes, so they darken toward the edge like the sphere.
      svg("radialGradient", { id: "sgo-shade", cx: "38%", cy: "32%", r: "68%" },
        stop(0, "#06284f", 0), stop(0.65, "#06284f", 0.06), stop(1, "#06284f", 0.5)),
      svg("linearGradient", { id: "sgo-gold", x1: 0, y1: 0, x2: 1, y2: 1 },
        stop(0, "#fff0c2"), stop(0.35, "#f1c56f"), stop(0.7, "#cf8f3c"), stop(1, "#9a6427")),
      svg("radialGradient", { id: "sgo-disc", cx: "38%", cy: "32%", r: "75%" },
        stop(0, "#fff3c0"), stop(0.35, "#f2c967"), stop(0.75, "#c48a33"), stop(1, "#8f5c1f")),
      // The lids are a duller gold than the eyes, without their shine.
      svg("linearGradient", { id: "sgo-lid", x1: 0, y1: 0, x2: 0, y2: 1 },
        stop(0, "#e2b765"), stop(0.5, "#c48d42"), stop(1, "#9c6a2c")),
      svg("linearGradient", { id: "sgo-white", x1: 0, y1: 0, x2: 0, y2: 1 },
        stop(0, "#ffffff"), stop(0.55, "#e4e8f8"), stop(1, "#b9c0e6")),
      svg("radialGradient", { id: "sgo-cap-face", cx: "40%", cy: "35%", r: "70%" },
        stop(0, "#ffffff"), stop(1, "#d3d9f2")),
      svg("linearGradient", { id: "sgo-diamond", x1: 0, y1: 0, x2: 1, y2: 1 },
        stop(0, "#effcff"), stop(0.5, "#a6e9fa"), stop(1, "#5cc6e8")),
      svg("linearGradient", { id: "sgo-streak", x1: 0, y1: 0, x2: 1, y2: 0 },
        stop(0, "#ffffff", 0), stop(0.5, "#ffffff", 0.85), stop(1, "#ffffff", 0)),
      // Wings are white at the root and pale lavender at the tips.
      svg("linearGradient", { id: "sgo-wing-left", x1: 1, y1: 1, x2: 0, y2: 0 },
        stop(0, "#ffffff"), stop(0.55, "#eef1fd"), stop(1, "#c3cdf2")),
      svg("linearGradient", { id: "sgo-wing-right", x1: 0, y1: 1, x2: 1, y2: 0 },
        stop(0, "#ffffff"), stop(0.55, "#eef1fd"), stop(1, "#c3cdf2")),
      svg("clipPath", { id: "sgo-clip" }, svg("circle", { r: R })),
      eyeLeft.clip,
      eyeRight.clip,
    ),
    back,
    svg("circle", { r: R, fill: "url(#sgo-sphere)" }),
    ...seams,
    svg("g", { "clip-path": "url(#sgo-clip)" }, ...band),
    ...plate,
    ...brows,
    ...eyeLeft.els,
    ...eyeRight.els,
    eyeLeft.shine,
    eyeRight.shine,
    eyeLeft.lids,
    eyeRight.lids,
    ...diamond,
    ...beak,
    // The light doesn't move as the ball turns, so the shading, gloss and rim stay put.
    svg("circle", { r: R, fill: "url(#sgo-shade)" }),
    svg("ellipse", { cx: -20, cy: -38, rx: 9, ry: 4.5, transform: "rotate(-30 -20 -38)", fill: "#ffffff", opacity: 0.5 }),
    svg("circle", { cx: 24, cy: -38, r: 2.5, fill: "#ffffff", opacity: 0.4 }),
    svg("circle", { r: R - 0.75, fill: "none", stroke: TEAL_EDGE, "stroke-width": 1.5, opacity: 0.7 }),
    front,
  );

  // A glint over the diamond, moved to wherever the diamond has turned to.
  const glintSpot = div("left:0;top:0;");
  const glint = div(`left:-12px;top:-12px;width:24px;height:24px;background:#ffffff;opacity:0;${SPARKLE}`);
  glintSpot.append(glint);

  // A streak of light crosses each eye early in every cycle of SHINE_MS.
  const SHINE_MS = 4200;
  const SHINE_SWEEP_MS = 920;
  function shine(eye, now, delay) {
    const p = (((now - delay) % SHINE_MS) + SHINE_MS) % SHINE_MS / SHINE_SWEEP_MS;
    eye.streak.style.display = p < 1 ? "" : "none";
    if (p >= 1) return;
    const eased = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
    const [x, y] = onSphere(eye.centre);
    eye.streak.setAttribute(
      "transform",
      `translate(${(x + (-1.5 + 3.4 * eased) * EYE_R).toFixed(1)} ${y.toFixed(1)}) rotate(30)`,
    );
  }

  // Redraws the ball for the way it faces now, with its wings at this point in their beat.
  function draw(now) {
    cosYaw = Math.cos(yaw);
    sinYaw = Math.sin(yaw);
    cosPitch = Math.cos(pitch);
    sinPitch = Math.sin(pitch);
    for (const { parts, els } of painted) {
      const d = parts.map(([pts, closed]) => line(pts.map(onSphere), closed)).join("");
      for (const el of els) el.setAttribute("d", d);
    }
    const bandD = bandOutline();
    for (const el of band) el.setAttribute("d", bandD);
    // Wings beat every 900 ms: tips up and down, and a little forward and back.
    const beat = (now / 900) * TAU;
    drawLeft((3 + 9 * Math.sin(beat)) * RAD, (24 + 8 * Math.cos(beat)) * RAD);
    drawRight((3 + 9 * Math.sin(beat)) * RAD, (24 + 8 * Math.cos(beat)) * RAD);
    shine(eyeLeft, now, 1200);
    shine(eyeRight, now, 1330);
    // Ease the lids in and out, so they start and stop gently.
    const closed = drowsy * drowsy * (3 - 2 * drowsy);
    drawLids(eyeLeft, closed);
    drawLids(eyeRight, closed);
    const [gx, gy, gz] = turn3(DIAMOND_CENTRE);
    glintSpot.style.transform = `translate(${gx.toFixed(1)}px, ${gy.toFixed(1)}px)`;
    glintSpot.style.visibility = gz > 0 ? "visible" : "hidden";
  }

  // ---- assembling the orb ----

  // A custom tag, so the page's own styles don't reach it. It sits at the top-left corner and
  // is moved with a transform, which the browser can do without re-laying out the page.
  const host = document.createElement("sg-orb");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = [
    "all:initial",
    "display:block",
    "position:fixed",
    "left:0",
    "top:0",
    "width:0",
    "height:0",
    "pointer-events:none",
    // Just under the star canvas, so the orb's stars show on top of it.
    "z-index:2147483646",
    "opacity:0",
    "transition:opacity 300ms ease",
    "will-change:transform",
  ].join(";");

  // The parts live in a closed shadow root, out of reach of the page's styles and scripts.
  const root = host.attachShadow({ mode: "closed" });

  // A soft shadow below the ball, which shrinks and fades as the ball bobs up.
  const shadow = div(
    `left:${-SIZE * 0.5}px;top:${SIZE * 0.62}px;width:${SIZE}px;height:${SIZE * 0.24}px;border-radius:50%;` +
      "background:radial-gradient(closest-side, rgba(0,0,0,0.3), transparent);",
  );
  // The ripple a click sends out.
  const wave = div(
    `left:${-SIZE * 0.6}px;top:${-SIZE * 0.6}px;width:${SIZE * 1.2}px;height:${SIZE * 1.2}px;` +
      "box-sizing:border-box;border-radius:50%;border:2px solid rgba(150,225,255,0.9);opacity:0;",
  );
  const bob = div("left:0;top:0;");
  const sway = div("left:0;top:0;");
  const pulse = div("left:0;top:0;");
  const art = div(`left:0;top:0;transform:scale(${SIZE / 100});`);

  art.append(model, glintSpot);
  pulse.append(art);
  sway.append(pulse);
  bob.append(sway);
  root.append(shadow, wave, bob);
  draw(0);

  // ---- idle animation ----
  // The turning, wings and eye shine are redrawn each frame while the orb is on screen. The rest
  // only changes transforms and opacity, which the browser animates without redrawing the page.
  // It all pauses when the orb is hidden.

  const forever = (duration, extra = {}) => ({ duration, iterations: Infinity, ...extra });
  const swing = (duration) => forever(duration, { direction: "alternate", easing: "ease-in-out" });

  const idle = [
    // Float gently up and down, and tilt a little from side to side.
    bob.animate([{ transform: "translateY(-2.5px)" }, { transform: "translateY(2.5px)" }], swing(1100)),
    shadow.animate(
      [{ opacity: 0.6, transform: "scale(0.85)" }, { opacity: 1, transform: "scale(1.05)" }],
      swing(1100),
    ),
    sway.animate([{ transform: "rotate(-4deg)" }, { transform: "rotate(4deg)" }], swing(2300)),
    // Light glints off the diamond now and then.
    glint.animate(
      [
        { opacity: 0, transform: "scale(0.3) rotate(0deg)" },
        { opacity: 1, transform: "scale(1.1) rotate(45deg)", offset: 0.12 },
        { opacity: 0, transform: "scale(0.3) rotate(90deg)", offset: 0.26 },
        { opacity: 0, transform: "scale(0.3) rotate(90deg)" },
      ],
      forever(3000),
    ),
  ];
  for (const a of idle) a.pause();

  // ---- following the cursor ----

  let enabled = false;
  let cursor = null;
  let pos = null;
  // Where around the cursor the orb sits, in radians: 0 is to the right, PI / 2 is below.
  // It starts on its perch.
  let angle = PERCH * RAD;
  // The cursor's recent speed and direction, in pixels per millisecond.
  let vx = 0;
  let vy = 0;
  let lastEvent = null;
  let lastMoveAt = 0;
  let frame = 0;
  let lastFrame = 0;

  // The signed shortest turn from angle b to angle a.
  const turn = (a, b) => ((((a - b) % TAU) + TAU * 1.5) % TAU) - Math.PI;

  function follow(dt, now) {
    const moving = now - lastMoveAt < 200;
    if (!moving) {
      vx *= 0.9;
      vy *= 0.9;
    }
    if (moving && Math.hypot(vx, vy) > 0.12) {
      // Moving: swing round to the side opposite the direction of travel, so it trails behind.
      const behind = Math.atan2(-vy, -vx);
      angle += turn(behind, angle) * (1 - Math.exp(-dt / 180));
    } else {
      // Still: go round to its perch beside the arrow's tip and settle there.
      angle += turn(PERCH * RAD, angle) * (1 - Math.exp(-dt / 250));
    }

    // It keeps to a slightly flattened circle round the cursor, so it goes round the tip to get
    // from one side to the other instead of crossing over it.
    const targetX = cursor.x + Math.cos(angle) * DISTANCE;
    const targetY = cursor.y + Math.sin(angle) * DISTANCE * 0.7;
    const ease = 1 - Math.exp(-dt / FOLLOW_MS);
    pos.x += (targetX - pos.x) * ease;
    pos.y += (targetY - pos.y) * ease;

    // A little bigger when it comes round the front (below the cursor), smaller behind.
    const scale = 1 + Math.sin(angle) * 0.12;
    host.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) scale(${scale})`;
  }

  // Open its eyes while the cursor moves, and close them once it has been still a while.
  // They open quickly and close slowly.
  function blink(dt, now) {
    if (now - lastMoveAt < SLEEP_AFTER_MS) drowsy = Math.max(0, drowsy - dt / 150);
    else drowsy = Math.min(1, drowsy + dt / 600);
  }

  // Turn to look at the cursor, glancing about a little. As its eyes close it stops watching
  // the cursor and bows its head a little, as if dozing.
  function look(dt, now) {
    // Measured against its distance from the cursor, so it turns as far whether it sits near or far.
    const toward = (d, most) => most * RAD * Math.tanh(d / (Math.max(DISTANCE, 20) * 1.3));
    const awake = 1 - drowsy;
    const wantYaw = toward(cursor.x - pos.x, TURN) * awake + 0.12 * Math.sin(now / 1900);
    const wantPitch =
      toward(cursor.y - pos.y, TILT) * awake + 10 * RAD * drowsy + 0.07 * Math.sin(now / 2700);
    const ease = 1 - Math.exp(-dt / 160);
    yaw += (wantYaw - yaw) * ease;
    pitch += (wantPitch - pitch) * ease;
  }

  function tick(now) {
    const dt = Math.min(now - lastFrame, 50);
    lastFrame = now;
    follow(dt, now);
    blink(dt, now);
    look(dt, now);
    draw(now);
    frame = requestAnimationFrame(tick);
  }

  // Attached to <html> rather than <body>, so a page that transforms or swaps its body
  // can't move or drop it.
  function wake() {
    if (!host.isConnected) document.documentElement.appendChild(host);
    host.style.opacity = "1";
    for (const a of idle) a.play();
    if (!frame) {
      lastFrame = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  // The cursor left the page, or the orb was switched off: fade out and stop animating.
  // It reappears beside the cursor when the cursor comes back.
  function hide() {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const a of idle) a.pause();
    host.style.opacity = "0";
    cursor = null;
    pos = null;
    lastEvent = null;
    // It comes back wide awake.
    drowsy = 0;
  }

  addEventListener(
    "pointermove",
    (e) => {
      // Mouse and pen only: touch screens have no cursor to follow.
      if (!enabled || !e.isTrusted || e.pointerType === "touch") return;
      const now = performance.now();
      const x = e.clientX;
      const y = e.clientY;
      if (lastEvent && now - lastEvent.at < 100) {
        const dt = Math.max(now - lastEvent.at, 1);
        vx += ((x - lastEvent.x) / dt - vx) * 0.25;
        vy += ((y - lastEvent.y) / dt - vy) * 0.25;
      }
      lastEvent = { x, y, at: now };
      lastMoveAt = now;
      cursor = { x, y };
      if (!pos) {
        pos = { x: x + Math.cos(angle) * DISTANCE, y: y + Math.sin(angle) * DISTANCE * 0.7 };
        host.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
      }
      wake();
    },
    { passive: true, capture: true },
  );

  // Click: the orb pulses, its diamond flashes, a ripple spreads from it, and it lets out a few stars.
  addEventListener(
    "pointerdown",
    (e) => {
      if (!enabled || !e.isTrusted || e.button !== 0 || !pos) return;
      // A click counts as activity, so a dozing orb opens its eyes.
      lastMoveAt = performance.now();
      wake();
      pulse.animate(
        [{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }],
        { duration: 380, easing: "ease-out" },
      );
      glint.animate(
        [
          { opacity: 1, transform: "scale(1.5) rotate(0deg)" },
          { opacity: 0, transform: "scale(0.3) rotate(45deg)" },
        ],
        { duration: 450, easing: "ease-out" },
      );
      wave.animate(
        [
          { opacity: 1, transform: "scale(0.6)" },
          { opacity: 0, transform: "scale(2.6)" },
        ],
        { duration: 520, easing: "ease-out" },
      );
      for (let i = 0; i < BURST; i++) {
        const dir = (i / BURST) * TAU + rand(-0.3, 0.3);
        const speed = rand(1.2, 2.6);
        add({
          x: pos.x,
          y: pos.y,
          vx: Math.cos(dir) * speed,
          vy: Math.sin(dir) * speed,
          r: rand(2, 4),
          rot: rand(0, Math.PI),
          vr: rand(-0.12, 0.12),
          max: rand(400, 650),
          color: pick(COLORS),
          glow: GLOW,
        });
      }
    },
    { passive: true, capture: true },
  );

  // Leaving the page for the browser's own bar or another window. Moving onto an embedded
  // frame doesn't count: the orb waits at the frame's edge instead.
  document.documentElement.addEventListener("mouseleave", () => {
    if (enabled) hide();
  });

  SG_SETTINGS.watch("orb", (on) => {
    enabled = on;
    if (!on) {
      hide();
      host.remove();
    }
  });

  // Some sites rebuild the page's top-level elements: put the orb back if it gets removed.
  new MutationObserver(() => {
    if (enabled && pos && !host.isConnected) document.documentElement.appendChild(host);
  }).observe(document.documentElement, { childList: true });

  addEventListener("beforeprint", () => {
    host.style.display = "none";
  });
  addEventListener("afterprint", () => {
    host.style.display = "block";
  });
})();
