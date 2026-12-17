# Fan Spinner

16-bit style **first-person** fan-grip survival game. Static HTML/CSS/JS.

**Grip:** hold `A S D F` (left pinky→index) and `J K L ;` (right index→pinky). More fan speed needs more fingers. Too weak and you slowly slip toward the tip — fall only off the end. Arrow keys / **IN** crawl toward the hub.

## Art pipeline

Sprites live in `sprites/**/*.txt` as palette-indexed pixel grids.
`js/spritemap.js` loads them and blits with optional remaps (skin / sleeve / gloves).
Internal resolution **384×216**, integer nearest-neighbor scale.

## Run

```bash
python3 -m http.server 8765
```

Open http://localhost:8765

## GitHub Pages

Deploy `main` from `/` (root). No build step.
