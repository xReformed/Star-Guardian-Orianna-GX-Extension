# Star Guardian Orianna GX Mod Addon

A small browser extension that adds starlight effects to web pages, like a burst of blue stars wherever you click and a twinkle on each letter as you type it.
Made as an optional companion to the [Star Guardian Orianna Opera GX mod](https://github.com/xReformed/sg-orianna-gx).

## Features

- A quick burst of white and blue four-point stars on every left click
- Stars spin, drift and fade out in about half a second
- A small twinkle on each letter as you type it, so it looks like the star is making the letter.
  Deleting or starting a new line twinkles at the text cursor instead.
- Also works inside embedded frames, such as comment widgets, rich-text editors and embedded videos
- Each effect has its own on/off switch in the toolbar popup
- Never blocks clicks or changes the page
- Turns itself off when your system's "reduce motion" setting is on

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

Typing sparkles: open `typing.js` and edit the values at the top:

| Setting        | What it changes                              |
|----------------|----------------------------------------------|
| `SIZE`         | Twinkle size, as a share of the text size    |
| `LIFE_MS`      | How long each twinkle lasts (ms)             |
| `GLOW`         | Glow color (pink, to match the focus glow)   |
| `FLECKS`       | Tiny stars that drift up from each twinkle   |
| `FLECK_COLORS` | Colors of those tiny stars                   |
| `MIN_GAP_MS`   | Shortest time between twinkles (ms)          |

## Limitations

- Works on regular websites only. Browsers don't allow extensions on internal pages
  such as the Opera GX start page, settings or `opera://` pages.
- Inside an embedded frame, the stars stay within that frame's area.
- Typing sparkles don't show in editors that draw their own text, such as Google Docs.

## Credits

Made by xReformed.

Unofficial fan project. Not endorsed by or affiliated with Riot Games.
