# Fan Spinner

16-bit style **first-person** fan-grip survival game. Static HTML/CSS/JS.

**Grip:** hold `A S D F` (left pinky→index) and `J K L ;` (right index→pinky). More fan speed needs more fingers. Too weak and you slowly slip toward the tip — fall only off the end. Arrow keys / **IN** crawl toward the hub.

## Online (PLAY ONLINE)

One room = one fan, up to 5 players, one per blade. CREATE ROOM makes a 4-letter code
(no I/L/O/0/1); JOIN ROOM takes the code, or share `?room=CODE` to auto-join.

- Supabase Realtime only, project `erd-games-multiplayer`, publishable key in `js/online.js`.
  No tables. Channel `fan-spinner:<CODE>`.
- Presence = who's in the room. Oldest player is host and runs the fan
  (`fan` broadcast, 10/s during a round only). Each player sends their own grip
  (`p`, max 10/s, only on change). `start` / `end` bracket a round. Idle lobby sends nothing.
- supabase-js is vendored at `js/vendor/supabase-2.120.1.umd.js` and only loads when you go online.
- Other players are drawn as 3D riders on their blades (`buildRider` in `js/fpv3d.js`)
  using their creator look + outfit (`js/mplook.js`).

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
