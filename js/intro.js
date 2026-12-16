import { loadSave } from "./storage.js";

const PAPER_FILTER = `
  <defs>
    <filter id="paperGrain" x="-20%" y="-20%" width="140%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch" result="n"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0.18  0 0 0 0 0.16  0 0 0 0 0.14  0 0 0 0.18 0" in="n" result="g"/>
      <feBlend in="SourceGraphic" in2="g" mode="multiply"/>
    </filter>
    <filter id="drop" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="3" dy="4" stdDeviation="0" flood-color="#2d2926" flood-opacity="0.28"/>
    </filter>
  </defs>
`;

function name() {
  const n = (loadSave().character?.name || "Pip").trim() || "Pip";
  return n;
}

function panelsFor(n) {
  return [
    {
      caption: `${n} promised to fix the warehouse thermostat “real quick.” The thermostat was forty feet up, next to a fan the size of a pickle truck.`,
      svg: `
        <svg class="intro-svg" viewBox="0 0 420 260" xmlns="http://www.w3.org/2000/svg">
          ${PAPER_FILTER}
          <!-- background wall -->
          <g filter="url(#paperGrain)">
            <path d="M8,12 L412,8 L416,248 L6,252 Z" fill="#d9cbb6" stroke="#2d2926" stroke-width="2" filter="url(#drop)"/>
            <path d="M30,30 L150,26 L148,90 L28,92 Z" fill="#c4a882" stroke="#2d2926" stroke-width="1.5" filter="url(#drop)" opacity="0.7"/>
            <path d="M270,40 L390,36 L388,100 L268,102 Z" fill="#c4a882" stroke="#2d2926" stroke-width="1.5" filter="url(#drop)" opacity="0.55"/>
          </g>
          <!-- midground floor + crates -->
          <g filter="url(#drop)">
            <path d="M10,190 L410,185 L415,255 L5,255 Z" fill="#b8956a" stroke="#2d2926" stroke-width="2"/>
            <path d="M40,150 L120,148 L122,200 L42,205 Z" fill="#8f3d2a" stroke="#2d2926" stroke-width="2"/>
            <path d="M55,165 L105,163" stroke="#f4ede0" stroke-width="3"/>
            <path d="M130,165 L200,162 L202,210 L132,214 Z" fill="#c45c3e" stroke="#2d2926" stroke-width="2"/>
          </g>
          <!-- warehouse sign (right midground, clear of character) -->
          <g filter="url(#drop)" transform="translate(268,168)">
            <path d="M4,6 L154,2 L152,6 L0,8 Z" fill="#2d2926" opacity="0.25"/>
            <path d="M0,0 L150,4 L148,55 L2,52 Z" fill="#f4ede0" stroke="#2d2926" stroke-width="2"/>
            <text x="16" y="24" font-family="Delicious Handrawn, cursive" font-size="18" fill="#2d2926">WAREHOUSE 7</text>
            <text x="16" y="42" font-family="Delicious Handrawn, cursive" font-size="13" fill="#5c534a">"Gentle Breeze" fan</text>
          </g>
          <!-- ceiling fan housing -->
          <g filter="url(#drop)" transform="translate(340,62)">
            <circle cx="3" cy="4" r="50" fill="#2d2926" opacity="0.2"/>
            <circle r="48" fill="#9ec9e0" stroke="#2d2926" stroke-width="2"/>
            <ellipse rx="10" ry="42" fill="#e8d9c4" stroke="#2d2926" transform="rotate(10)"/>
            <ellipse rx="10" ry="42" fill="#e8d9c4" stroke="#2d2926" transform="rotate(70)"/>
            <ellipse rx="10" ry="42" fill="#e8d9c4" stroke="#2d2926" transform="rotate(130)"/>
            <circle r="12" fill="#8f3d2a" stroke="#2d2926" stroke-width="2"/>
          </g>
          <!-- foreground layered character (far left) -->
          <g filter="url(#drop)" transform="translate(78,108)">
            <ellipse cx="2" cy="4" rx="24" ry="28" fill="#2d2926" opacity="0.2"/>
            <path d="M-18,-50 Q0,-66 18,-48 L14,-36 Q0,-42 -14,-34 Z" fill="#4a3728" stroke="#2d2926" stroke-width="1.5"/>
            <ellipse cx="0" cy="-28" rx="22" ry="26" fill="#e8b796" stroke="#2d2926" stroke-width="2"/>
            <circle cx="-8" cy="-30" r="2.5" fill="#2d2926"/>
            <circle cx="8" cy="-30" r="2.5" fill="#2d2926"/>
            <path d="M-6,-18 Q0,-12 6,-18" fill="none" stroke="#2d2926" stroke-width="2"/>
            <path d="M-22,0 L22,-2 L26,36 L-26,38 Z" fill="#c45c3e" stroke="#2d2926" stroke-width="2"/>
            <path d="M-24,34 L24,32 L28,52 L-28,54 Z" fill="#4a8f7a" stroke="#2d2926" stroke-width="2"/>
            <ellipse cx="-28" cy="10" rx="9" ry="15" fill="#e8b796" stroke="#2d2926"/>
            <ellipse cx="30" cy="6" rx="9" ry="15" fill="#e8b796" stroke="#2d2926"/>
            <ellipse cx="-30" cy="24" rx="7" ry="6" fill="#e8b796" stroke="#2d2926"/>
            <ellipse cx="32" cy="18" rx="7" ry="6" fill="#e8b796" stroke="#2d2926"/>
            <ellipse cx="-14" cy="58" rx="10" ry="6" fill="#5c534a" stroke="#2d2926"/>
            <ellipse cx="14" cy="56" rx="10" ry="6" fill="#5c534a" stroke="#2d2926"/>
            <text x="-12" y="78" font-family="Delicious Handrawn, cursive" font-size="15" fill="#5c534a">${n}</text>
          </g>
          <!-- foreground scrap paper -->
          <path d="M20,230 L70,228 L68,248 L22,250 Z" fill="#f0c14b" stroke="#2d2926" filter="url(#drop)"/>
        </svg>`,
    },
    {
      caption: `${n}’s ladder was two rungs too short. ${n}’s reach was three rungs too ambitious. The yogurt cup — now a helmet — was the only smart choice all week.`,
      svg: `
        <svg class="intro-svg" viewBox="0 0 420 260" xmlns="http://www.w3.org/2000/svg">
          ${PAPER_FILTER}
          <g filter="url(#paperGrain)">
            <path d="M6,8 L414,12 L410,252 L10,248 Z" fill="#cfe0ea" stroke="#2d2926" stroke-width="2" filter="url(#drop)"/>
          </g>
          <!-- wall beams midground -->
          <g filter="url(#drop)">
            <path d="M40,40 L400,30 L398,55 L42,62 Z" fill="#c4a882" stroke="#2d2926" stroke-width="2"/>
            <path d="M60,70 L80,70 L78,220 L58,222 Z" fill="#8f6a4a" stroke="#2d2926"/>
            <path d="M340,65 L360,63 L358,215 L338,218 Z" fill="#8f6a4a" stroke="#2d2926"/>
          </g>
          <!-- ladder -->
          <g filter="url(#drop)" transform="translate(140,40)">
            <path d="M20,180 L24,10" stroke="#5c534a" stroke-width="7" stroke-linecap="round"/>
            <path d="M55,180 L60,40" stroke="#5c534a" stroke-width="7" stroke-linecap="round"/>
            <path d="M18,50 L62,48" stroke="#c4a882" stroke-width="5"/>
            <path d="M19,80 L61,78" stroke="#c4a882" stroke-width="5"/>
            <path d="M20,110 L60,108" stroke="#c4a882" stroke-width="5"/>
            <path d="M20,140 L58,138" stroke="#c4a882" stroke-width="5"/>
          </g>
          <!-- character stretching + yogurt helmet -->
          <g filter="url(#drop)" transform="translate(180,55)">
            <path d="M-18,-8 Q0,-28 18,-8 Z" fill="#f0c14b" stroke="#2d2926" stroke-width="2"/>
            <ellipse cx="0" cy="10" rx="20" ry="24" fill="#e8b796" stroke="#2d2926" stroke-width="2"/>
            <path d="M-16,30 L16,28 L20,70 L-20,72 Z" fill="#c45c3e" stroke="#2d2926"/>
            <path d="M16,40 L48,18" stroke="#e8b796" stroke-width="8" stroke-linecap="round"/>
            <circle cx="52" cy="14" r="8" fill="#e8b796" stroke="#2d2926"/>
          </g>
          <!-- thermostat teasingly high -->
          <g filter="url(#drop)" transform="translate(300,35)">
            <path d="M0,0 L48,2 L46,40 L2,38 Z" fill="#f4ede0" stroke="#2d2926"/>
            <circle cx="24" cy="20" r="10" fill="#4a8f7a" stroke="#2d2926"/>
            <text x="-10" y="58" font-family="Delicious Handrawn, cursive" font-size="16" fill="#8f3d2a">STRETCH!</text>
          </g>
          <path d="M20,220 L100,218 L98,248 L22,250 Z" fill="#e8d9c4" stroke="#2d2926" filter="url(#drop)"/>
        </svg>`,
    },
    {
      caption: `Something clicked. It was not the thermostat. It was the fan. The fan clicked ON, and ${n} clicked ONTO the fan.`,
      svg: `
        <svg class="intro-svg" viewBox="0 0 420 260" xmlns="http://www.w3.org/2000/svg">
          ${PAPER_FILTER}
          <g filter="url(#paperGrain)">
            <path d="M8,10 L412,6 L416,250 L4,252 Z" fill="#9ec9e0" stroke="#2d2926" stroke-width="2" filter="url(#drop)"/>
          </g>
          <!-- motion streaks background -->
          <g opacity="0.45">
            <path d="M30,80 Q120,60 200,90" fill="none" stroke="#f4ede0" stroke-width="4"/>
            <path d="M40,140 Q160,110 250,150" fill="none" stroke="#f4ede0" stroke-width="3"/>
            <path d="M60,200 Q180,170 280,200" fill="none" stroke="#e8d9c4" stroke-width="5"/>
          </g>
          <!-- spinning fan midground -->
          <g filter="url(#drop)" transform="translate(210,120)">
            <ellipse rx="90" ry="16" fill="#c45c3e" stroke="#2d2926" transform="rotate(20)"/>
            <ellipse rx="90" ry="16" fill="#c45c3e" stroke="#2d2926" transform="rotate(80)"/>
            <ellipse rx="90" ry="16" fill="#c45c3e" stroke="#2d2926" transform="rotate(140)"/>
            <circle r="22" fill="#8f3d2a" stroke="#2d2926" stroke-width="2"/>
          </g>
          <!-- character stuck on blade -->
          <g filter="url(#drop)" transform="translate(290,70)">
            <ellipse cx="0" cy="0" rx="16" ry="18" fill="#e8b796" stroke="#2d2926"/>
            <path d="M-12,14 L12,12 L10,40 L-14,42 Z" fill="#4a8f7a" stroke="#2d2926"/>
            <path d="M10,20 L28,8" stroke="#e8b796" stroke-width="6" stroke-linecap="round"/>
          </g>
          <text x="24" y="48" font-family="Delicious Handrawn, cursive" font-size="30" fill="#2d2926" filter="url(#drop)">WHIRRRR</text>
          <path d="M30,210 L90,208 L88,245 L32,246 Z" fill="#f0c14b" stroke="#2d2926" filter="url(#drop)"/>
          <path d="M320,210 L390,205 L392,248 L318,250 Z" fill="#c4a882" stroke="#2d2926" filter="url(#drop)"/>
        </svg>`,
    },
    {
      caption: `Now ${n} spins for glory, snacks, and maybe a raise. Hold the blade. Mind your grip. The yogurt cup is not rated for centrifugal force.`,
      svg: `
        <svg class="intro-svg" viewBox="0 0 420 260" xmlns="http://www.w3.org/2000/svg">
          ${PAPER_FILTER}
          <g filter="url(#paperGrain)">
            <path d="M10,12 L410,8 L414,248 L6,250 Z" fill="#f4ede0" stroke="#2d2926" stroke-width="2" filter="url(#drop)"/>
          </g>
          <!-- stacked paper title cards -->
          <g filter="url(#drop)">
            <path d="M40,50 L260,45 L265,110 L42,112 Z" fill="#c45c3e" stroke="#2d2926" stroke-width="2"/>
            <text x="60" y="90" font-family="Delicious Handrawn, cursive" font-size="36" fill="#f4ede0">FAN SPINNER</text>
            <path d="M55,125 L300,120 L302,160 L58,162 Z" fill="#e8d9c4" stroke="#2d2926"/>
            <text x="70" y="148" font-family="Delicious Handrawn, cursive" font-size="20" fill="#5c534a">hold · breathe · don't fly</text>
          </g>
          <g filter="url(#drop)" transform="translate(320,90)">
            <ellipse rx="50" ry="10" fill="#c45c3e" stroke="#2d2926" transform="rotate(25)"/>
            <ellipse rx="50" ry="10" fill="#c45c3e" stroke="#2d2926" transform="rotate(85)"/>
            <circle r="14" fill="#8f3d2a" stroke="#2d2926"/>
            <ellipse cx="40" cy="-10" rx="12" ry="14" fill="#e8b796" stroke="#2d2926"/>
          </g>
          <g filter="url(#drop)">
            <path d="M50,185 L170,182 L168,230 L52,232 Z" fill="#4a8f7a" stroke="#2d2926"/>
            <text x="72" y="215" font-family="Delicious Handrawn, cursive" font-size="22" fill="#f4ede0">you're up!</text>
          </g>
        </svg>`,
    },
  ];
}

export function runIntro(onDone) {
  const stage = document.getElementById("intro-stage");
  const caption = document.getElementById("intro-caption");
  const btnNext = document.getElementById("btn-intro-next");
  const btnSkip = document.getElementById("btn-skip-intro");
  const panels = panelsFor(name());
  let i = 0;

  function show() {
    if (i >= panels.length) {
      onDone();
      return;
    }
    const wrap = document.createElement("div");
    wrap.innerHTML = panels[i].svg;
    stage.replaceChildren(wrap);
    caption.textContent = panels[i].caption;
    btnNext.textContent = i === panels.length - 1 ? "Let's go" : "Next";
    wrap.animate(
      [{ opacity: 0, transform: "translateY(10px) rotate(-1.2deg)" }, { opacity: 1, transform: "none" }],
      { duration: 420, easing: "ease-out" }
    );
  }

  btnNext.onclick = () => {
    i += 1;
    show();
  };
  btnSkip.onclick = () => onDone();
  show();
}