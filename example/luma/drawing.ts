/* Luma, the night moth of the archive. Each part that moves has an id, or a class when there is one on each side.
   What is on both sides is written once, on the left, and `both` mirrors it: inside the mirror, `x` and `rotate` go the
   other way, so one single part opens and closes the two sides at once. */

type Point = readonly [x: number, y: number];
const n = (value: number) => +value.toFixed(1);
const at = ([x, y]: Point) => `${n(x)} ${n(y)}`;
const mix = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

const both = (side: (name: 'left' | 'right') => string) =>
  `<g transform="matrix(-1 0 0 1 240 0)">${side('right')}</g>${side('left')}`;

/** An oval of fur: tufts that fall from the top down each side. */
function fur(cx: number, cy: number, rx: number, ry: number, tufts: number, length: number) {
  const polar = (turn: number, out: number): Point => [
    cx + Math.sin(turn * Math.PI) * (rx + out),
    cy - Math.cos(turn * Math.PI) * (ry + out),
  ];
  let right = '';
  let left = '';
  for (let i = 0; i < tufts; i++) {
    const size = length * (0.75 + 0.35 * Math.abs(Math.sin(i * 2.4 + 1)));
    const [a, b, tip, c, end] = [
      polar(i / tufts, 0),
      polar((i + 0.45) / tufts, size * 0.8),
      polar((i + 0.95) / tufts, size),
      polar((i + 0.9) / tufts, size * 0.3),
      polar((i + 1) / tufts, 0),
    ];
    // the last tufts of both sides meet in one point
    const [last, close] = i === tufts - 1 ? [polar(1, size), polar(1, size)] : [tip, end];
    const flip = ([x, y]: Point): Point => [2 * cx - x, y];
    right += `Q${at(b)} ${at(last)}Q${at(i === tufts - 1 ? close : c)} ${at(close)}`;
    left = `Q${at(flip(i === tufts - 1 ? close : c))} ${at(flip(last))}Q${at(flip(b))} ${at(flip(a))}${left}`;
  }
  return `M${at(polar(0, 0))}${right}${left}Z`;
}

/** A polygon with round corners. */
function pane(corners: readonly Point[], round: number) {
  const sides = corners.map((corner, i) => {
    const toward = (other: Point) =>
      mix(corner, other, Math.min(0.5, round / Math.hypot(other[0] - corner[0], other[1] - corner[1])));
    const before = toward(corners[(i + corners.length - 1) % corners.length]!);
    const after = toward(corners[(i + 1) % corners.length]!);
    return `${at(before)}Q${at(corner)} ${at(after)}`;
  });
  return `M${sides.join('L')}Z`;
}

/* The panes of light of the forewing: a fan from the shoulder to the margin */
const shoulder: Point = [112, 134];
const margin: readonly Point[] = [
  [35, 52],
  [22, 76],
  [25, 101],
  [38, 124],
  [62, 139],
];
const panes = margin.slice(1).map((low, i) => {
  const high = margin[i]!;
  const [a, b] = [mix(high, low, 0.1), mix(high, low, 0.9)];
  return pane([mix(shoulder, a, 0.36), mix(shoulder, a, 0.8), mix(shoulder, b, 0.8), mix(shoulder, b, 0.36)], 5);
});
/* …and a row of small lamps along the edge */
const lamps = margin.slice(1).map((low, i) => mix(shoulder, mix(margin[i]!, low, 0.5), 0.92));
const veins = margin.map((point) => `M${at(shoulder)}L${at(mix(shoulder, point, 0.97))}`).join('');

const FORE =
  'M112 122C98 92 62 48 30 38C15 34 7 43 10 56C13 66 8 72 10 82C12 91 10 97 15 106C19 114 20 119 28 127C34 134 42 138 52 143C74 152 98 148 112 142Z';
const HIND =
  'M112 136C86 134 54 142 38 154C25 164 25 178 34 187C42 195 44 200 43 210C42 220 46 228 54 228C62 228 62 218 68 211C78 208 90 204 98 192C106 180 112 164 114 150Z';
const KEYHOLE = 'M67 163A9 9 0 0 1 72.5 179L76 193Q67 197 58 193L61.500 179A9 9 0 0 1 67 163Z';

const wing = () => `
  <g class="wing">
    <g class="hind">
      <path d="${HIND}" fill="url(#hindFill)"/>
      <path d="${HIND}" fill="none" stroke="#33266f" stroke-width="9" opacity=".5" clip-path="url(#hindClip)"/>
      <path d="${HIND}" fill="none" stroke="#b9a6f5" stroke-width="3"/>
      <path d="M104 150C86 152 66 150 46 160M106 158C98 176 88 190 72 202" fill="none" stroke="#a592ec" stroke-width="1.600" opacity=".6"/>
      <circle cx="67" cy="177" r="21" fill="#2a2160"/>
      <circle cx="67" cy="177" r="21" fill="none" stroke="#d9c9ff" stroke-width="2"/>
      <g class="lights"><g class="lock">
        <circle cx="67" cy="177" r="30" fill="url(#halo)"/>
        <path d="${KEYHOLE}" fill="url(#light)"/>
      </g></g>
    </g>
    <g class="fore">
      <path d="${FORE}" fill="url(#foreFill)"/>
      <path d="${veins}" stroke="#9480e0" stroke-width="2" fill="none"/>
      <path d="M18 40C58 36 98 88 112 124L106 132C90 100 60 58 18 40Z" fill="#b7a3f7" clip-path="url(#foreClip)"/>
      <path d="${FORE}" fill="none" stroke="#3d2e86" stroke-width="9" opacity=".55" clip-path="url(#foreClip)"/>
      <path d="${FORE}" fill="none" stroke="#c9b9ff" stroke-width="3"/>
      <g class="lights"><ellipse cx="56" cy="98" rx="56" ry="58" fill="url(#halo)"/></g>
      ${panes.map((d) => `<path d="${d}" fill="#2a2160" stroke="#2a2160" stroke-width="3"/>`).join('')}
      <g class="lights">
        ${lamps.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="3.200" class="lamp"/>`).join('')}
        ${panes.map((d, i) => `<path class="pane${i + 1}" d="${d}" fill="url(#light)"/>`).join('')}
      </g>
    </g>
  </g>`;

/* A feathered antenna: a stem with a comb on each side */
const antenna = (name: string) => {
  const [a, b, c]: Point[] = [
    [108, 72],
    [102, 36],
    [70, 20],
  ] as Point[];
  let comb = '';
  for (let i = 2; i <= 13; i++) {
    const k = i / 13;
    const here = mix(mix(a!, b!, k), mix(b!, c!, k), k);
    const ahead = Math.atan2(mix(b!, c!, k)[1] - mix(a!, b!, k)[1], mix(b!, c!, k)[0] - mix(a!, b!, k)[0]);
    const size = 12 * Math.sin(Math.PI * (0.12 + 0.8 * k)) + 1;
    for (const side of [-0.95, 0.95])
      comb += `M${at(here)}l${at([Math.cos(ahead + side) * size, Math.sin(ahead + side) * size])}`;
  }
  return `<g class="antenna"><g id="${name}Antenna" fill="none" stroke-linecap="round">
    <path d="${comb}" stroke="#cbb8f7" stroke-width="2.800"/>
    <path d="M108 76Q102 36 70 20" stroke="#f3e9ff" stroke-width="3.600"/>
  </g></g>`;
};

const arm = (name: string) => `<g class="arm"><g id="${name}Arm">
    <path d="M98 144Q86 156 86 170" fill="none" stroke="#c9a9b8" stroke-width="15" stroke-linecap="round"/>
    <path d="M98 143Q86 155 86 169" fill="none" stroke="#f6e3d3" stroke-width="12" stroke-linecap="round"/>
    <path d="M79 168Q86 163 93 168Q95 179 86 179Q77 179 79 168Z" fill="#6a55b8"/>
    <path d="M82 169Q86 166 90 169" fill="none" stroke="#9a86e0" stroke-width="2" stroke-linecap="round"/>
  </g></g>`;

const eye = () => `
    <path d="M89 101Q101 105 113 101" class="lid line"/>
    <g class="eye">
      <ellipse cx="101" cy="101" rx="12.500" ry="15" fill="#1d1440"/>
      <g clip-path="url(#eyeClip)">
        <g class="pupil">
          <ellipse cx="101" cy="103" rx="10" ry="12" fill="url(#iris)"/>
          <ellipse cx="101" cy="101" rx="5.500" ry="7" fill="#150d33"/>
        </g>
        <circle cx="97" cy="94.500" r="4.300" fill="#fff"/>
        <circle cx="105.500" cy="108" r="2" fill="#fff" opacity=".85"/>
      </g>
    </g>
    <path class="happy line" d="M90 105Q101 90 112 105" opacity="0"/>
    <path class="asleep line" d="M90 101Q101 111 112 101" opacity="0"/>
    <path class="brow" d="M93 80Q100 76 108 79" fill="none" stroke="#8d78cf" stroke-width="3.600" stroke-linecap="round"/>
    <ellipse class="cheek" cx="92" cy="117.500" rx="6" ry="3.800" fill="#f79aa5" opacity=".6"/>`;

const star = (x: number, y: number, size: number) =>
  `<path transform="translate(${x} ${y}) scale(${size})" d="M0 -10Q1.500 -1.500 10 0Q1.500 1.500 0 10Q-1.500 1.500 -10 0Q-1.500 -1.500 0 -10Z" fill="url(#star)"/>`;

const folder = (id: string, x: number, y: number, color: string, dark: string, tab: number) => `<g id="${id}">
    <path d="M${x} ${y}h${tab}q2 -8 6 -8h16q4 0 6 8H${x + 84}v46H${x}Z" fill="${color}"/>
    <path d="M${x} ${y + 3}H${x + 84}" stroke="${dark}" stroke-width="2"/>
    <path d="M${x + tab + 9} ${y - 3}h10" stroke="${dark}" stroke-width="2.400" stroke-linecap="round"/>
  </g>`;

export const drawing = `<style>
  .lights { opacity: var(--lit) }
  .l1 { stop-color: hsl(var(--hue) 100% 93%) }
  .l2 { stop-color: hsl(var(--hue) 100% 74%) }
  .l3 { stop-color: hsl(var(--hue) 92% 58%) }
  .lamp { fill: hsl(var(--hue) 100% 78%) }
  .warm { stop-color: hsl(calc(var(--hue) - 12) 95% 60%) }
  .word { fill: hsl(var(--hue) 100% 86%) }
  .line { fill: none; stroke: #2b1c57; stroke-width: 4; stroke-linecap: round }
</style>
<svg viewBox="0 0 240 240">
  <defs>
    <radialGradient id="light" gradientUnits="userSpaceOnUse" cx="92" cy="130" r="92">
      <stop class="l1" offset=".12"/><stop class="l2" offset=".5"/><stop class="l3" offset=".85"/>
    </radialGradient>
    <radialGradient id="halo"><stop class="l2" offset="0" stop-opacity=".4"/><stop class="warm" offset="1" stop-opacity="0"/></radialGradient>
    <linearGradient id="rim"><stop class="l3" offset="0" stop-opacity=".6"/><stop class="l2" offset=".2" stop-opacity="0"/><stop class="l2" offset=".8" stop-opacity="0"/><stop class="l3" offset="1" stop-opacity=".6"/></linearGradient>
    <radialGradient id="ray" gradientUnits="userSpaceOnUse" cx="120" cy="126" r="128"><stop class="l1" offset=".3" stop-opacity=".75"/><stop class="l3" offset="1" stop-opacity="0"/></radialGradient>
    <linearGradient id="ember" x1="0" y1="0" x2="0" y2="1"><stop class="l2" offset="0"/><stop class="l3" offset="1"/></linearGradient>
    <radialGradient id="auraLight"><stop class="warm" offset=".2" stop-opacity=".5"/><stop class="warm" offset=".62" stop-opacity=".2"/><stop class="warm" offset="1" stop-opacity="0"/></radialGradient>
    <radialGradient id="star"><stop class="l1" offset=".3"/><stop class="l2" offset="1"/></radialGradient>
    <radialGradient id="iris" cx=".5" cy=".8" r=".7"><stop class="l1" offset="0"/><stop class="l3" offset=".5"/><stop offset="1" stop-color="#4a2f8f"/></radialGradient>
    <linearGradient id="foreFill" gradientUnits="userSpaceOnUse" x1="110" y1="140" x2="20" y2="50"><stop offset="0" stop-color="#8f7be6"/><stop offset=".6" stop-color="#6a55c4"/><stop offset="1" stop-color="#54409f"/></linearGradient>
    <linearGradient id="hindFill" gradientUnits="userSpaceOnUse" x1="110" y1="140" x2="44" y2="226"><stop offset="0" stop-color="#6b57bf"/><stop offset="1" stop-color="#4a3894"/></linearGradient>
    <radialGradient id="face" cx=".5" cy=".3" r=".75"><stop offset="0" stop-color="#fffaf0"/><stop offset=".6" stop-color="#fbeadb"/><stop offset="1" stop-color="#dcb9c4"/></radialGradient>
    <linearGradient id="belly" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9b7c6"/><stop offset=".5" stop-color="#f3dccf"/><stop offset="1" stop-color="#c7a3bf"/></linearGradient>
    <linearGradient id="ruffFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8cccb"/><stop offset=".55" stop-color="#fff8ec"/><stop offset="1" stop-color="#f3dccf"/></linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a3"/><stop offset="1" stop-color="#d9922e"/></linearGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8705f"/><stop offset="1" stop-color="#7c4250"/></linearGradient>
    <clipPath id="foreClip"><path d="${FORE}"/></clipPath>
    <clipPath id="hindClip"><path d="${HIND}"/></clipPath>
    <clipPath id="eyeClip"><ellipse cx="101" cy="101" rx="12.500" ry="15"/></clipPath>
    <clipPath id="bellyClip"><path d="${fur(120, 172, 25, 30, 9, 4)}"/></clipPath>
  </defs>
  <g id="luma">
    <g class="lights"><circle id="aura" cx="120" cy="126" r="124" fill="url(#auraLight)"/></g>
    <path id="rays" d="${Array.from({ length: 14 }, (_, i) => {
      const turn = (i / 14) * 2 * Math.PI + 0.11;
      const far = i % 2 ? 128 : 112;
      const end = (by: number): Point => [120 + Math.cos(turn + by) * far, 126 + Math.sin(turn + by) * far];
      return `M120 126L${at(end(-0.09))}L${at(end(0.09))}Z`;
    }).join('')}" fill="url(#ray)"/>
    ${both(wing)}
    <g id="torso">
      ${both(() => `<path class="foot" d="M110 196Q107 206 108 211" fill="none" stroke="#6a55b8" stroke-width="10" stroke-linecap="round"/>`)}
      <path d="${fur(120, 172, 25, 30, 9, 4)}" fill="url(#belly)"/>
      <g clip-path="url(#bellyClip)" fill="none" stroke="#9c86d8" stroke-width="5" opacity=".75">
        <path d="M88 176Q120 188 152 176M90 188Q120 200 150 188M98 200Q120 209 142 200"/>
      </g>
      <g id="key">
        <path d="M108 150Q120 164 132 150" fill="none" stroke="#6a55b8" stroke-width="3"/>
        <path d="M120 168V184M120 177h6M120 183h7" stroke="url(#gold)" stroke-width="3.600" fill="none" stroke-linecap="round"/>
        <path d="M120.010 168V184M120 177h6M120 183h7" stroke="#f0b64a" stroke-width="3.400" fill="none" stroke-linecap="round"/>
        <circle cx="120" cy="164" r="5.500" fill="none" stroke="url(#gold)" stroke-width="3.600"/>
      </g>
      <g id="drawer">
        ${folder('folder3', 80, 166, '#b9a6f5', '#7a66c9', 48)}
        ${folder('folder2', 77, 171, '#ffe2a0', '#d09a45', 24)}
        ${folder('folder1', 74, 176, '#fff6e6', '#d3b6a8', 4)}
        <rect x="60" y="182" width="120" height="46" rx="7" fill="url(#wood)"/>
        <rect x="60" y="182" width="120" height="7" rx="3.500" fill="#dc9a7c"/>
        <rect x="67" y="194" width="106" height="28" rx="4" fill="none" stroke="#5f2f40" stroke-width="2" opacity=".7"/>
        <rect x="102" y="197" width="36" height="12" rx="2.500" fill="#fff6e6" stroke="#f0b64a" stroke-width="2"/>
        <path d="M108 203h24" stroke="#b58a8a" stroke-width="2.400" stroke-linecap="round"/>
        <path d="M110 213Q120 221 130 213" fill="none" stroke="#f0b64a" stroke-width="4" stroke-linecap="round"/>
      </g>
      <g id="page">
        <ellipse cx="120" cy="176" rx="50" ry="40" fill="url(#halo)"/>
        <path d="M91 154H141L150 163V204Q150 207 147 207H93Q90 207 90 204V155Z" fill="#fffaf0"/>
        <path d="M141 154V163H150Z" fill="#d9c2d8"/>
        <g stroke="#a592d8" stroke-width="3.400" stroke-linecap="round"><path d="M99 170h30M99 179h42M99 188h36M99 197h24"/></g>
      </g>
      ${both((name) => arm(name))}
      <g id="cloak">
        ${both(
          (name) => `<g>
          <path d="M94 132C66 152 62 196 ${name === 'left' ? '116 226C130 208 134 170 128 138' : '112 224C118 208 122 170 124 138'}Z" fill="url(#foreFill)" stroke="#b9a6f5" stroke-width="3"/>
          <path d="M96 146C78 162 78 186 94 202L101 194C92 182 92 168 103 152Z" fill="#2a2160" stroke="#2a2160" stroke-width="3"/>
          <g class="lights"><g class="ember" fill="url(#ember)">
            <path d="M96 146C78 162 78 186 94 202L101 194C92 182 92 168 103 152Z"/>
          </g></g>
        </g>`,
        )}
        <circle cx="120" cy="181" r="20" fill="#2a2160" stroke="#d9c9ff" stroke-width="2.400"/>
        <g class="lights"><g class="ember">
          <circle cx="120" cy="181" r="32" fill="url(#halo)"/>
          <path transform="translate(53 4)" d="${KEYHOLE}" fill="url(#ember)"/>
        </g></g>
      </g>
      <g id="ruff">
        <path d="${fur(120, 138, 35, 15, 10, 8)}" fill="#d3aebf"/>
        <path d="${fur(120, 135, 32, 13, 9, 8)}" fill="url(#ruffFill)"/>
        <ellipse cx="120" cy="131" rx="29" ry="9" fill="#b98aa8" opacity=".45"/>
      </g>
    </g>
    <g id="head">
      ${both(antenna)}
      <path d="${fur(120, 98, 38, 32, 11, 5)}" fill="url(#face)"/>
      <path class="lights" d="${fur(120, 98, 38, 32, 11, 5)}" fill="url(#rim)"/>
      <path d="M120 60Q112 64 110 74Q117 70 120 78Q123 70 130 74Q128 64 120 60Z" fill="#cbb8f7"/>
      ${both(eye)}
      <path id="smile" class="line" d="M114 116Q120 122 126 116" style="stroke-width:3"/>
      <path id="frown" class="line" d="M114 121Q120 115 126 121" style="stroke-width:3"/>
      <g id="open"><path d="M112 114Q120 112 128 114Q128 125 120 125Q112 125 112 114Z" fill="#4a1f4f"/><path d="M115 121Q120 117 125 121Q123 125 120 125Q117 125 115 121Z" fill="#f2808f"/></g>
      <path id="sweat" d="M154 74Q162 85 154 88Q146 85 154 74Z" fill="#a9e3ff"/>
    </g>
    <g class="word" id="word1"><rect x="2" y="200" width="28" height="7" rx="3.500"/><rect x="2" y="212" width="18" height="7" rx="3.500"/></g>
    <g class="word" id="word2"><rect x="210" y="200" width="28" height="7" rx="3.500"/><rect x="210" y="212" width="20" height="7" rx="3.500"/></g>
    <g class="word" id="word3"><rect x="108" y="48" width="24" height="7" rx="3.500"/></g>
    <g id="stars1">${star(16, 34, 1.2)}${star(216, 158, 1)}${star(120, 26, 0.8)}</g>
    <g id="stars2">${star(222, 34, 1.3)}${star(24, 162, 1)}${star(6, 106, 0.8)}</g>
    <g id="zzz" fill="none" stroke="#cbb8f7" stroke-linecap="round" stroke-linejoin="round">
      <path id="z1" d="M172 54h11l-11 13h11" stroke-width="4.500"/><path id="z2" d="M192 24h15l-15 18h15" stroke-width="5.500"/>
    </g>
  </g>
</svg>`;
