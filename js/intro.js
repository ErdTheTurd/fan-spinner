const PANELS = [
  {
    caption:
      "Pip D. Loop promised to fix the warehouse thermostat “real quick.” The thermostat was forty feet up, next to a fan the size of a pickle truck.",
    draw(svg) {
      svg.innerHTML = `
        <svg class="intro-svg" viewBox="0 0 400 240">
          <rect fill="#f4ede0" width="400" height="240"/>
          <rect x="20" y="160" width="360" height="60" fill="#c4a882" stroke="#2d2926" stroke-width="2"/>
          <text x="28" y="192" font-family="Delicious Handrawn, cursive" font-size="16" fill="#2d2926">WAREHOUSE 7</text>
          <text x="28" y="212" font-family="Delicious Handrawn, cursive" font-size="14" fill="#5c534a">"Gentle Breeze" fan</text>
          <circle cx="320" cy="90" r="50" fill="#9ec9e0" stroke="#2d2926" stroke-width="2"/>
          <ellipse cx="320" cy="90" rx="8" ry="45" fill="#e8d9c4" stroke="#2d2926" transform="rotate(0 320 90)"/>
          <ellipse cx="320" cy="90" rx="8" ry="45" fill="#e8d9c4" stroke="#2d2926" transform="rotate(72 320 90)"/>
          <ellipse cx="320" cy="90" rx="8" ry="45" fill="#e8d9c4" stroke="#2d2926" transform="rotate(144 320 90)"/>
          <circle cx="80" cy="130" r="35" fill="#e8b796" stroke="#2d2926" stroke-width="2"/>
          <rect x="55" y="155" width="50" height="55" rx="4" fill="#4a8f7a" stroke="#2d2926"/>
        </svg>`;
    },
  },
  {
    caption:
      "Pip’s ladder was two rungs too short. Pip’s reach was three rungs too ambitious. Pip’s yogurt cup — now a helmet — was the only smart choice all week.",
    draw(svg) {
      svg.innerHTML = `
        <svg class="intro-svg" viewBox="0 0 400 240">
          <rect fill="#e8d9c4" width="400" height="240"/>
          <line x1="120" y1="200" x2="120" y2="60" stroke="#5c534a" stroke-width="6"/>
          <line x1="150" y1="200" x2="150" y2="90" stroke="#5c534a" stroke-width="6"/>
          <rect x="100" y="40" width="80" height="12" fill="#c4a882" stroke="#2d2926"/>
          <ellipse cx="135" cy="75" rx="22" ry="26" fill="#e8b796" stroke="#2d2926" stroke-width="2"/>
          <path d="M115 55 Q135 35 155 55" fill="#f0c14b" stroke="#2d2926"/>
          <text x="200" y="120" font-family="Delicious Handrawn, cursive" font-size="20" fill="#8f3d2a">STRETCH!</text>
        </svg>`;
    },
  },
  {
    caption:
      "Something clicked. It was not the thermostat. It was the fan. The fan clicked ON, and Pip clicked ONTO the fan.",
    draw(svg) {
      svg.innerHTML = `
        <svg class="intro-svg" viewBox="0 0 400 240">
          <rect fill="#9ec9e0" width="400" height="240"/>
          <g transform="translate(200 110)">
            <ellipse rx="70" ry="12" fill="#c45c3e" stroke="#2d2926" transform="rotate(15)"/>
            <ellipse rx="70" ry="12" fill="#c45c3e" stroke="#2d2926" transform="rotate(75)"/>
            <ellipse rx="70" ry="12" fill="#c45c3e" stroke="#2d2926" transform="rotate(135)"/>
            <circle r="18" fill="#8f3d2a" stroke="#2d2926" stroke-width="2"/>
          </g>
          <text x="30" y="50" font-family="Delicious Handrawn, cursive" font-size="28" fill="#2d2926">WHIRRRR</text>
          <circle cx="260" cy="95" r="18" fill="#e8b796" stroke="#2d2926"/>
        </svg>`;
    },
  },
  {
    caption:
      "Now Pip spins for glory, snacks, and maybe a raise. Hold the blade. Mind your grip. The yogurt cup is not rated for centrifugal force.",
    draw(svg) {
      svg.innerHTML = `
        <svg class="intro-svg" viewBox="0 0 400 240">
          <rect fill="#f4ede0" width="400" height="240"/>
          <text x="50" y="100" font-family="Delicious Handrawn, cursive" font-size="32" fill="#c45c3e">FAN SPINNER</text>
          <text x="50" y="140" font-family="Delicious Handrawn, cursive" font-size="20" fill="#5c534a">hold · breathe · don't fly</text>
          <rect x="50" y="170" width="120" height="40" rx="6" fill="#4a8f7a" stroke="#2d2926"/>
          <text x="75" y="198" font-family="Delicious Handrawn, cursive" font-size="18" fill="#f4ede0">you're up!</text>
        </svg>`;
    },
  },
];

export function runIntro(onDone) {
  const stage = document.getElementById("intro-stage");
  const caption = document.getElementById("intro-caption");
  const btnNext = document.getElementById("btn-intro-next");
  const btnSkip = document.getElementById("btn-skip-intro");
  let i = 0;

  function show() {
    if (i >= PANELS.length) {
      onDone();
      return;
    }
    const wrap = document.createElement("div");
    PANELS[i].draw(wrap);
    stage.replaceChildren(wrap);
    caption.textContent = PANELS[i].caption;
    btnNext.textContent = i === PANELS.length - 1 ? "Let's go" : "Next";
    wrap.animate(
      [{ opacity: 0, transform: "translateY(8px) rotate(-1deg)" }, { opacity: 1, transform: "none" }],
      { duration: 400, easing: "ease-out" }
    );
  }

  btnNext.onclick = () => {
    i += 1;
    show();
  };
  btnSkip.onclick = () => onDone();
  show();
}