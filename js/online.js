/**
 * Online rooms: one room = one fan, up to 5 players, one per blade.
 *
 * Transport is Supabase Realtime only (no tables):
 *   presence  - who is in the room (id, name, look, join time)
 *   broadcast - "start" / "fan" / "p" / "end" messages
 *
 * The oldest player in presence is the host. The host runs the fan (angle,
 * speed, round clock) and sends it ~10x a second during a round. Everyone
 * owns their own grip/slip/fall and sends it ~10x a second, only when it
 * changes. Nothing is sent while a room sits idle in the lobby.
 */
import { loadSave } from "./storage.js";
import { drawFont } from "./font.js";
import { PAL } from "./palette.js";
import { paintCharacter, mountPreview } from "./character.js";
import { riderLookFrom, headColors } from "./mplook.js";
import { makeRiderLook } from "./fpv3d.js";
import { blip, blipOk, unlockAudio } from "./audio.js";

const SB_URL = "https://vlubgmlvelzqghlotiex.supabase.co";
// Publishable (client-safe) key only.
const SB_KEY = "sb_publishable_nRs2SxPif7sDkQE3kk0tcA_OW2QTHQG";
const SB_SCRIPT = "js/vendor/supabase-2.120.1.umd.js";
const PREFIX = "fan-spinner:";
const MAX_PLAYERS = 5;
const SEATS = 5;
// no I, L, O, 0, 1
export const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LEN = 4;
const SEND_MS = 100;
const COUNTDOWN = 3;
const SESSION_KEY = "fan-spinner-room";

export function makeRoomCode() {
  const b = new Uint8Array(CODE_LEN);
  crypto.getRandomValues(b);
  let s = "";
  for (const x of b) s += CODE_CHARS[x % CODE_CHARS.length];
  return s;
}

export function cleanCode(raw) {
  return String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .split("")
    .filter((c) => CODE_CHARS.includes(c))
    .join("")
    .slice(0, CODE_LEN);
}

let sbLoad = null;
function loadSupabase() {
  if (window.supabase?.createClient) return Promise.resolve(window.supabase);
  if (!sbLoad) {
    sbLoad = new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = SB_SCRIPT;
      s.onload = () => (window.supabase?.createClient ? res(window.supabase) : rej(new Error("no supabase")));
      s.onerror = () => {
        sbLoad = null;
        rej(new Error("load failed"));
      };
      document.head.appendChild(s);
    });
  }
  return sbLoad;
}

const popcount4 = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);

// ---- fan sim (host only) ----------------------------------------------------
function newSim() {
  return { a: 0, w: 0.3, t: 0, ph: "count", c: COUNTDOWN, boost: 0, surge: 12, sw: 0 };
}
function stepSim(s, dt) {
  if (s.ph === "count") {
    s.c -= dt;
    s.w = 0.3 + (COUNTDOWN - Math.max(0, s.c)) * 0.1;
    if (s.c <= 0) {
      s.ph = "play";
      s.c = 0;
      s.t = 0;
    }
  } else if (s.ph === "play") {
    s.t += dt;
    s.surge -= dt;
    s.sw = s.surge <= 2 && s.surge > 0 ? 1 : 0;
    if (s.surge <= 0) {
      s.boost = 1.8;
      s.surge = 10 + Math.random() * 6;
    }
    s.boost = Math.max(0, s.boost - dt * 0.9);
    s.w = 0.6 + s.t * 0.085 + s.boost;
  } else {
    s.w = Math.max(0, s.w - dt * 1.5);
    s.sw = 0;
  }
  s.a += s.w * dt;
}

// ---- little pixel drawing helpers -------------------------------------------
function textCanvas(canvas, rows, { scale = 2, pad = 4, bg = null } = {}) {
  // rows: [{ text, color, scale }]
  const w = Math.max(...rows.map((r) => r.text.length * 6 * (r.scale || scale) - (r.scale || scale))) + pad * 2;
  const h = rows.reduce((n, r) => n + 7 * (r.scale || scale) + 4, 0) - 4 + pad * 2;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  } else ctx.clearRect(0, 0, w, h);
  let y = pad;
  for (const r of rows) {
    const sc = r.scale || scale;
    const tw = r.text.length * 6 * sc - sc;
    const x = Math.round((w - tw) / 2);
    if (r.shadow) drawFont(ctx, r.text, x + sc, y + sc, r.shadow, sc);
    drawFont(ctx, r.text, x, y, r.color || PAL["1"], sc);
    y += 7 * sc + 4;
  }
  canvas.style.width = w * 2 + "px";
  canvas.style.height = h * 2 + "px";
}

let charTmp = null;
function headPortrait(canvas, character, outfit, empty) {
  canvas.width = 30;
  canvas.height = 26;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = empty ? PAL["7"] : PAL["8"];
  ctx.fillRect(0, 0, 30, 26);
  if (empty) {
    ctx.fillStyle = PAL.B;
    for (let x = 0; x < 30; x += 3) ctx.fillRect(x, 25 - (x % 6 === 0 ? 1 : 0), 2, 1);
    drawFont(ctx, "?", 12, 9, PAL.B, 1);
    return;
  }
  // wallpaper pinstripe + sun patch, like the creator corner
  ctx.fillStyle = PAL["7"];
  for (let x = 2; x < 30; x += 6) ctx.fillRect(x, 0, 1, 26);
  ctx.fillStyle = PAL["9"];
  ctx.fillRect(21, 2, 6, 9);
  if (!charTmp) {
    charTmp = document.createElement("canvas");
    charTmp.width = 32;
    charTmp.height = 48;
  }
  const t = charTmp.getContext("2d");
  t.imageSmoothingEnabled = false;
  t.clearRect(0, 0, 32, 48);
  paintCharacter(t, 0, 0, character, outfit, 1, 0);
  ctx.drawImage(charTmp, 1, 0, 30, 26, 0, 1, 30, 26);
}

// top-down fan with a head on each taken blade
function drawLobbyFan(canvas, rot, seats) {
  const S = canvas.width;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(S, S);
  const px = new Uint32Array(img.data.buffer);
  const hex = (h) => {
    const n = parseInt(h.slice(1), 16);
    return ((255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | ((n >> 16) & 255)) >>> 0;
  };
  const C = {};
  for (const k of ["1", "2", "3", "4", "5", "7", "8", "9", "A", "B", "C", "H", "I", "J"]) C[k] = hex(PAL[k]);
  const cx = S / 2 - 0.5, cy = S / 2 - 0.5;
  const id = new Uint8Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const dx = x - cx, dy = y - cy;
      const r = Math.hypot(dx, dy);
      // carpet far below
      let col = ((x >> 2) + (y >> 2)) & 1 ? C.A : C.B;
      if (((x * 7 + y * 13) % 23) === 0) col = C.C;
      let k = 0;
      for (let b = 0; b < SEATS; b++) {
        const a = rot + (b * 2 * Math.PI) / SEATS;
        const ux = Math.sin(a), uy = -Math.cos(a);
        const along = dx * ux + dy * uy;
        const across = -dx * uy + dy * ux;
        const half = 5 + along * 0.06;
        if (along > 9 && along < S / 2 - 5 && Math.abs(across) < half) {
          k = 10 + b;
          const g = Math.floor((across + 8) / 2.2 + Math.sin(along * 0.35 + b) * 0.6);
          col = across > half - 1.5 ? C["5"] : across < -half + 1.2 ? C["2"] : g % 3 === 0 ? C["3"] : C["4"];
          if (along > 9 && along < 22 && Math.abs(across) < 2) col = along < 20 ? C.I : C.H;
        }
      }
      if (r < 10) {
        k = 1;
        col = r > 8.6 ? C.H : r < 3 ? C.J : dx + dy < -2 ? C.J : C.I;
      }
      px[i] = col;
      id[i] = k;
    }
  }
  // ink outline around blades + hub
  for (let y = 1; y < S - 1; y++) {
    for (let x = 1; x < S - 1; x++) {
      const i = y * S + x;
      if (!id[i]) continue;
      if (id[i - 1] !== id[i] || id[i + 1] !== id[i] || id[i - S] !== id[i] || id[i + S] !== id[i]) {
        if (id[i] !== 1 || !id[i - 1] || !id[i + 1] || !id[i - S] || !id[i + S]) px[i] = C["1"];
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  // heads near the tips, seat number on empty blades
  for (let b = 0; b < SEATS; b++) {
    const a = rot + (b * 2 * Math.PI) / SEATS;
    const R = S / 2 - 15;
    const hx = Math.round(cx + Math.sin(a) * R), hy = Math.round(cy - Math.cos(a) * R);
    const p = seats[b];
    if (p) {
      const hc = headColors(p.c);
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(hx - 4, hy - 3, 9, 7);
      ctx.fillRect(hx - 3, hy - 4, 7, 9);
      ctx.fillStyle = hc.skin;
      ctx.fillRect(hx - 3, hy - 2, 7, 5);
      ctx.fillRect(hx - 2, hy - 3, 5, 7);
      ctx.fillStyle = hc.skinHi;
      ctx.fillRect(hx - 2, hy - 2, 2, 2);
      if (hc.hair) {
        ctx.fillStyle = hc.hair;
        ctx.fillRect(hx - 2, hy - 3, 5, 2);
        ctx.fillRect(hx - 3, hy - 2, 1, 2);
        ctx.fillRect(hx + 3, hy - 2, 1, 2);
      }
      if (p.you) {
        ctx.fillStyle = PAL.N;
        ctx.fillRect(hx - 1, hy - 7, 3, 2);
        ctx.fillRect(hx, hy - 5, 1, 1);
      }
    } else {
      drawFont(ctx, String(b + 1), hx - 2, hy - 3, PAL["7"], 1);
    }
  }
}

// ---- controller -------------------------------------------------------------
export function createOnline({ show, game, gotoMenu }) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    title: $("online-title"),
    home: $("online-home"),
    join: $("online-join"),
    status: $("online-status"),
    code: $("code-entry"),
    codeInput: $("code-input"),
    lobbyHead: $("lobby-head"),
    lobbyFan: $("lobby-fan"),
    seats: $("lobby-seats"),
    link: $("lobby-link"),
    lobbyStatus: $("lobby-status"),
    start: $("btn-lobby-start"),
    resHead: $("mpr-head"),
    resWinner: $("mpr-winner"),
    resList: $("mpr-list"),
    resStatus: $("mpr-status"),
    rematch: $("btn-rematch"),
    net: $("net-banner"),
  };

  let sb = null;
  let ch = null;
  let code = null;
  let me = null; // { id, j }
  let players = new Map(); // id -> { id, n, j, c, o }
  let hostId = null;
  let connected = false;
  let where = "off"; // off | online | lobby | game | result
  let round = null; // { r, seats, mySeat, ended }
  let remote = new Map(); // id -> { g, m, f, fallAt, gs, seenAt }
  let snap = null; // latest fan state { a, w, t, ph, c, sw, al, at }
  let sim = null;
  let tick = 0;
  let lastTick = 0;
  let lastFanSend = 0;
  let lastPSend = 0;
  let lastPSent = "";
  let pendingP = null;
  let localState = { g: 35, m: 0, f: 0 };
  let fallOrder = [];
  let dropped = new Set();
  let lookCache = new Map();
  let view = { angle: null, omega: 0.3 };
  let fanAnim = 0;
  let endTimer = 0;
  let fullStop = false;

  textCanvas(ui.title, [{ text: "PLAY ONLINE", color: PAL["1"], shadow: PAL["6"] }]);

  // ---- presence helpers ----
  function sorted() {
    return [...players.values()].sort((a, b) => a.j - b.j || (a.id < b.id ? -1 : 1));
  }
  function inRoom() {
    return sorted().slice(0, MAX_PLAYERS);
  }
  const isHost = () => me && hostId === me.id;
  const roundLive = () => round && !round.ended && snap && snap.ph !== "end";

  function myMeta() {
    const s = loadSave();
    return { id: me.id, n: (s.character.name || "PIP").toUpperCase().slice(0, 10), j: me.j, c: s.character, o: s.outfit };
  }

  function setStatus(t) {
    ui.status.textContent = t || "";
  }
  function setNet(t) {
    ui.net.textContent = t || "";
    ui.net.hidden = !t;
  }

  // ---- connect / leave ----
  async function connect(roomCode, fresh) {
    unlockAudio();
    code = roomCode;
    fullStop = false;
    const prev = (() => {
      try {
        return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
      } catch {
        return null;
      }
    })();
    if (!fresh && prev && prev.code === code && prev.id) me = { id: prev.id, j: prev.j };
    else me = { id: crypto.randomUUID().replace(/-/g, "").slice(0, 10), j: Date.now() };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code, ...me }));
    setStatus("CONNECTING...");
    try {
      const lib = await loadSupabase();
      if (!sb) sb = lib.createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    } catch {
      setStatus("CAN'T REACH THE SERVER. CHECK YOUR WIFI.");
      return;
    }
    players = new Map();
    hostId = null;
    round = null;
    snap = null;
    sim = null;
    remote = new Map();
    ch = sb.channel(PREFIX + code, { config: { presence: { key: me.id }, broadcast: { self: false } } });
    ch.on("presence", { event: "sync" }, onSync);
    ch.on("broadcast", { event: "start" }, ({ payload }) => onStart(payload));
    ch.on("broadcast", { event: "fan" }, ({ payload }) => onFan(payload));
    ch.on("broadcast", { event: "p" }, ({ payload }) => onP(payload));
    ch.on("broadcast", { event: "end" }, ({ payload }) => onEnd(payload));
    const mine = ch;
    ch.subscribe(async (st) => {
      if (mine !== ch) return;
      if (st === "SUBSCRIBED") {
        connected = true;
        setNet("");
        await ch.track(myMeta());
        if (where === "online") openLobby();
      } else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT" || (st === "CLOSED" && !fullStop)) {
        connected = false;
        if (where === "online") setStatus("CAN'T CONNECT. TRYING AGAIN...");
        else setNet("CONNECTION LOST. RECONNECTING...");
      }
    });
    const url = new URL(location.href);
    url.searchParams.set("room", code);
    history.replaceState(null, "", url);
    clearInterval(tick);
    lastTick = performance.now();
    tick = setInterval(onTick, 50);
  }

  async function leave(msg) {
    fullStop = true;
    clearInterval(tick);
    clearTimeout(endTimer);
    stopLobbyFan();
    const c = ch;
    ch = null;
    connected = false;
    if (c) {
      try {
        await c.untrack();
      } catch {}
      try {
        await sb.removeChannel(c);
      } catch {}
    }
    sessionStorage.removeItem(SESSION_KEY);
    const url = new URL(location.href);
    url.searchParams.delete("room");
    history.replaceState(null, "", url);
    game.stop();
    round = null;
    players = new Map();
    setNet("");
    if (msg) {
      openOnline();
      setStatus(msg);
    } else {
      where = "off";
      gotoMenu();
    }
  }

  function send(event, payload) {
    if (!ch || !connected) return;
    ch.send({ type: "broadcast", event, payload });
  }

  // ---- incoming ----
  function onSync() {
    if (!ch) return;
    const st = ch.presenceState();
    const next = new Map();
    for (const [key, metas] of Object.entries(st)) {
      const m = metas[metas.length - 1];
      if (m && m.id) next.set(m.id, { id: m.id, n: m.n, j: m.j, c: m.c, o: m.o });
      else if (m) next.set(key, { id: key, n: m.n || "?", j: m.j || 0, c: m.c || {}, o: m.o || {} });
    }
    const before = players;
    players = next;
    const list = inRoom();
    if (me && players.has(me.id) && !list.some((p) => p.id === me.id)) {
      leave("ROOM FULL. 5 BLADES, 5 PLAYERS.");
      return;
    }
    const prevHost = hostId;
    hostId = list[0]?.id || null;
    // someone in the round dropped: their blade empties
    if (round && !round.ended) {
      for (const id of Object.keys(round.seats)) {
        if (before.has(id) && !players.has(id) && !dropped.has(id)) {
          dropped.add(id);
          if (!fallOrder.includes(id)) fallOrder.push(id);
        }
      }
    }
    if (isHost() && prevHost !== hostId && round && !round.ended && snap && snap.ph !== "end") takeOverFan();
    renderLobby();
    if (where === "result") renderResultButtons();
  }

  function onStart(m) {
    clearTimeout(endTimer);
    round = { r: m.r, seats: m.seats, mySeat: m.seats[me.id], ended: null };
    remote = new Map();
    fallOrder = [];
    dropped = new Set();
    localState = { g: 35, m: 0, f: 0 };
    lastPSent = "";
    pendingP = null;
    view = { angle: null, omega: 0.3 };
    snap = { a: 0, w: 0.3, t: 0, ph: "count", c: COUNTDOWN, sw: 0, al: allBits(), at: performance.now() };
    if (isHost()) sim = newSim();
    if (round.mySeat === undefined) {
      renderLobby();
      return;
    }
    where = "game";
    stopLobbyFan();
    show("game");
    game.layout();
    game.start(mpApi());
  }

  function onFan(m) {
    if (!round || m.r !== round.r) {
      // a round we aren't in (joined late): just note it for the lobby
      if (!round || round.r !== m.r) {
        round = { r: m.r, seats: {}, mySeat: undefined, ended: null, late: true };
        renderLobby();
        // If I was seated in this round before a reload, tell the host I'm
        // out so my old blade doesn't hold on forever. Sent once per round.
        if (m.ph !== "end") send("p", { id: me.id, r: m.r, g: 100, m: 0, f: 1 });
      }
      snap = { ...m, at: performance.now() };
      return;
    }
    if (isHost()) return;
    snap = { ...m, at: performance.now() };
  }

  function onP(m) {
    if (!round || m.r !== round.r || m.id === me.id) return;
    const prev = remote.get(m.id);
    const now = performance.now();
    const st = prev || { gs: m.g / 100, fallAt: 0 };
    st.slip = prev ? m.g > prev.g : false;
    st.g = m.g;
    st.m = m.m;
    if (m.f && !st.f) {
      st.fallAt = now;
      if (!fallOrder.includes(m.id)) fallOrder.push(m.id);
    }
    st.f = m.f;
    st.seenAt = now;
    remote.set(m.id, st);
  }

  function onEnd(m) {
    if (!round || m.r !== round.r || round.ended) return;
    round.ended = m;
    if (snap) snap.ph = "end";
    if (where === "game") {
      clearTimeout(endTimer);
      endTimer = setTimeout(openResult, 1800);
    } else renderLobby();
  }

  // ---- host fan ----
  function allBits() {
    let b = 0;
    if (!round) return 0;
    for (const [id, seat] of Object.entries(round.seats)) {
      if (dropped.has(id) || !players.has(id)) continue;
      const fallen = id === me.id ? localState.f : remote.get(id)?.f;
      if (!fallen) b |= 1 << seat;
    }
    return b;
  }

  function takeOverFan() {
    const el = snap ? Math.min(1, (performance.now() - snap.at) / 1000) : 0;
    sim = newSim();
    if (snap) {
      sim.a = snap.a + snap.w * el;
      sim.w = snap.w;
      sim.ph = snap.ph;
      sim.t = snap.t + (snap.ph === "play" ? el : 0);
      sim.c = snap.c - (snap.ph === "count" ? el : 0);
    }
  }

  function onTick() {
    const now = performance.now();
    const dt = Math.min(0.25, (now - lastTick) / 1000);
    lastTick = now;
    if (!ch) return;
    // flush my own state, at most 10x a second, only if it changed
    if (pendingP && now - lastPSend >= SEND_MS) {
      send("p", pendingP);
      lastPSent = JSON.stringify([pendingP.g, pendingP.m, pendingP.f]);
      pendingP = null;
      lastPSend = now;
    }
    if (!isHost() || !round || round.ended || !sim) return;
    stepSim(sim, dt);
    const al = allBits();
    snap = { r: round.r, a: sim.a, w: sim.w, t: sim.t, ph: sim.ph, c: sim.c, sw: sim.sw, al, at: now };
    if (now - lastFanSend >= SEND_MS) {
      lastFanSend = now;
      send("fan", {
        r: round.r,
        a: +sim.a.toFixed(3),
        w: +sim.w.toFixed(3),
        t: +sim.t.toFixed(2),
        ph: sim.ph,
        c: +sim.c.toFixed(2),
        sw: sim.sw,
        al,
      });
    }
    // last one holding wins
    const total = Object.keys(round.seats).length;
    let alive = 0;
    let last = null;
    for (const [id, seat] of Object.entries(round.seats)) if (al & (1 << seat)) { alive++; last = id; }
    const done = sim.ph === "play" ? alive <= 1 : alive === 0 || (total > 1 && alive <= 1);
    if (done) {
      const winner = alive === 1 ? last : fallOrder[fallOrder.length - 1] || null;
      const order = [];
      if (winner) order.push(winner);
      for (let i = fallOrder.length - 1; i >= 0; i--) if (!order.includes(fallOrder[i])) order.push(fallOrder[i]);
      for (const id of Object.keys(round.seats)) if (!order.includes(id)) order.push(id);
      sim.ph = "end";
      const m = { r: round.r, w: winner, order, t: +sim.t.toFixed(1), dropped: [...dropped] };
      send("fan", { r: round.r, a: +sim.a.toFixed(3), w: +sim.w.toFixed(3), t: +sim.t.toFixed(2), ph: "end", c: 0, sw: 0, al });
      send("end", m);
      onEnd(m);
    }
  }

  // ---- the object the game reads each frame ----
  function mpApi() {
    const seatOffset = (round.mySeat * 2 * Math.PI) / SEATS;
    let lastRidersAt = performance.now();
    return {
      seatOffset,
      view(dt) {
        const now = performance.now();
        const s = snap;
        const el = Math.min(0.5, (now - s.at) / 1000);
        const pred = s.a + s.w * el;
        if (view.angle === null || Math.abs(pred - view.angle) > 2) view.angle = pred;
        else {
          view.angle += s.w * dt;
          view.angle += (pred - view.angle) * Math.min(1, dt * 5);
        }
        view.omega += (s.w - view.omega) * Math.min(1, dt * 6);
        return {
          angle: view.angle,
          omega: view.omega,
          phase: s.ph,
          t: s.t + (s.ph === "play" ? el : 0),
          count: Math.max(0, s.c - (s.ph === "count" ? el : 0)),
          surge: !!s.sw,
          alive: popBits(s.al),
          total: Object.keys(round.seats).length,
        };
      },
      riders() {
        const now = performance.now();
        const dt = Math.min(0.1, (now - lastRidersAt) / 1000);
        lastRidersAt = now;
        const out = [];
        for (const [id, seat] of Object.entries(round.seats)) {
          if (id === me.id) continue;
          const meta = players.get(id);
          if (!meta || dropped.has(id)) continue;
          let st = remote.get(id);
          if (!st) {
            st = { g: 35, m: 255, f: 0, gs: 0.35, fallAt: 0 };
            remote.set(id, st);
          }
          if (snap && !(snap.al & (1 << seat)) && !st.f && snap.ph === "play") continue;
          st.gs += (st.g / 100 - st.gs) * Math.min(1, dt * 8);
          const fall = st.f ? (now - st.fallAt) / 1000 : null;
          if (fall !== null && fall > 1.6) continue;
          let look = lookCache.get(id);
          const lk = JSON.stringify([meta.c, meta.o]);
          if (!look || look.src !== lk) {
            look = { src: lk, look: makeRiderLook(riderLookFrom(meta.c, meta.o)) };
            lookCache.set(id, look);
          }
          const slipping = st.slip && now - st.seenAt < 400;
          out.push({
            id,
            name: meta.n,
            blade: (seat - round.mySeat + SEATS) % SEATS,
            gripPos: Math.round(st.gs * 100) / 100,
            leftHeld: popcount4(st.m & 15),
            rightHeld: popcount4((st.m >> 4) & 15),
            fall,
            kick: slipping ? (Math.floor(now / 170) % 2 ? 1 : -1) : 0,
            look: look.look,
          });
        }
        return out;
      },
      local({ gripPos, mask, fallen }) {
        const g = Math.round(Math.min(1.05, gripPos) * 100);
        const st = { g, m: mask, f: fallen ? 1 : 0 };
        if (st.f && !localState.f && !fallOrder.includes(me.id)) fallOrder.push(me.id);
        localState = st;
        const key = JSON.stringify([g, mask, st.f]);
        if (key === lastPSent) {
          pendingP = null;
          return;
        }
        pendingP = { id: me.id, r: round.r, ...st };
      },
      isOut() {
        return !!(snap && snap.ph === "play" && !(snap.al & (1 << round.mySeat)) && !localState.f);
      },
      endText() {
        const e = round?.ended;
        if (!e) return "";
        if (!e.w) return "NOBODY HELD ON";
        if (e.w === me.id) return "YOU HELD ON!";
        return (players.get(e.w)?.n || "SOMEONE") + " HELD ON";
      },
    };
  }
  function popBits(b) {
    let n = 0;
    for (let i = 0; i < SEATS; i++) if (b & (1 << i)) n++;
    return n;
  }

  // ---- screens ----
  function openOnline() {
    where = "online";
    show("online");
    ui.home.hidden = false;
    ui.join.hidden = true;
    setStatus("");
  }

  let lobbyFanTimer = 0;
  function startLobbyFan() {
    stopLobbyFan();
    lobbyFanTimer = setInterval(() => {
      fanAnim += 0.06;
      drawLobbyFan(ui.lobbyFan, fanAnim, lobbySeats());
    }, 83);
  }
  function stopLobbyFan() {
    clearInterval(lobbyFanTimer);
    lobbyFanTimer = 0;
  }

  function lobbySeats() {
    const arr = new Array(SEATS).fill(null);
    if (round && !round.ended && !round.late && round.mySeat !== undefined) {
      for (const [id, seat] of Object.entries(round.seats)) {
        const p = players.get(id);
        if (p) arr[seat] = { ...p, you: id === me?.id };
      }
      return arr;
    }
    inRoom().forEach((p, i) => (arr[i] = { ...p, you: p.id === me?.id }));
    return arr;
  }

  function openLobby() {
    where = "lobby";
    show("lobby");
    textCanvas(ui.lobbyHead, [
      { text: "ROOM", color: PAL["3"], scale: 1 },
      { text: code, color: PAL["1"], scale: 4, shadow: PAL["6"] },
    ]);
    const link = location.origin + location.pathname + "?room=" + code;
    ui.link.textContent = link.replace(/^https?:\/\//, "");
    ui.link.dataset.full = link;
    startLobbyFan();
    renderLobby();
  }

  function renderLobby() {
    if (where !== "lobby") return;
    const seats = lobbySeats();
    drawLobbyFan(ui.lobbyFan, fanAnim, seats);
    const rows = [];
    for (let i = 0; i < SEATS; i++) {
      const p = seats[i];
      const li = document.createElement("li");
      li.className = "seat-row" + (p ? "" : " empty") + (p?.you ? " you" : "");
      const badge = document.createElement("span");
      badge.className = "seat-num";
      badge.textContent = String(i + 1);
      const cv = document.createElement("canvas");
      cv.className = "seat-face";
      headPortrait(cv, p?.c, p?.o, !p);
      const nm = document.createElement("span");
      nm.className = "seat-name";
      nm.textContent = p ? p.n : "EMPTY BLADE";
      li.append(badge, cv, nm);
      if (p && p.id === hostId) {
        const t = document.createElement("span");
        t.className = "seat-tag host";
        t.textContent = "HOST";
        li.append(t);
      }
      if (p?.you) {
        const t = document.createElement("span");
        t.className = "seat-tag";
        t.textContent = "YOU";
        li.append(t);
      }
      rows.push(li);
    }
    ui.seats.replaceChildren(...rows);
    const n = inRoom().length;
    const busy = round && !round.ended && (round.late || round.mySeat === undefined);
    ui.start.hidden = !isHost() || busy;
    ui.start.disabled = n < 2;
    ui.start.classList.toggle("off", n < 2);
    if (!connected) ui.lobbyStatus.textContent = "CONNECTING...";
    else if (busy) ui.lobbyStatus.textContent = "ROUND IN PROGRESS. YOU'RE IN THE NEXT ONE.";
    else if (n < 2) ui.lobbyStatus.textContent = "SEND THE LINK. NEED 2 TO SPIN.";
    else if (isHost()) ui.lobbyStatus.textContent = n + " ON THE FAN. HIT START.";
    else ui.lobbyStatus.textContent = "WAITING FOR " + (players.get(hostId)?.n || "HOST") + " TO START.";
  }

  function startRound() {
    if (!isHost()) return;
    const list = inRoom();
    if (list.length < 2) return;
    blipOk();
    const seats = {};
    list.forEach((p, i) => (seats[p.id] = i));
    const m = { r: Math.floor(Math.random() * 1e9), seats };
    send("start", m);
    onStart(m);
  }

  function openResult() {
    game.stop();
    where = "result";
    show("mpresult");
    const e = round?.ended;
    const w = e?.w ? players.get(e.w) : null;
    const wName = e?.w === me.id ? "YOU" : w?.n || "NOBODY";
    textCanvas(ui.resHead, [
      { text: e?.w ? (e.w === me.id ? "YOU WIN" : wName + " WINS") : "EVERYONE FLEW", color: PAL.N, scale: 2, shadow: PAL["6"] },
      { text: "LAST ONE HOLDING " + (e?.t ?? 0) + "S", color: PAL["2"], scale: 1 },
    ]);
    if (w) {
      ui.resWinner.hidden = false;
      mountPreview(ui.resWinner, w.c, w.o, 0);
    } else ui.resWinner.hidden = true;
    const items = (e?.order || []).map((id, i) => {
      const li = document.createElement("li");
      const p = players.get(id);
      const nm = id === me.id ? "YOU" : p?.n || "GONE";
      const drop = e.dropped?.includes(id);
      li.innerHTML = "";
      const a = document.createElement("span");
      a.textContent = i + 1 + ".";
      const b = document.createElement("span");
      b.textContent = nm;
      const c = document.createElement("span");
      c.textContent = i === 0 && e.w ? "HELD ON" : drop ? "DROPPED" : "FLEW";
      li.append(a, b, c);
      return li;
    });
    ui.resList.replaceChildren(...items);
    renderResultButtons();
  }

  function renderResultButtons() {
    const n = inRoom().length;
    ui.rematch.hidden = !isHost();
    ui.rematch.disabled = n < 2;
    ui.rematch.classList.toggle("off", n < 2);
    ui.resStatus.textContent = isHost()
      ? n < 2
        ? "EVERYONE ELSE LEFT."
        : "YOU'RE HOST. SPIN IT AGAIN?"
      : "WAITING FOR " + (players.get(hostId)?.n || "HOST") + " TO REMATCH.";
  }

  // ---- code entry (drawn in the game font, real input hidden under it) ----
  let caretTimer = 0;
  function drawCode() {
    const v = ui.codeInput.value;
    const cv = ui.code;
    const sw = 18, sh = 22, gap = 5;
    cv.width = CODE_LEN * sw + (CODE_LEN - 1) * gap + 4;
    cv.height = sh + 6;
    cv.style.width = cv.width * 3 + "px";
    cv.style.height = cv.height * 3 + "px";
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, cv.width, cv.height);
    const blink = Math.floor(performance.now() / 400) % 2 === 0;
    for (let i = 0; i < CODE_LEN; i++) {
      const x = 2 + i * (sw + gap), y = 2;
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(x, y, sw, sh);
      ctx.fillStyle = PAL["2"];
      ctx.fillRect(x + 1, y + 1, sw - 2, sh - 2);
      ctx.fillStyle = PAL["9"];
      ctx.fillRect(x + 1, y + 2, sw - 2, sh - 4);
      ctx.fillStyle = PAL["7"];
      ctx.fillRect(x + 1, y + 2, sw - 2, 2);
      const ch = v[i];
      if (ch) drawFont(ctx, ch, x + 4, y + 4, PAL["1"], 2);
      else if (i === v.length && blink && document.activeElement === ui.codeInput) {
        ctx.fillStyle = PAL.N;
        ctx.fillRect(x + 4, y + sh - 6, sw - 8, 2);
      }
    }
  }
  function openJoin() {
    ui.home.hidden = true;
    ui.join.hidden = false;
    setStatus("");
    ui.codeInput.value = "";
    drawCode();
    ui.codeInput.focus();
    clearInterval(caretTimer);
    caretTimer = setInterval(() => {
      if (ui.join.hidden || where !== "online") return clearInterval(caretTimer);
      drawCode();
    }, 200);
  }
  ui.code.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    ui.codeInput.focus();
  });
  ui.codeInput.addEventListener("input", () => {
    ui.codeInput.value = cleanCode(ui.codeInput.value);
    drawCode();
    blip();
  });
  ui.codeInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") doJoin();
  });
  function doJoin() {
    const c = cleanCode(ui.codeInput.value);
    if (c.length !== CODE_LEN) {
      setStatus("CODES ARE " + CODE_LEN + " LETTERS.");
      return;
    }
    blipOk();
    connect(c, false);
  }

  const click = (id, fn) => {
    $(id).onclick = (e) => {
      unlockAudio();
      if (e.currentTarget.disabled) return;
      blip();
      fn();
    };
  };
  click("btn-create-room", () => connect(makeRoomCode(), true));
  click("btn-join-room", openJoin);
  click("btn-join-go", doJoin);
  click("btn-join-back", openOnline);
  click("btn-online-back", () => {
    where = "off";
    gotoMenu();
  });
  click("btn-lobby-start", startRound);
  click("btn-lobby-leave", () => leave());
  click("btn-copy-link", async () => {
    const full = ui.link.dataset.full;
    try {
      await navigator.clipboard.writeText(full);
      $("btn-copy-link").textContent = "COPIED";
    } catch {
      $("btn-copy-link").textContent = "SELECT IT";
    }
    setTimeout(() => ($("btn-copy-link").textContent = "COPY"), 1500);
  });
  click("btn-rematch", startRound);
  click("btn-mpr-room", () => {
    openLobby();
  });
  click("btn-mpr-leave", () => leave());

  return {
    open: openOnline,
    joinCode: (c) => {
      const cc = cleanCode(c);
      if (cc.length !== CODE_LEN) return false;
      openOnline();
      connect(cc, false);
      return true;
    },
    // test hooks
    _state: () => ({ code, me, hostId, where, connected, players: [...players.keys()], round, snap }),
  };
}
