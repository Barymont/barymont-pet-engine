/* Camo's drawing, in profile. Its skin takes its colours from two variables that the poses change (hue and vivid),
   and `shown` makes it all disappear but its eyes and its smile. */
const leg = (x: number, className: string) =>
  `<path d="M${x} 150 Q${x - 12} 168 ${x + 2} 182" class="${className}"/><path d="M${x - 6} 188 H${x + 12}" class="${className}"/>`;

export const drawing = `
<style>
  :host { display: inline-block; width: 200px }
  svg {
    display: block; width: 100%; overflow: visible;
    --skin: hsl(var(--hue) calc(var(--vivid) * 62%) 50%);
    --light: hsl(var(--hue) calc(var(--vivid) * 70%) 72%);
    --dark: hsl(var(--hue) calc(var(--vivid) * 55%) 34%);
  }
  .skin, .light, .dark, .limb, #crest { opacity: var(--shown) }
  .skin { fill: var(--skin) }
  .light { fill: var(--light) }
  .dark { fill: var(--dark) }
  .limb { fill: none; stroke: var(--skin); stroke-width: 15; stroke-linecap: round; stroke-linejoin: round }
  .far { stroke: var(--dark) }
  .crease { fill: none; stroke: var(--dark); stroke-width: 4; stroke-linecap: round }
</style>
<svg viewBox="0 0 280 240">
  <path d="M6 198 Q120 184 274 194" fill="none" stroke="#8a5a3c" stroke-width="15" stroke-linecap="round"/>
  <path d="M20 193 Q120 181 262 189" fill="none" stroke="#b37a52" stroke-width="4" stroke-linecap="round"/>
  <path id="leaf" d="M246 190 Q250 158 276 154 Q278 182 246 190 Z" fill="#6fbf5f"/>
  <g id="chameleon">
    ${leg(92, 'limb far')}${leg(160, 'limb far')}
    <path id="tail" d="M78 146 C38 142 14 168 20 198 C25 224 62 228 66 202 C68 184 44 182 43 198" class="limb"/>
    <g id="body">
      <path d="M66 122 L70 106 L82 110 L88 94 L101 99 L110 86 L122 93 L134 84 L142 96 L120 130 Z" class="dark"/>
      <path d="M60 148 C58 108 98 88 138 94 C172 98 182 132 168 156 C150 178 84 180 60 148 Z" class="skin"/>
      <path d="M82 162 C104 176 148 176 166 158 C150 150 104 150 82 162 Z" class="light"/>
      <g class="spots light"><circle cx="90" cy="130" r="7"/><circle cx="112" cy="114" r="5.5"/><circle cx="118" cy="138" r="8"/><circle cx="84" cy="148" r="4"/></g>
    </g>
    ${leg(106, 'limb')}${leg(174, 'limb')}
    <g id="head">
      <g id="far_eye">
        <circle cx="205" cy="66" r="17" class="dark"/>
        <path d="M198 66 Q208 71 218 66" fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="3" stroke-linecap="round"/>
        <g class="far_look"><circle cx="208" cy="64" r="10.5" fill="#fff"/><circle class="far_pupil" cx="209" cy="64" r="5.5" fill="#1c2530"/></g>
      </g>
      <path id="tongue" d="M222 112 L270 66" stroke="#f0718f" stroke-width="7" stroke-linecap="round"/>
      <path id="jaw" d="M172 112 Q204 156 228 106 Z" fill="#c9405f" stroke="var(--skin)" stroke-width="9" stroke-linejoin="round"/>
      <path d="M130 118 C122 84 134 44 160 32 C172 48 218 70 232 96 C238 112 214 116 188 118 C172 132 142 138 130 118 Z" class="skin"/>
      <path id="crest" d="M137 92 C138 66 148 50 160 42" class="crease"/>
      <path id="smile" d="M230 102 Q206 122 178 112" class="crease"/>
      <circle id="blush" cx="166" cy="112" r="9" fill="#ff7d96"/>
      <g id="near_eye">
        <circle cx="180" cy="78" r="25" class="light"/>
        <circle cx="180" cy="78" r="25" fill="none" stroke="var(--dark)" stroke-width="3"/>
        <path d="M166 80 Q181 87 197 80" class="crease"/>
        <g class="near_look"><circle cx="182" cy="78" r="16" fill="#fff"/><g class="near_pupil"><circle cx="184" cy="78" r="9" fill="#1c2530"/><circle cx="187" cy="74.5" r="3" fill="#fff"/></g></g>
      </g>
    </g>
  </g>
  <g id="fly">
    <ellipse class="wing" cx="266" cy="58" rx="5" ry="9" fill="#a9c7dd" transform="rotate(-30 266 58)"/><ellipse class="wing" cx="275" cy="58" rx="5" ry="9" fill="#a9c7dd" transform="rotate(30 275 58)"/>
    <ellipse cx="270" cy="66" rx="7" ry="5.5" fill="#2c3440"/>
  </g>
  <g id="zzz" fill="#8791a3" font-family="Arial, sans-serif" font-weight="700"><text x="222" y="50" font-size="22">z</text><text x="240" y="30" font-size="30">Z</text></g>
</svg>`;
