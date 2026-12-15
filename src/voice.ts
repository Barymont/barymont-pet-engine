/* How loud an avatar is speaking right now, from the sound itself or, with only text, made up. The renderer asks for it on
   every frame and opens the mouth that much. */

/** What it says: a piece of text (call it with each one that arrives), a sound that is playing (an <audio>, a <video> or a
 *  MediaStream), or null to be quiet. */
export type Speech = string | HTMLMediaElement | MediaStream | null;

export interface Voice {
  say: (what: Speech) => void;
  /** from 0, quiet, to 1 */
  level: () => number;
  speaking: () => boolean;
}

const MS_PER_LETTER = 60;
// a piece of text moves the mouth at least until the next one arrives, and a long one does not leave it talking alone
const TEXT_MS = [400, 3000];
/** how fast the mouth follows: the larger, the faster */
const SPEED = 28;

let context: AudioContext | undefined;
// a media element can only be connected once in its life
const connected = new WeakMap<HTMLMediaElement | MediaStream, AnalyserNode>();

/** Whether its sound can be read: that of another site, without CORS, would go silent on connecting it. */
function readable(audio: HTMLMediaElement): boolean {
  const { origin, protocol } = new URL(audio.currentSrc || audio.src || location.href, location.href);
  return audio.crossOrigin !== null || origin === location.origin || protocol === 'data:';
}

async function analyse(audio: HTMLMediaElement | MediaStream): Promise<AnalyserNode | undefined> {
  const known = connected.get(audio);
  if (known) return known;
  const element = audio instanceof HTMLMediaElement;
  if (element && !readable(audio)) return undefined;
  context ??= new AudioContext();
  // until someone touches the page this waits, and connecting the element before that would leave it without sound
  await context.resume();
  if (connected.has(audio)) return connected.get(audio);
  const source = element ? context.createMediaElementSource(audio) : context.createMediaStreamSource(audio);
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  source.connect(analyser);
  if (element) source.connect(context.destination);
  connected.set(audio, analyser);
  return analyser;
}

export function createVoice(): Voice {
  let audio: HTMLMediaElement | MediaStream | null = null;
  let analyser: AnalyserNode | undefined;
  let samples = new Float32Array(0);
  let until = 0;
  let level = 0;
  let last = 0;

  const speaking = () => {
    if (audio instanceof HTMLMediaElement) return !audio.paused && !audio.ended;
    return audio ? audio.active : performance.now() < until;
  };
  const loudness = (now: number) => {
    if (!speaking()) return 0;
    if (analyser) {
      if (samples.length !== analyser.fftSize) samples = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(samples);
      const average = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
      return Math.min(1, Math.max(0, average - 0.01) * 6);
    }
    // syllables of different strength, and a pause now and then
    const t = now / 1000;
    const pause = Math.sin(t * 2.1) < -0.85 ? 0 : 1;
    return pause * Math.abs(Math.sin(t * 11)) * (0.6 + 0.4 * Math.sin(t * 4.7));
  };

  return {
    say(what) {
      const now = performance.now();
      audio = null;
      analyser = undefined;
      if (what === null) until = 0;
      else if (typeof what === 'string') {
        const ms = Math.min(TEXT_MS[1], Math.max(TEXT_MS[0], what.length * MS_PER_LETTER));
        until = what ? Math.max(until, now + ms) : 0;
      } else {
        audio = what;
        // if it cannot be read, or not yet, the mouth moves as with text while it plays
        analyse(what).then(
          (node) => {
            if (audio === what) analyser = node;
          },
          () => undefined,
        );
      }
    },
    level() {
      const now = performance.now();
      const elapsed = Math.min((now - last) / 1000, 0.1);
      last = now;
      level += (loudness(now) - level) * (1 - Math.exp(-SPEED * elapsed));
      if (level < 0.005) level = 0;
      return level;
    },
    speaking,
  };
}
