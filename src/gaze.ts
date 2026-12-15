/* Where an avatar looks, for any renderer: at the cursor, at what is being typed, or, with nothing to look at, small
   glances around. defineAvatar uses it for `gaze`; with defineCustomAvatar, call look on every frame. */

export type Point = readonly [x: number, y: number];

export interface Gaze {
  /** Where to look from each of these points of the drawing: how far to the right and down, from -1 to 1. While it is
   *  listening, give `reading`: its text box, or null if it has none (it looks down) */
  look: (from: readonly Point[], reading?: HTMLElement | null) => Point[];
  /** stops following the cursor */
  destroy: () => void;
}

// how long it keeps looking at where the cursor stopped; less while reading, to go back to the text
const CURSOR_MS = 2500;
const CURSOR_WHILE_READING_MS = 1500;
// from this far (in widths of the drawing), it looks as much to the side as it can
const REACH = 0.283;
const between = (from: number, to: number) => from + (to - from) * Math.random();

export function createGaze(svg: SVGSVGElement): Gaze {
  const outside = new AbortController();
  let cursor: Point = [0, 0];
  let movedAt = -Infinity;
  let glance: Point = [0, 0];
  let nextGlance = 0;
  addEventListener(
    'pointermove',
    (event) => {
      cursor = [event.clientX, event.clientY];
      movedAt = performance.now();
    },
    { signal: outside.signal },
  );
  /** from points of the drawing to one of the screen */
  const towards = (from: readonly Point[], [x, y]: Point): Point[] => {
    const matrix = svg.getScreenCTM();
    if (!matrix) return from.map(() => [0, 0]); // hidden
    const target = new DOMPoint(x, y).matrixTransform(matrix.inverse());
    const reach = (svg.viewBox.baseVal?.width || svg.getBBox().width) * REACH;
    return from.map(([fromX, fromY]) => {
      const [dx, dy] = [target.x - fromX, target.y - fromY];
      const distance = Math.max(Math.hypot(dx, dy), reach) || 1;
      return [dx / distance, dy / distance];
    });
  };
  return {
    look(from, reading) {
      const now = performance.now();
      if (reading !== undefined && now - movedAt >= CURSOR_WHILE_READING_MS) {
        // like someone reading, it moves to the right as the text grows
        const box = reading?.getBoundingClientRect();
        const { length } = (reading as HTMLInputElement | null)?.value ?? '';
        if (!box?.width) return from.map(() => [Math.min(length / 23, 0.52) - 0.174, 0.6]);
        return towards(from, [box.left + Math.min(box.width - 20, 30 + length * 8), box.top + box.height / 2]);
      }
      if (now - movedAt < CURSOR_MS) return towards(from, cursor);
      if (now > nextGlance) {
        glance = [between(-0.65, 0.65), between(-0.5, 0.55)];
        nextGlance = now + between(900, 2600);
      }
      return from.map(() => glance);
    },
    destroy: () => outside.abort(),
  };
}
