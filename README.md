# Star Guardian Orianna GX Mod Addon

A small browser extension that adds starlight effects to web pages, like a burst of blue stars wherever you click and a twinkle on each letter as you type it.
Made as an optional companion to the [Star Guardian Orianna Opera GX mod](https://github.com/xReformed/sg-orianna-gx).

## Features

- A quick burst of white and blue four-point stars on every left click
- Stars spin, drift and fade out in about half a second
- A stardust trail: tiny blue stars drift off the cursor as you move it. The faster you move, the more stars.
- An optional orb companion, after Orianna's Ball: a small 3D teal ball with an owl-like face (gold
  eyes and brows, a pale diamond and a gold beak), a white band and white wings. It turns to look at
  your cursor, trails a little behind it, slowly circles it when you stop, and pulses and lets out a
  few blue and gold stars when you click. Its eyes are open while you move the mouse; when you stop,
  it closes them and dozes until you move again. While it's on screen it bobs, sways, flaps its wings
  and glances about, and light glints off its diamond and eyes. (Off until you switch it on.)
- A small twinkle on each letter as you type it, so it looks like the star is making the letter.
  Deleting or starting a new line twinkles at the text cursor instead.
- Selection stardust: when you select text, a few stars sparkle along the highlight, sweeping through it
  in reading order. Goes with the GX mod's blue text selection.
- Optional twinkling stars: small Star Guardian stars that pop up at random spots around the edges
  of every page, twinkle, fade out and appear somewhere new (off until you switch them on)
- Also works inside embedded frames, such as comment widgets, rich-text editors and embedded videos
- Each effect has its own on/off switch in the toolbar popup
- Never blocks clicks or changes the page
- The moving effects turn themselves off when your system's "reduce motion" setting is on.
  The twinkling stars stay, but hold still in one place and switch on and off without fading.

## Installation

1. Download or clone this repository:
   ```
   git clone https://github.com/xReformed/sg-click-sparkles.git
   ```
2. In Opera GX, open `opera:extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the `sg-click-sparkles` folder (the one with `manifest.json`).
4. Refresh any open web pages and click around.

Also works in other Chromium-based browsers (Chrome, Edge, Brave) through their extensions page.

## Turning effects on or off

Click the addon's star icon in the toolbar (if you don't see it, open the extensions menu and pin it).
Flip any switch to turn that effect on or off. Changes apply to open tabs right away, with no reload,
and are remembered for next time.

## Customizing

Click sparkles: open `sparkles.js` and edit the values at the top, then reload the extension:

| Setting   | What it changes                     |
|-----------|-------------------------------------|
| `COUNT`   | Number of stars per click           |
| `COLORS`  | Star colors                         |
| `LIFE_MS` | How long each star lasts (ms)       |
| `SPEED`   | How far the stars fly               |
| `SIZE`    | Star size in pixels                 |

Stardust cursor trail: open `trail.js` and edit the values at the top:

| Setting          | What it changes                                              |
|------------------|--------------------------------------------------------------|
| `SPACING`        | Pixels the cursor travels per star (smaller means more stars) |
| `COLORS`         | Star colors                                                  |
| `GLOW`           | Glow color around each star                                  |
| `SIZE`           | Smallest and largest star, in pixels                         |
| `LIFE_MS`        | Shortest and longest time a star lasts (ms)                  |
| `SPARKLE_CHANCE` | Share of stars that are a little bigger and twinkle, from `0` to `1` |

Orb companion: open `orb.js` and edit the values at the top:

| Setting         | What it changes                                                   |
|-----------------|-------------------------------------------------------------------|
| `SIZE`          | Width of the orb's sphere in pixels (the wings reach further) |
| `DISTANCE`      | How far from the cursor the orb floats, in pixels                 |
| `FOLLOW_MS`     | How lazily it catches up with the cursor (higher means lazier)    |
| `ORBIT_SECONDS` | How long one circle around the cursor takes when you stop         |
| `REST_AFTER_MS` | How long without movement before it stops circling and hovers in place (ms) |
| `SLEEP_AFTER_MS` | How long the cursor has to stay still before the ball closes its eyes (ms) |
| `TURN`          | How far the ball turns left or right to look at the cursor, in degrees |
| `TILT`          | How far it tips up or down to look at the cursor, in degrees      |
| `BURST`         | Number of stars it lets out when you click                        |
| `COLORS`        | Colors of those stars                                             |
| `GLOW`          | Glow color around those stars                                     |

If you make `SIZE` bigger, raise `DISTANCE` too, so the wings stay clear of the cursor.

Typing sparkles: open `typing.js` and edit the values at the top:

| Setting        | What it changes                              |
|----------------|----------------------------------------------|
| `SIZE`         | Twinkle size, as a share of the text size    |
| `LIFE_MS`      | How long each twinkle lasts (ms)             |
| `GLOW`         | Glow color (pink, to match the focus glow)   |
| `FLECKS`       | Tiny stars that drift up from each twinkle   |
| `FLECK_COLORS` | Colors of those tiny stars                   |
| `MIN_GAP_MS`   | Shortest time between twinkles (ms)          |

Selection stardust: open `selection.js` and edit the values at the top:

| Setting        | What it changes                                                  |
|----------------|------------------------------------------------------------------|
| `PER_PX`       | Pixels of highlighted text per star (smaller means more stars)   |
| `STARS`        | Fewest and most stars per selection                              |
| `COLORS`       | Star colors                                                      |
| `GLOW`         | Glow color around each star                                      |
| `LIFE_MS`      | Shortest and longest time a star lasts (ms)                      |
| `SWEEP_MS`     | How long the sparkle takes to sweep from start to end of the selection (ms) |
| `KEY_PAUSE_MS` | How long to wait after the last key before a keyboard selection sparkles (ms) |

Twinkling stars: open `starfield.js` and edit the values at the top:

| Setting       | What it changes                                                    |
|---------------|--------------------------------------------------------------------|
| `SIDES`       | Which edges get stars, from `"top"`, `"right"`, `"bottom"`, `"left"` |
| `BAND`        | How far in from the edge stars can appear, as a percent of the window's shorter side |
| `STARS`       | Number of stars                                                    |
| `STAR_COLORS` | Star colors                                                        |
| `STAR_SIZE`   | Smallest and largest star, in pixels                               |
| `TWINKLE_MS`  | Shortest and longest twinkle, in ms                                |
| `REST_MS`     | Shortest and longest time a star stays hidden before it appears somewhere new, in ms |
| `FADE_MS`     | How long it fades when you flip the switch (ms)                    |

Colors are written as `#rrggbb`.

## Limitations

- Works on regular websites only. Browsers don't allow extensions on internal pages
  such as the Opera GX start page, settings or `opera://` pages.
- Inside an embedded frame, click and typing stars stay within that frame's area.
- Typing sparkles don't show in editors that draw their own text, such as Google Docs.
- Selection stardust doesn't show for text selected inside input boxes, or in editors that
  draw their own text, such as Google Docs.
- The twinkling stars and the orb companion don't show over a video playing full screen.
- The orb companion stays in the main page. When the cursor is over an embedded frame, such as a
  video player, the orb waits at the frame's edge until the cursor comes back.

## Credits

Made by xReformed.

Unofficial fan project. Not endorsed by or affiliated with Riot Games.
