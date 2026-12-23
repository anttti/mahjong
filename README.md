# Mahjong

3D mahjong solitaire in plain JavaScript and three.js. There is no build step.

## Run

Open `index.html` in a browser, or serve the folder:

    npx serve .

To try it on a phone, open the network address that `serve` prints, on the same Wi-Fi. Installing and offline play need HTTPS, see below.

## Files

- `index.html`: markup, styles, panels and script tags
- `layouts.js`: the 12 board layouts and the free-tile rule
- `faces.js`: the tile sets (colours, material) and the canvas drawing of every tile face
- `sw.js`, `manifest.webmanifest`, `icons/`: offline cache and home screen install
- `vendor/`: three.js and fonts
- `game.js`: scene, camera, sound, animation, dealing, hints, input and saving

The scripts are classic scripts that share globals, so keep their order in `index.html`.

## Common changes

- New layout: add an entry to `defs` in `layouts.js`. In `map([...])` each digit is the height of the stack in that cell. A layout must total exactly 144 tiles.
- New tile set: add an entry to `SETS` in `faces.js`, and a preview row in `drawSets()` in `game.js`. For different artwork, branch on the set's `id` in `drawFace()`.

## Dependencies

three.js 0.160.0 and the fonts (Zen Antique, Figtree, Noto Serif TC) are in `vendor/`, so nothing loads from a CDN. Noto Serif TC only contains the characters the tiles use now.

## Install and offline

Upload the whole folder to any HTTPS host; a subfolder works too. Browsers ignore service workers on plain HTTP, except on localhost. After one online visit the game runs offline and can be added to the home screen.

`sw.js` answers from its cache and refreshes it in the background, so a new deploy shows up on the second launch. Add any new file to `FILES` in `sw.js`, or it won't work offline.

`window.claude` in `game.js` is an optional hook used only when the page is hosted as a Claude artifact. It does nothing elsewhere and can be deleted.

Progress is kept in localStorage under `clack-mahjong-1`.
