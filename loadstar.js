// Page-load shooting star: a star streaks along the top of the page while it loads, shedding
// stardust as it goes. It creeps along while the page is still loading, then dashes off the right
// edge once it has finished. Sites that change pages without a full reload (like YouTube or
// GitHub) get a quick streak for each new page too.
// It starts as soon as a page begins to load. Only the top page draws it; it never blocks clicks,
// and it's hidden when printing.
(() => {
  if (window.__sgLoadStar) return;
  window.__sgLoadStar = true;

  if (window !== window.top) return;
  if (
    window.matchMedia &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;

  const TOP = 6;
  const SIZE = 12;
  const TAIL = 220;
  const CREEP = 0.8;
  const CREEP_MS = 1500;
  const DASH_MS = 900;
  const GIVE_UP_MS = 8000;
  const DUST_SPACING = 12;
  const COLORS = ["#ffffff", "#cfeaff", "#a8dcff", "#78c8ff"];
  const GLOW = "#78c8ff";

  const { add, rand, pick, count } = SG_STARS;

  // A four-point sparkle, the same shape as the click sparkles.
  const SPARKLE =
    "clip-path:polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);";
  function div(css) {
    const el = document.createElement("div");
    el.style.cssText = `position:absolute;${css}`;
    return el;
  }

  // A custom tag, so the page's own styles don't reach it, with its parts in a closed shadow root.
  const host = document.createElement("sg-loadstar");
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
    // Just under the stardust canvas, so the dust shows on top of the tail.
    "z-index:2147483646",
  ].join(";");
  const root = host.attachShadow({ mode: "closed" });

  // The tail: a faint haze with a bright thin line along its middle, both fading away behind the
  // star. Their right ends sit on the star, and they're stretched to the tail's current length.
  const haze = div(
    `left:0;top:${TOP - 4}px;width:${TAIL}px;height:8px;border-radius:4px;transform-origin:100% 50%;` +
      "background:linear-gradient(90deg, rgba(120,200,255,0), rgba(120,200,255,0.28));",
  );
  const trail = div(
    `left:0;top:${TOP - 1}px;width:${TAIL}px;height:2px;border-radius:1px;transform-origin:100% 50%;` +
      "background:linear-gradient(90deg, rgba(90,170,255,0), rgba(90,170,255,0.75) 60%, #ffffff);",
  );
  const head = div(`left:${-SIZE / 2}px;top:${TOP - SIZE / 2}px;width:${SIZE}px;height:${SIZE}px;`);
  // A thin blue edge keeps the star visible on white pages. It goes on a wrapper, since the
  // star's own outline would cut it off.
  const star = div("inset:0;filter:drop-shadow(0 0 1px #2f7fe0);");
  star.append(div(`inset:0;background:#ffffff;${SPARKLE}`));
  head.append(
    div(
      `inset:${-SIZE / 2}px;border-radius:50%;` +
        "background:radial-gradient(circle, rgba(168,220,255,0.7), rgba(120,200,255,0) 65%);",
    ),
    star,
  );
  root.append(haze, trail, head);

  let enabled = false;
  let heard = false;
  let loaded = document.readyState === "complete";
  // The streak in progress, if any.
  let run = null;
  let frame = 0;
  let last = 0;

  addEventListener("load", () => {
    loaded = true;
  });

  function begin(waitForLoad) {
    if (!enabled || run) return;
    run = { age: 0, x: 0, tail: 0, dust: 0, waitForLoad, dash: null };
    host.style.opacity = "0";
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function finish() {
    cancelAnimationFrame(frame);
    frame = 0;
    run = null;
    host.remove();
  }

  // Joins the page once it has a body, after the body, so the page's own markup is left as it was
  // written. Until then there's nothing on screen to draw over.
  function attach() {
    const html = document.documentElement;
    if (!html || !document.body) return false;
    if (host.parentNode !== html) html.appendChild(host);
    return true;
  }

  function tick(now) {
    const dt = Math.min(now - last, 50);
    last = now;
    frame = requestAnimationFrame(tick);
    if (!attach()) return;

    const r = run;
    r.age += dt;
    const width = innerWidth;
    const before = r.x;

    // Loaded (or given up waiting): dash for the right edge, faster the further it has come.
    if (!r.dash && (!r.waitForLoad || loaded || r.age > GIVE_UP_MS)) {
      r.dash = { from: r.x, at: r.age, ms: Math.max(350, DASH_MS * (1 - r.x / width)) };
    }
    if (r.dash) {
      const p = Math.min(1, (r.age - r.dash.at) / r.dash.ms);
      // Far enough past the edge that the tail is gone too.
      const gone = width + TAIL + SIZE;
      r.x = r.dash.from + (gone - r.dash.from) * (1 - Math.cos((p * Math.PI) / 2));
      if (p >= 1) return finish();
    } else {
      // Still loading: creep most of the way across, slowing as it goes.
      r.x = Math.max(r.x, CREEP * width * (1 - Math.exp(-r.age / CREEP_MS)));
    }

    // The faster it goes, the longer its tail, never reaching back past the left edge.
    const speed = (r.x - before) / Math.max(dt, 1);
    const tail = Math.min(TAIL, r.x, Math.max(12, speed * 160));
    r.tail += (tail - r.tail) * (1 - Math.exp(-dt / 90));

    // Stardust drifts down from where it has just been.
    r.dust += r.x - before;
    if (r.x > width) r.dust = 0;
    while (r.dust >= DUST_SPACING) {
      r.dust -= DUST_SPACING;
      if (count() > 300) continue;
      add({
        x: r.x - r.dust - rand(0, 4),
        y: TOP + rand(-1, 1.5),
        vx: rand(-0.5, 0.1),
        vy: rand(0.15, 0.8),
        r: rand(1, 2.2),
        rot: rand(0, Math.PI),
        vr: rand(-0.1, 0.1),
        max: rand(450, 850),
        color: pick(COLORS),
        glow: GLOW,
        gravity: 0.015,
        drag: 0.97,
      });
    }

    host.style.opacity = String(Math.min(1, r.age / 150));
    head.style.transform = `translate3d(${r.x.toFixed(1)}px, 0, 0) rotate(${(r.x * 0.6).toFixed(1)}deg)`;
    haze.style.transform = trail.style.transform =
      `translate3d(${(r.x - TAIL).toFixed(1)}px, 0, 0) scaleX(${(r.tail / TAIL).toFixed(3)})`;
  }

  SG_SETTINGS.watch("loadStar", (on) => {
    // The saved setting first arrives as the page starts loading: streak along with it.
    // Switching it on later waits for the next page.
    const first = !heard;
    heard = true;
    enabled = on;
    if (!on) {
      if (run) finish();
      return;
    }
    if (first) begin(true);
  });

  // Sites that change pages without a full reload: a quick streak for each new page, or going
  // back and forward between them. Not when only the part after # changes, or the page just
  // rewrites its own address.
  if (window.navigation) {
    navigation.addEventListener("navigate", (e) => {
      if (!e.destination.sameDocument || e.hashChange) return;
      if (e.navigationType !== "push" && e.navigationType !== "traverse") return;
      const to = new URL(e.destination.url);
      if (to.pathname === location.pathname && to.search === location.search) return;
      begin(false);
    });
  }

  // Coming back to a page the browser kept in memory, with the back or forward button.
  addEventListener("pageshow", (e) => {
    if (e.persisted) begin(false);
  });

  addEventListener("beforeprint", () => {
    host.style.display = "none";
  });
  addEventListener("afterprint", () => {
    host.style.display = "block";
  });
})();
