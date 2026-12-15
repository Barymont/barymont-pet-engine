/* Reads an SVG and says what will get in the way of animating it. Without a browser: it looks at the tags, not at how it
   is painted. */

export interface DrawingReport {
  /** the ids that can be parts, in the order they are drawn */
  parts: string[];
  /** what has to be fixed */
  problems: string[];
  /** what is worth knowing */
  advice: string[];
}

const TAG = /<(\/?)([\w:-]+)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
const ATTRIBUTE = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
// what these contain is not seen by itself
const DEFINITIONS = new Set([
  'defs',
  'clipPath',
  'mask',
  'linearGradient',
  'radialGradient',
  'filter',
  'pattern',
  'symbol',
]);
// the names that drawing programs give by themselves
const UNNAMED =
  /^(vector|group|ellipse|rectangle|rect|path|circle|line|polygon|union|subtract|frame|layer|capa|grupo|g|svg|cls|st)[\s_-]*\d*$/i;
const EYES = /eye|ojo/i;
const PUPILS = /pupil|iris/i;
const LIMBS = /arm|hand|leg|foot|wing|tail|ear|fin|head|brazo|mano|pierna|pata|ala|cola|oreja|aleta|cabeza/i;

const list = (names: readonly string[]) => names.map((name) => `"${name}"`).join(', ');

export function checkDrawing(svg: string): DrawingReport {
  const parts: string[] = [];
  const problems: string[] = [];
  const advice: string[] = [];
  const seen = new Set<string>();
  const repeated = new Set<string>();
  const transformed: string[] = [];
  const tags = new Set<string>();
  const classes = new Set<string>();
  let hidden = 0;
  let viewBox = false;
  let handlers = false;

  for (const [, closing, name, rest] of svg.replace(/<!--[^]*?-->|<style[^]*?<\/style>/g, '').matchAll(TAG)) {
    const container = DEFINITIONS.has(name) && !rest.endsWith('/');
    if (closing) {
      if (DEFINITIONS.has(name)) hidden--;
      continue;
    }
    tags.add(name);
    const attributes = Object.fromEntries([...rest.matchAll(ATTRIBUTE)].map(([, key, a, b]) => [key, a ?? b]));
    if (name === 'svg' && attributes.viewBox) viewBox = true;
    if (Object.keys(attributes).some((key) => /^on/i.test(key))) handlers = true;
    for (const word of (attributes.class ?? '').split(/\s+/)) if (word && !hidden) classes.add(word);
    const { id } = attributes;
    if (id !== undefined) {
      if (seen.has(id)) repeated.add(id);
      seen.add(id);
      if (!hidden && !DEFINITIONS.has(name) && name !== 'svg') {
        parts.push(id);
        if (attributes.transform) transformed.push(id);
      }
    }
    if (container) hidden++;
  }

  if (!tags.has('svg')) problems.push('There is no <svg>.');
  else if (!viewBox)
    problems.push('The <svg> has no viewBox: it will not scale. Add one, such as viewBox="0 0 240 240".');
  const named = parts.filter((id) => !UNNAMED.test(id));
  if (!named.length) {
    problems.push(
      'No part has a name. Give a name to the layer of each thing that moves (head, eyes, left_arm…) and export it with ids: in Figma, "Include id attribute".',
    );
  }
  const unnamed = parts.filter((id) => UNNAMED.test(id));
  if (named.length && unnamed.length) advice.push(`Not named, so probably not parts: ${list(unnamed)}.`);
  if (repeated.size) problems.push(`Repeated ids: ${list([...repeated])}. Each one has to be different.`);
  const odd = named.filter((id) => !/^[A-Za-z_][\w-]*$/.test(id));
  if (odd.length) problems.push(`Use only letters, numbers, - and _ in the ids: ${list(odd)}.`);
  if (tags.has('script') || handlers) problems.push('It has scripts. Remove them: a drawing does not need any.');
  if (transformed.length) {
    advice.push(
      `${list(transformed)} have a transform of their own, so their x, y and rotate follow it. If it mirrors or turns them, put it in a <g> inside the part.`,
    );
  }
  if (tags.has('filter'))
    advice.push('It has filters (shadows, blurs), which are slow to animate. Gradients are faster.');
  if (tags.has('image')) advice.push('It has a bitmap inside: its parts cannot be moved, and it weighs more.');
  if (tags.has('text')) advice.push('It has text, which depends on the fonts of each device. Convert it to outlines.');
  if (svg.length > 100_000) advice.push(`It weighs ${Math.round(svg.length / 1024)} KB. SVGO can make it smaller.`);
  if (named.length) {
    // a part can also be a class, for what there are two of
    const names = [...named, ...classes];
    if (!names.some((id) => EYES.test(id))) advice.push('No part is called "eyes": with one, it can blink.');
    if (!names.some((id) => PUPILS.test(id)))
      advice.push('No part is called "pupils": apart from the eyes, it can look around.');
    const limbs = named.filter((id) => LIMBS.test(id));
    if (limbs.length)
      advice.push(
        `These turn from their centre unless you give them an origin, the point of the joint: ${list(limbs)}.`,
      );
  }
  return { parts: named, problems, advice };
}
