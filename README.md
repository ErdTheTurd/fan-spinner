# Fan Spinner

A static browser game: hold onto a giant paper-cutout fan blade as it spins faster and faster. Built with plain HTML, CSS, and JavaScript (no build step).

## Run locally

From this folder, serve the files over HTTP (modules require a server):

```bash
python3 -m http.server 8765
```

Open [http://localhost:8765](http://localhost:8765) in your browser.

Or use any static server (`npx serve .`, etc.).

## GitHub Pages (when the repo is on GitHub)

1. Push this repo to GitHub.
2. In the repository **Settings → Pages**, set **Source** to deploy from branch `main` and folder `/` (root).
3. Save; the site URL will appear on the Pages settings screen.

No build command is required—the game loads from `index.html` at the repo root.

## How to play

- **Hold** (mouse, touch, or Space) to grip the blade. Grip stamina drains faster as the fan speeds up.
- **Release** to let your grip recover, but you **slide outward** toward the tip while loose.
- **← / →** (or A / D) to shift your weight inward (costs a bit of grip).
- Fall off the blade tip → game over. Score = survival time and rotations.

Character, outfit, intro progress, best score, and unlocks are saved in `localStorage`.

## Fonts

`fonts/delicious-handrawn-latin-400-normal.woff2` — [Delicious Handrawn](https://fontsource.org/fonts/delicious-handrawn) (SIL Open Font License). See `fonts/FONT_LICENSE.txt`.

## License

Game code and art: MIT (or your choice when publishing). Font: OFL.