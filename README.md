# Fan Spinner

16-bit style browser game: first-person grip survival on a giant warehouse fan.

Static HTML / CSS / JS — no build step. Internal render **384×216**, integer nearest-neighbor scale.

## Run locally

```bash
python3 -m http.server 8765
```

Open http://localhost:8765

## GitHub Pages

Settings → Pages → Deploy from branch `main` / root. No build command.

## Controls

- Hold (mouse / touch / Space) to grip
- Release to recover stamina (you slide toward the tip)
- A/D or ←→ or **INWARD** to scoot toward the hub
- Survive speed surges; fall off = game over

Save data: `localStorage` key `fan-spinner-v2`.

## Font

`fonts/press-start-2p-latin-400-normal.woff2` — [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) (SIL OFL). See `fonts/FONT_LICENSE.txt`. In-game HUD also uses a hand-made 5×7 bitmap font.
