/* Nox's drawing: an SVG like any other, in which the parts that move have an id or a class. Everything that glows takes
   its colour from --glow, made from the variables that the poses change (hue and power). The glows are gradients and not
   blur filters, because the browser would compute a filter again on every frame. */
const fin = (side: 'left' | 'right') => `
  <g id="${side}_fin">
    <g${side === 'right' ? ' transform="matrix(-1 0 0 1 240 0)"' : ''}>
      <path d="M80 66 L56 22 Q53 15 61 19 L104 54 Z" fill="url(#metal)" stroke="#8f9be0" stroke-opacity="0.5"/>
      <path d="M80 56 L64 28 L92 52 Z" class="glow" opacity="0.75"/>
    </g>
  </g>`;
const hand = (side: 'left' | 'right') => `
  <g id="${side}_hand">
    <g${side === 'right' ? ' transform="matrix(-1 0 0 1 240 0)"' : ''}>
      <circle cx="42" cy="172" r="24" fill="url(#halo)" opacity="0.5"/>
      <path d="M30 164 Q42 154 54 164 L56 178 Q52 192 41 192 Q29 191 28 178 Z" fill="url(#metal)" stroke="#8f9be0" stroke-opacity="0.5"/>
      <path d="M31 166 Q42 158 53 166" class="line" stroke-width="3"/>
      <path d="M38 190 L38 180 M46 190 L46 180" stroke="#0a0d22" stroke-width="2" stroke-linecap="round"/>
    </g>
  </g>`;
const panel = (side: 'left' | 'right') => `
  <g>
    <g${side === 'right' ? ' transform="matrix(-1 0 0 1 240 0)"' : ''}>
      <path d="M6 76 L46 84 L46 132 L6 138 Z" class="glow" fill-opacity="0.14"/>
      <path d="M6 76 L46 84 L46 132 L6 138 Z" class="line" stroke-width="1.2"/>
      <path class="line code" stroke-width="2.4" d="M12 88 L40 92 M12 98 L32 100.4 M12 108 L40 109 M12 118 L26 118 M12 128 L40 126"/>
    </g>
  </g>`;

// a circle: the comet with its tail, and the dashes. Lying down, it becomes the ring
const ring = `
  <circle r="102" class="line" stroke-width="2" opacity="0.5"/>
  <g class="orbit">
    <circle r="102" class="line" stroke-width="7" stroke-dasharray="3 14.8"/>
    <path d="M102 0 A102 102 0 0 0 51 -88.3" class="line" stroke-width="9" opacity="0.6"/>
    <path d="M102 0 A102 102 0 0 0 95.8 -34.9" class="line" stroke-width="15"/>
    <circle cx="102" r="9" fill="#fff"/>
  </g>`;
/** Dots scattered around a point, from the closest to the furthest. */
const dots = (count: number, x: number, y: number) =>
  Array.from({ length: count }, (_, i) => {
    const [angle, far] = [i * 2.4, 50 + (i % 5) * 14];
    const [cx, cy] = [x + Math.cos(angle) * far, y + Math.sin(angle) * far];
    return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${2 + (i % 3) * 0.8}" class="glow"/>`;
  }).join('');

export const drawing = `
<style>
  :host { display: inline-block; width: 200px; }
  svg { --glow: hsl(var(--hue) 95% calc(56% + 6% * min(var(--power), 1))) }
  svg { display: block; width: 100%; overflow: visible }
  .glow { fill: var(--glow) }
  .line { fill: none; stroke: var(--glow); stroke-linecap: round; stroke-linejoin: round }
  .aura { opacity: calc(0.4 * var(--power)) }
  .lit { opacity: calc(0.85 * var(--power)) }
  .stop { stop-color: var(--glow) }
</style>
<svg viewBox="0 0 240 250">
  <defs>
    <linearGradient id="metal" x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="#7d88d8"/><stop offset="0.35" stop-color="#3d4490"/><stop offset="1" stop-color="#171a44"/>
    </linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#11153a"/><stop offset="1" stop-color="#04050f"/>
    </linearGradient>
    <radialGradient id="halo">
      <stop offset="0" class="stop" stop-opacity="0.65"/><stop offset="0.5" class="stop" stop-opacity="0.18"/><stop offset="1" class="stop" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="core_light">
      <stop offset="0" stop-color="#fff"/><stop offset="0.35" stop-color="#fff" stop-opacity="0.85"/><stop offset="1" class="stop" stop-opacity="0.9"/>
    </radialGradient>
    <linearGradient id="fire" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff"/><stop offset="0.25" class="stop" stop-opacity="0.95"/><stop offset="1" class="stop" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="light" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" class="stop" stop-opacity="0.75"/><stop offset="1" class="stop" stop-opacity="0.05"/>
    </linearGradient>
    <clipPath id="upper_half"><rect x="-115" y="-115" width="230" height="115"/></clipPath>
    <clipPath id="lower_half"><rect x="-115" y="0" width="230" height="115"/></clipPath>
    <clipPath id="visor_shape"><path d="M78 76 H162 Q172 76 172 87 L169 111 Q166 124 152 124 H88 Q74 124 71 111 L68 87 Q68 76 78 76 Z"/></clipPath>
  </defs>
  <ellipse class="lit" cx="120" cy="238" rx="64" ry="9" fill="url(#halo)"/>
  <g id="stunt">
    <g id="robot">
      <g id="confetti">${dots(18, 120, 120)}</g>
      <circle class="aura" cx="120" cy="118" r="116" fill="url(#halo)"/>
      <g transform="translate(120 142) rotate(-12) scale(1 0.24)" opacity="0.55">
        <g clip-path="url(#upper_half)">${ring}</g>
      </g>
      <g id="screens">${panel('left')}${panel('right')}</g>
      <path id="flame" d="M106 200 Q120 206 134 200 Q131 224 120 240 Q109 224 106 200 Z" fill="url(#fire)"/>
      <path d="M92 148 H148 L140 190 Q136 203 120 203 Q104 203 100 190 Z" fill="url(#metal)" stroke="#8f9be0" stroke-opacity="0.5"/>
      <path d="M104 196 Q120 204 136 196" class="line" stroke-width="3"/>
      <circle class="lit" cx="120" cy="172" r="30" fill="url(#halo)"/>
      <circle cx="120" cy="172" r="14" fill="#080a1f" stroke="#8f9be0" stroke-opacity="0.6"/>
      <g id="core">
        <path d="M120 162 L128.7 167 L128.7 177 L120 182 L111.3 177 L111.3 167 Z" class="line" stroke-width="2"/>
        <circle cx="120" cy="172" r="5.5" fill="url(#core_light)"/>
      </g>
      ${fin('left')}${fin('right')}
      <rect x="46" y="80" width="18" height="38" rx="8" fill="url(#metal)" stroke="#8f9be0" stroke-opacity="0.5"/>
      <rect x="176" y="80" width="18" height="38" rx="8" fill="url(#metal)" stroke="#8f9be0" stroke-opacity="0.5"/>
      <path d="M51 89 V109 M189 89 V109" class="line" stroke-width="3"/>
      <path d="M84 48 H156 Q184 48 186 76 L183 116 Q179 142 152 144 H88 Q61 142 57 116 L54 76 Q56 48 84 48 Z" fill="url(#metal)" stroke="#a3aef0" stroke-opacity="0.6" stroke-width="1.5"/>
      <path d="M68 66 Q74 55 90 54 H132" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="4" stroke-linecap="round"/>
      <path d="M108 48 L112 60 H128 L132 48" fill="#171a44"/><circle cx="120" cy="54" r="3" class="glow"/>
      <path d="M78 76 H162 Q172 76 172 87 L169 111 Q166 124 152 124 H88 Q74 124 71 111 L68 87 Q68 76 78 76 Z" fill="url(#glass)"/>
      <g clip-path="url(#visor_shape)">
        <ellipse cx="120" cy="106" rx="62" ry="36" fill="url(#halo)" opacity="0.5"/>
        <rect id="scanline" x="66" y="70" width="108" height="10" fill="url(#light)"/>
        <g id="face">
          <g id="eyes">
            <ellipse cx="97" cy="96" rx="20" ry="22" fill="url(#halo)"/><ellipse cx="143" cy="96" rx="20" ry="22" fill="url(#halo)"/>
            <rect x="89" y="84" width="16" height="24" rx="7" class="glow"/><rect x="135" y="84" width="16" height="24" rx="7" class="glow"/>
            <rect x="92" y="87" width="5" height="8" rx="2.5" fill="#fff"/><rect x="138" y="87" width="5" height="8" rx="2.5" fill="#fff"/>
          </g>
          <path id="happy_eyes" d="M87 101 Q97 84 107 101 M133 101 Q143 84 153 101" class="line" stroke-width="6"/>
          <path id="mouth" d="M108 112 Q120 119 132 112" class="line" stroke-width="3"/>
          <path id="voice" d="M104 112 L108 110 L112 115 L116 107 L120 117 L124 106 L128 115 L132 110 L136 112" class="line" stroke-width="2.5"/>
        </g>
        <path d="M70 72 H112 L92 128 H66 Z" fill="#fff" opacity="0.07"/>
      </g>
      <path d="M78 76 H162 Q172 76 172 87 L169 111 Q166 124 152 124 H88 Q74 124 71 111 L68 87 Q68 76 78 76 Z" class="line" stroke-width="1.5" opacity="0.7"/>
      ${hand('left')}${hand('right')}
      <g transform="translate(120 142) rotate(-12) scale(1 0.24)" opacity="1">
        <g clip-path="url(#lower_half)">${ring}</g>
      </g>
    </g>
  </g>
  <g id="beam">
    <ellipse cx="120" cy="120" rx="34" ry="135" fill="url(#halo)"/>
    <rect x="117" y="-10" width="6" height="250" rx="3" fill="#fff"/>
  </g>
  <g id="shock" class="line">
    <ellipse cx="120" cy="130" rx="112" ry="42" stroke-width="2"/>
    <ellipse cx="120" cy="130" rx="84" ry="31" stroke-width="4"/>
    <ellipse cx="120" cy="130" rx="54" ry="20" stroke-width="6"/>
  </g>
  <g id="sparks">${dots(18, 120, 130)}</g>
  <g id="cone">
    <path d="M94 108 H146 L170 236 H70 Z" fill="url(#light)"/>
    <path d="M88 140 H152 M82 172 H158 M76 204 H164" class="line" stroke-width="1" opacity="0.6"/>
    <path d="M70 236 H170" class="line" stroke-width="3"/>
  </g>
</svg>`;
