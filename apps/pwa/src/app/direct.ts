/** Directs the home page: the 3D scene behind it, the break, and the way back. Loaded after the page itself. */
import files from '../images/files.webp';
import { showStills } from './drawing';
import { FILM, filmPage, filmRoom, solidLetter } from './fall';
import { clamp, follow, lerp, smooth, swell, type Spring } from './motion';
import { hurry, watch, type Film } from './physics';
import { pages, stamp } from './pictures';
import { CRASH, GAP, SEAT, WAVE, createScene, type Films, type Pose, type StageScene } from './scene';
import { CUBE, carve, isSolid } from './shapes';
import { camera, inRoom, type Camera, type Shot, type Target, type Vec } from './space';

export type Phase = 'whole' | 'saving' | 'broken' | 'restored';

const AMBER: Vec = [1, 178 / 255, 26 / 255];
const INK: Vec = [27 / 255, 16 / 255, 5 / 255];

/** The break, in seconds: how long it waits for a scene that is not ready, at least this long to save, how long the wreck lies there, how long it waits for a hand, and the way back. */
const HASTE = 2.5;
const SAVE = 0.35;
const REST = 1.8;
const PATIENCE = 20;
const BACK = 2.2;

type Stop = Pick<Pose, 'x' | 'y' | 'scale' | 'yaw' | 'pitch' | 'gap'>;

/** Where the stack stands beside the hero and sections 2 to 5, on wide and on tall windows. */
const WIDE: Stop[] = [
  { x: 0.74, y: 0.6, scale: 1, yaw: 45, pitch: 30, gap: GAP },
  { x: 0.755, y: 0.55, scale: 1, yaw: 60, pitch: 24, gap: 0.76 },
  { x: 0.25, y: 0.83, scale: 0.84, yaw: 40, pitch: 14, gap: 0.7 },
  { x: 0.735, y: 0.52, scale: 0.8, yaw: 30, pitch: 24, gap: 0.92 },
  { x: 0.25, y: 0.56, scale: 0.96, yaw: 45, pitch: 34, gap: 0.62 }
];
const TALL: Stop[] = [
  // y is worked out from the words above it.
  { x: 0.5, y: 0, scale: 1, yaw: 45, pitch: 30, gap: GAP },
  { x: 0.5, y: 0.31, scale: 0.86, yaw: 60, pitch: 24, gap: 0.74 },
  { x: 0.47, y: 0.4, scale: 0.6, yaw: 40, pitch: 15, gap: 0.6 },
  { x: 0.5, y: 0.31, scale: 0.68, yaw: 30, pitch: 24, gap: 0.9 },
  { x: 0.5, y: 0.33, scale: 0.92, yaw: 45, pitch: 34, gap: 0.62 }
];

const mix = (a: Vec, b: Vec, k: number) => a.map((v, i) => lerp(v, b[i], k)) as Vec;
const spring = (at = 0): Spring => ({ at, speed: 0 });
const pause = (seconds: number) => new Promise<void>((done) => setTimeout(done, seconds * 1000));
/** The grey of the crash spreads from the glass, slowly at first. */
const spread = (time: number) => WAVE * smooth(0.22, 1.5, time) ** 2;

/** Milliseconds between two pictures on this screen while nothing is going on. A phone that saves power shows fewer. On faster screens 60 a second are enough, and sharpness is worth more. */
async function cadence() {
  const times: number[] = [];
  for (let i = 0; i < 9; i++) times.push(await new Promise<number>(requestAnimationFrame));
  return clamp(times.slice(1).map((time, i) => time - times[i]).sort((a, b) => a - b)[4], 16, 34);
}

/** Every character of a headline with its place in the window. */
function characters(title: HTMLElement) {
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const found: { char: string; line: DOMRect }[] = [];
  while (walker.nextNode()) {
    const text = walker.currentNode as Text;
    Array.from(text.data).forEach((char, i) => {
      if (!char.trim()) return;
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      found.push({ char, line: range.getBoundingClientRect() });
    });
  }
  return found;
}

/** A headline as solid letters. */
function solid(title: HTMLElement) {
  const size = parseFloat(getComputedStyle(title).fontSize);
  return characters(title).map(({ char, line }) => solidLetter(char, line, size));
}

/**
 * Puts a copy in place of an element, cut into the parts that fall: words, buttons, and the letters of the headline
 * unless they are solid. The original keeps its text and focus.
 */
function double(source: HTMLElement, hasSolidTitle = false) {
  const box = source.getBoundingClientRect();
  const copy = source.cloneNode(true) as HTMLElement;
  copy.setAttribute('aria-hidden', 'true');
  copy.classList.add('copy');
  copy.querySelectorAll('[role]').forEach((node) => node.removeAttribute('role'));
  // Links and buttons also work where they come to rest. The keyboard reaches the real ones only.
  copy.querySelectorAll<HTMLElement>('a, button').forEach((node) => (node.tabIndex = -1));
  const bar = getComputedStyle(source).position === 'fixed';
  Object.assign(copy.style, { left: `${bar ? box.left : source.offsetLeft}px`, top: `${bar ? box.top : source.offsetTop}px`, width: `${box.width}px`, visibility: 'hidden' });
  source.after(copy);
  if (bar) return { copy, pieces: [copy] };
  const pieces: HTMLElement[] = [];
  const piece = (text: string) => {
    const span = document.createElement('span');
    span.className = 'piece';
    span.textContent = text;
    pieces.push(span);
    return span;
  };
  const title = copy.querySelector('h1');
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  for (const text of texts) {
    if (text.parentElement!.closest('a, button') || (hasSolidTitle && title!.contains(text))) continue;
    const parts = text.data.split(/(\s+)/).map((word) => {
      if (!word.trim()) return word;
      if (!title?.contains(text)) return piece(word);
      const letters = document.createElement('span');
      letters.className = 'word';
      letters.append(...Array.from(word, piece));
      return letters;
    });
    text.replaceWith(...parts);
  }
  pieces.push(...copy.querySelectorAll<HTMLElement>('a, button'));
  return { copy, pieces };
}

/** Letters for the scene, and how they fall. */
interface Script {
  list: { char: string; size: number }[];
  film: Film;
  perUnit: number;
}

const script = (things: { char: string; size: number }[], made: { film: Film; perUnit: number }): Script => ({ ...made, list: things.map(({ char, size }) => ({ char, size: size / made.perUnit })) });

/** The last headline's fall, with the camera and the height it was made for. */
interface Ending extends Script {
  key: string;
  shot: Shot;
  top: number;
}

/** A break that is under way. */
interface Break {
  /** Falling, lying there until `until`, going back since `since`, or in the visitor's hand. */
  mode: 'fall' | 'rest' | 'back' | 'hand';
  time: Spring;
  goal: number;
  until: number;
  since: number;
  from: number;
  /** The camera when it began, and how far the page was scrolled. */
  shot: Shot;
  scrolled: number;
  films: Films;
  letters: Script | null;
  /** What falls as HTML. */
  pieces: { node: HTMLElement; box: DOMRect }[];
  film: Film;
  perUnit: number;
  restore(): void;
}

/** The parts of the page that take part, and how to tell it what is going on. */
interface Crew {
  canvas: HTMLCanvasElement;
  hero: HTMLElement;
  crash: HTMLElement;
  slider(): HTMLInputElement | null;
  report(phase: Phase): void;
}

export function direct({ canvas, hero, crash, slider, report }: Crew) {
  const root = document.documentElement;
  const find = (name: string) => document.querySelector<HTMLElement>(`[data-${name}]`)!;
  const beats = Array.from(document.querySelectorAll<HTMLElement>('[data-beat]'));
  const [flight, pin, landing, finale] = [find('flight'), find('pin'), find('landing'), find('finale')];
  const copy = hero.querySelector<HTMLElement>('.hero-copy')!;
  const still = hero.querySelector<HTMLElement>('.still')!;
  const lastWords = finale.querySelector<HTMLElement>('.finale-copy')!;
  const lastTitle = finale.querySelector('h2')!;
  const header = document.querySelector<HTMLElement>('.top')!;
  const typeface = `850 100px ${getComputedStyle(root).getPropertyValue('--font-display')}`;

  let scene: StageScene | null = null;
  /** Until the scene is there, or it is clear that there will be none. */
  let lighting: Promise<void> | null = null;
  let room: { rings: Film; loose: Film } | null = null;
  let filming: Promise<void> | null = null;
  let crisis: Break | null = null;
  let saving = false;
  /** The camera while the page is saving. The film of the letters is made for it. */
  let frozen: Shot | null = null;
  /** Made in advance. The end of the page shows it backwards. */
  let ending: Ending | null = null;
  let playing: Ending | null = null;
  let rehearsing = '';
  /** Whose letters the scene holds at the moment. */
  let holding: Script | null = null;
  let gone = false;
  let frame = 0;
  let last = 0;
  /** Milliseconds of rest, which stand still during a break. */
  let idle = 0;
  /** When a light last ran through the glass. */
  let glow = -9999;
  let told = 0;
  let sharpness = Math.min(devicePixelRatio, 2);
  /** How many pictures come late, or far too late, averaged over the last seconds. */
  let [late, crawling] = [0, 0];
  /** Milliseconds without trouble since the picture became less sharp, and how often it may become sharper again. */
  let [quick, chances] = [0, 1];
  let pace = 17;
  let size = { width: 0, height: 0, view: 0, wide: true, unit: 0 };
  let marks: number[] = [];
  let [takeoff, touchdown] = [0, 0];
  let target: Target | null = null;
  let shown: Shot = { ...WIDE[0], dive: 0 };
  const pointer = { x: 0, y: 0, button: false, glass: false };
  const eased = { beat: spring(-1), dive: spring(), build: spring(), yaw: spring(), pitch: spring(), crack: spring(), peek: spring(), lamps: [spring(-1.1), spring(0.4)], sway: [spring(), spring(), spring()] };

  const measure = () => {
    const [width, height] = [canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight];
    // `view` is the height with the browser's bars showing, so nothing jumps when a phone hides them.
    const view = (scene && pin.offsetHeight) || innerHeight;
    const wide = width >= 900;
    if (width !== size.width) finish();
    const changed = width !== size.width || height !== size.height;
    size = { width, height, view, wide, unit: wide ? Math.min(view * 0.36, width * 0.22) : Math.min(width * 0.37, view * 0.22) };
    if (!scene) return;
    if (changed) scene.resize(width, height, sharpness);
    const top = (node: HTMLElement) => node.getBoundingClientRect().top + scrollY;
    marks = [0, ...beats.map((beat) => top(beat) + (beat.offsetHeight - view) / 2)];
    takeoff = top(flight) - view * 0.35;
    touchdown = top(flight) + flight.offsetHeight - view;
    const [inner, outer] = [landing.getBoundingClientRect(), pin.getBoundingClientRect()];
    const crop = parseFloat(getComputedStyle(landing.querySelector('img')!).objectPosition) / 100;
    target = { x: inner.left, y: inner.top - outer.top, width: inner.width, height: inner.height, crop };
    void rehearse();
  };

  const film = () => (filming ??= filmRoom(root.dataset.stage === '3d').then((made) => void (room = made)));

  const canBeSolid = (title: HTMLElement) => Boolean(scene) && isSolid(title.textContent!) && document.fonts.check(typeface);
  /** Where the stack stands beside a headline: on phones below the words, whatever their height. */
  const beside = (words: HTMLElement, shift = 0): Shot => {
    const { x, y, scale, yaw, pitch } = (size.wide ? WIDE : TALL)[0];
    const share = size.wide ? y : (words.getBoundingClientRect().bottom + shift + 16 + size.unit * 1.62) / size.view;
    return { x, y: (share * size.view) / size.height, scale: scale * size.unit, yaw, pitch, dive: 0 };
  };
  /** The camera steps back while everything falls, and returns with it. */
  const wreck = (shot: Shot, time: number): Shot => {
    if (!scene) return shot;
    const k = smooth(0.05, 1.5, time);
    return {
      ...shot,
      x: lerp(shot.x, size.wide ? 0.7 : 0.5, k),
      y: lerp(shot.y, ((size.wide ? 0.43 : 0.42) * size.view) / size.height, k),
      scale: shot.scale * lerp(1, size.wide ? 0.84 : 0.8, k),
      yaw: lerp(shot.yaw, 40, k) + eased.peek.at * smooth(0.3, 1.2, time) * 9,
      pitch: lerp(shot.pitch, 35, k)
    };
  };
  /** Films things falling, as seen from a camera that starts at `shot`. */
  const filmFrom = (shot: Shot, things: Parameters<typeof filmPage>[0], zone: Parameters<typeof filmPage>[3], near: number) => {
    const eye = (at: Shot) => camera(at, null, size.width, size.height);
    return filmPage(things, eye(shot), eye(wreck(shot, FILM)), zone, near, room!.rings);
  };

  /** Cuts out letters one at a time, before all of them are needed at once. */
  const prepare = async (things: { char: string }[]) => {
    for (const { char } of things) if (carve(char)) await pause(0);
  };

  /** Films the last headline, as it stands when the end of the page has arrived. */
  const rehearse = async () => {
    const key = `${size.width} ${size.view} ${lastTitle.textContent}`;
    if (!room || rehearsing === key) return;
    rehearsing = key;
    ending = null;
    if (!canBeSolid(lastTitle)) return;
    const shift = size.view * 0.1 - finale.getBoundingClientRect().top;
    const shot = beside(lastWords, shift);
    const top = lastTitle.getBoundingClientRect().top + shift;
    const things = solid(lastTitle).map((thing) => ({ ...thing, top: thing.top + shift }));
    const made = await filmFrom(shot, things, size.wide ? [0.05, 0.55, 0.6, 0.94] : [0.06, 0.94, 0.55, 0.97], 0);
    await prepare(things);
    if (rehearsing !== key) return;
    ending = { ...script(things, made), key, shot, top };
    wake();
  };
  const cast = (next: Script | null) => {
    if (next && next !== holding) scene?.setLetters(next.list);
    holding = next ?? holding;
  };

  const undo = () => {
    if (crisis && crisis.mode !== 'back') Object.assign(crisis, { mode: 'back', since: performance.now(), from: crisis.time.at });
    wake();
  };
  const finish = () => {
    if (!crisis) return;
    crisis.restore();
    crisis = null;
    // The pointer may still rest on the button or the glass. The page is whole again all the same.
    Object.assign(pointer, { button: false, glass: false });
    eased.crack = spring();
    crash.style.opacity = still.style.opacity = '';
    document.body.style.backgroundColor = '';
    glow = performance.now();
    report('restored');
  };

  /** Moves the time of a break: by itself, or after the visitor's hand. */
  const advance = (b: Break, now: number, seconds: number) => {
    if (b.mode === 'hand') {
      follow(b.time, b.goal, 0.07, seconds);
      b.time.at = clamp(b.time.at, 0, FILM);
      if (now > b.until) undo();
      return;
    }
    b.time.speed = 0;
    if (b.mode === 'fall') {
      // At full speed until everything hangs in the air, then slowly, then on.
      b.time.at = Math.min(FILM, b.time.at + seconds * (1 - 0.72 * swell(0.1, 0.2, 0.36, 0.6, b.time.at)));
      if (b.time.at === FILM) Object.assign(b, { mode: 'rest', until: now + REST * 1000 });
    } else if (b.mode === 'rest') {
      if (now > b.until) undo();
    } else {
      const k = clamp((now - b.since) / 1000 / (BACK * lerp(0.35, 1, b.from / FILM)));
      b.time.at = b.from * (1 - (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2));
      if (k === 1) finish();
    }
  };
  /** Lets the slider show where time is. */
  const tell = (b: Break, now: number) => {
    const node = slider();
    if (!node) return;
    if (b.mode !== 'hand') node.value = String(b.time.at);
    const value = Number(node.value);
    node.style.setProperty('--at', String(value / FILM));
    if (now - told < 500 && b.mode !== 'hand') return;
    told = now;
    node.setAttribute('aria-valuetext', `${value.toFixed(1)} seconds after the crash`);
  };

  /** What every picture has in common: the light, small movements, and nothing special going on. */
  const calmPose = (now: number, seconds: number): Pose => {
    follow(eased.lamps[0], pointer.x * -0.55, 0.5, seconds);
    follow(eased.lamps[1], pointer.y * -0.4, 0.5, seconds);
    eased.sway.forEach((ring, i) => follow(ring, pointer.x * 0.16, 0.3 + i * 0.22, seconds));
    return {
      ...shown,
      gap: GAP + Math.sin(idle / 1700) * 0.012,
      twist: 0,
      close: 0,
      copies: 0,
      drop: 0,
      time: 0,
      wave: 0,
      slip: 0,
      ground: AMBER,
      drift: [eased.lamps[0].at, eased.lamps[1].at],
      sway: eased.sway.map((ring) => ring.at) as Vec,
      gleam: lerp(-1.4, 1.4, smooth(0, 900, now - glow))
    };
  };

  const drawBreak = (b: Break, now: number, seconds: number) => {
    // Read before anything is written. Otherwise the browser has to work out the page twice for every picture.
    const moved = scrollY - b.scrolled;
    advance(b, now, seconds);
    if (crisis !== b) return;
    const time = b.time.at;
    tell(b, now);
    crash.style.opacity = String(smooth(1, 1.35, time));
    document.body.style.backgroundColor = `rgb(${mix(AMBER, CRASH, smooth(0.4, 1.3, time)).map((v) => Math.round(v * 255)).join(' ')})`;
    // Without the scene, the still picture goes with the yellow that it is painted on.
    if (!scene) still.style.opacity = String(1 - smooth(0.4, 1.3, time));
    // While it lies there, the whole room scrolls with the page. What has come home already does so by itself.
    const lifted = moved * smooth(0, 0.35, time);
    follow(eased.peek, pointer.x, 0.4, seconds);
    const shot = wreck(b.shot, time);
    shot.y -= lifted / size.height;
    const from: Camera = scene
      ? scene.draw({ ...calmPose(now, seconds), ...shot, time, wave: spread(time), slip: b.letters ? moved / b.letters.perUnit : 0 }, null, b.films)
      : camera(shot, null, size.width, size.height);
    const body = [0, 0, 0, 0, 0, 0, 1];
    b.pieces.forEach(({ node, box }, i) => {
      node.style.transform = inRoom(from, { left: box.left, top: box.top - lifted, width: box.width, height: box.height }, b.perUnit, watch(b.film, i, time, body));
    });
    if (Math.abs(moved) > size.view * 0.7) finish();
  };

  const drawEnd = (now: number, seconds: number, build: number, stage: StageScene) => {
    if (eased.build.at < 0) {
      eased.build = spring();
      playing = ending;
      cast(playing);
    }
    // The window or the words have changed meanwhile, for example into another language.
    if (playing?.key !== rehearsing) playing = null;
    follow(eased.build, build, 0.2, seconds);
    const time = room && eased.build.at < 0.998 ? FILM * (1 - eased.build.at) : 0;
    const shot = wreck(playing?.shot ?? beside(lastWords, size.view * 0.1 - finale.getBoundingClientRect().top), time);
    // How far the headline still has to go, or has gone, from where it was filmed.
    const shift = playing ? playing.top - lastTitle.getBoundingClientRect().top : 0;
    if (!size.wide) shot.y -= shift / size.height;
    lastTitle.classList.toggle('is-away', Boolean(playing) && time > 0);
    stage.draw({ ...calmPose(now, seconds), ...shot, time, wave: spread(time), slip: playing && size.wide ? shift / playing.perUnit : 0 }, null, room && { ...room, letters: playing?.film ?? null });
  };

  const draw = (now: number) => {
    const passed = Math.min(now - last, 1000);
    const step = Math.min(passed, 100);
    const seconds = step / 1000;
    last = now;
    // Fewer pixels when the machine cannot keep up for a while. Changed before drawing, so nothing flashes.
    late = lerp(late, step > pace * 1.5 ? 1 : 0, 1 - Math.exp(-step / 1000));
    crawling = lerp(crawling, step > 45 ? 1 : 0, 1 - Math.exp(-step / 2500));
    quick = late < 0.1 ? quick + step : 0;
    const recovered = quick > 8000 && chances > 0 && sharpness < Math.min(devicePixelRatio, 2);
    if (scene && ((late > 0.5 && sharpness >= 1) || recovered)) {
      // The browser may only have been busy with loading. One chance, so that it does not go back and forth.
      if (recovered) chances--;
      late = crawling = quick = 0;
      sharpness *= recovered ? 1 / 0.75 : 0.75;
      scene.resize(size.width, size.height, sharpness);
    } else if (scene && crawling > 0.6 && !crisis && !saving) {
      goFlat('This device draws too slowly.');
      return;
    }
    if (crisis) {
      // A slow machine shows fewer pictures of the break, not a slower one.
      drawBreak(crisis, now, passed / 1000);
      return;
    }
    if (!scene) return;
    idle += step;
    follow(eased.peek, 0, 0.4, seconds);

    const at = scrollY;
    const end = finale.getBoundingClientRect().top;
    if (at > touchdown && end < size.view) {
      // Whole again just before the last headline reaches the top.
      drawEnd(now, seconds, clamp((size.view - end) / (size.view * 0.9)), scene);
      return;
    }
    eased.build.at = -1;

    const dive = clamp((at - takeoff) / (touchdown - takeoff));
    const rest = marks[marks.length - 1];
    const next = marks.findIndex((mark) => at < mark);
    const beat = next < 0 ? marks.length - 1 + 0.5 * clamp((at - rest) / (takeoff - rest)) : next - 1 + clamp((at - marks[next - 1]) / (marks[next] - marks[next - 1]));
    // The object follows the scroll position like something with weight. The page itself scrolls natively.
    if (eased.beat.at < 0) eased.beat = spring(beat);
    follow(eased.beat, beat, 0.15, seconds);
    if (dive >= 1) eased.dive = spring(1);
    else follow(eased.dive, dive, 0.15, seconds);

    const b = eased.beat.at;
    const stops = size.wide ? WIDE : TALL;
    const from = clamp(Math.floor(b), 0, stops.length - 1);
    const to = Math.min(from + 1, stops.length - 1);
    const k = smooth(0.12, 0.88, b - from);
    const stop = (name: keyof Stop) => lerp(stops[from][name], stops[to][name], k);
    // Once the live demo runs, its window stays put and the flight is over.
    const running = landing.querySelector('iframe') !== null;
    const flying = running ? 0 : eased.dive.at;
    const calm = 1 - smooth(0, 0.2, flying);
    const pose = calmPose(now, seconds);
    shown = frozen ?? {
      x: stop('x'),
      y: size.wide || from ? (stop('y') * size.view) / size.height : lerp(beside(copy).y, (stops[to].y * size.view) / size.height, k),
      scale: stop('scale') * size.unit,
      yaw: stop('yaw') + calm * (Math.sin(idle / 2300) * 1.7 + Math.sin(idle / 3900) * 0.8 + follow(eased.yaw, pointer.x * 8, 0.35, seconds)),
      pitch: stop('pitch') + calm * (Math.sin(idle / 2900) * 0.9 + Math.sin(idle / 4700) * 0.4 + follow(eased.pitch, pointer.y * 5, 0.35, seconds)),
      dive: flying
    };
    follow(eased.crack, frozen || pointer.button || pointer.glass ? 1 : 0, 0.12, seconds);
    scene.draw(
      {
        ...pose,
        ...shown,
        gap: pose.gap - GAP + stop('gap'),
        // Three clicks, like a combination lock. Then it closes, and a light runs through the glass.
        twist: 0.34 * smooth(3.3, 3.4, b) + 0.34 * smooth(3.44, 3.54, b) + 0.32 * smooth(3.58, 3.68, b) - smooth(3.76, 3.92, b),
        close: smooth(3.88, 4, b) * (1 - smooth(0, 0.22, flying)),
        gleam: b > 3.7 ? lerp(-1.4, 1.4, smooth(3.98, 4.24, b)) : pose.gleam,
        copies: swell(1.7, 2.02, 2.16, 2.46, b),
        drop: swell(2.66, 2.98, 3.1, 3.4, b),
        time: b < 0.2 ? 0.016 * eased.crack.at : 0.66 * swell(0.5, 0.94, 1.08, 1.48, b),
        ground: mix(AMBER, INK, smooth(0.62, 0.95, flying))
      },
      target,
      room && { ...room, letters: null }
    );
    beats.forEach((node, i) => node.style.setProperty('--shown', String(1 - smooth(0.34, 0.5, Math.abs(b - i - 1)))));
    flight.toggleAttribute('data-landed', running || eased.dive.at > 0.992);
    if (!('ready' in root.dataset)) {
      root.dataset.ready = '';
      glow = now + 400;
    }
  };

  const needed = () => {
    if (gone || document.hidden) return false;
    if (crisis) return true;
    if (!scene) return false;
    return scrollY < touchdown || !flight.hasAttribute('data-landed') || finale.getBoundingClientRect().top < size.view;
  };
  const tick = (now: number) => {
    frame = 0;
    if (!needed()) return;
    try {
      draw(now);
    } catch (error) {
      finish();
      goFlat(error);
    }
    wake();
  };
  const wake = () => {
    if (frame || !needed()) return;
    if (performance.now() - last > 200) last = performance.now() - 16;
    frame = requestAnimationFrame(tick);
  };

  const goFlat = (reason: unknown) => {
    scene = null;
    lastTitle.classList.remove('is-away');
    showStills(reason);
  };

  const light = async () => {
    try {
      // Painted before the shaders are sent. The first use of a 2D canvas waits until the graphics card has nothing else to do.
      const mark = stamp();
      const load = async () => createImageBitmap(await (await fetch(files.src)).blob());
      const [rhythm, screen] = await Promise.all([
        cadence(),
        load(),
        // The stand-in typeface may be missing on this machine, which is fine.
        document.fonts.load(typeface).catch(() => [])
      ]);
      pace = rhythm;
      const make = async () => {
        const made = await createScene(canvas, pages(typeface), mark, screen);
        // A break that began without the scene also ends without it.
        while (crisis || frozen) await pause(0.1);
        if (gone) return made.dispose();
        scene = made;
        holding = null;
        // For e2e/stills.mjs, which takes the still pictures.
        if (process.env.NODE_ENV === 'development') Object.assign(window, { scene, filmRoom });
        size.width = 0;
        measure();
        eased.beat.at = -1;
        wake();
        void film().then(rehearse);
      };
      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        finish();
        scene = null;
        lastTitle.classList.remove('is-away');
        delete root.dataset.ready;
      });
      canvas.addEventListener('webglcontextrestored', () => void make().catch(goFlat));
      await make();
    } catch (error) {
      // No graphics card, an old browser or a lost connection. The page is complete without the scene.
      goFlat(error);
    }
  };

  /** Whether an event is on the glass while it stands in the hero. */
  const onGlass = ({ clientX, clientY, target: node }: MouseEvent) => {
    if (!scene || crisis || frozen || eased.beat.at > 0.15 || (node as Element).closest('a, button, input')) return false;
    const { view } = camera(shown, null, size.width, size.height);
    const w = view[7] * SEAT + view[15];
    const [x, y] = [(((view[4] * SEAT + view[12]) / w + 1) / 2) * size.width, ((1 - (view[5] * SEAT + view[13]) / w) / 2) * size.height];
    return Math.hypot(clientX - x, clientY - y) < shown.scale * CUBE * 1.3;
  };

  const breakPage = async () => {
    if (crisis || saving) return;
    saving = true;
    hurry(true);
    report('saving');
    let restore = () => {};
    try {
      const began = performance.now();
      await Promise.race([lighting, pause(HASTE)]);
      measure();
      const shot = (frozen = scene && 'ready' in root.dataset ? { ...shown } : beside(copy));
      wake();
      const { width } = size;
      await film();
      const title = copy.querySelector('h1')!;
      let letters: Script | null = null;
      if (canBeSolid(title)) {
        const things = solid(title);
        const made = await filmFrom(shot, things, size.wide ? [0.05, 0.52, 0.58, 0.84] : [0.06, 0.94, 0.5, 0.84], 0);
        letters = script(things, made);
        await prepare(things);
        cast(letters);
        await pause(0);
      }
      const doubles = [double(copy, Boolean(letters)), double(header)];
      const real = [copy, header];
      restore = () => {
        doubles.forEach((one) => one.copy.remove());
        real.forEach((node) => node.classList.remove('is-away'));
      };
      const pieces = doubles.flatMap((one) => one.pieces).map((node) => ({ node, box: node.getBoundingClientRect() }));
      const fall = await filmFrom(shot, pieces.map(({ box }) => box), size.wide ? [0.06, 0.5, 0.68, 0.88] : [0.1, 0.9, 0.62, 0.84], 1.3);
      // Words are too small to throw a shadow that anybody sees.
      const slabs = pieces.flatMap(({ box }, i) => (box.height > 40 ? [i] : [])).slice(0, 8);
      scene?.setSlabs(slabs.map((i) => ({ width: pieces[i].box.width / fall.perUnit, height: pieces[i].box.height / fall.perUnit })));
      await pause(SAVE - (performance.now() - began) / 1000);
      // The copies take over a few frames early, still in place, so that the browser has painted them when they start to move.
      real.forEach((node) => node.classList.add('is-away'));
      doubles.forEach((one) => {
        one.copy.style.visibility = '';
        one.copy.querySelector('button')?.addEventListener('click', undo);
      });
      for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next));
      if (gone || document.hidden || width !== size.width || scrollY > size.view * 0.7) return;
      if (letters) doubles[0].copy.querySelector('h1')!.style.opacity = '0';
      crisis = {
        mode: 'fall',
        time: spring(0.016),
        goal: 0,
        until: 0,
        since: 0,
        from: 0,
        shot,
        scrolled: scrollY,
        films: { ...room!, letters: letters && letters.film, slabs: { film: fall.film, bodies: slabs } },
        letters,
        pieces,
        ...fall,
        restore
      };
      report('broken');
      wake();
    } finally {
      hurry(false);
      saving = false;
      frozen = null;
      if (!crisis) {
        restore();
        report('whole');
      }
    }
  };

  const stop = new AbortController();
  const { signal } = stop;
  addEventListener('scroll', wake, { signal, passive: true });
  addEventListener('resize', () => (measure(), wake()), { signal });
  addEventListener('pageshow', () => (measure(), wake()), { signal });
  addEventListener('keydown', (event) => event.key === 'Escape' && undo(), { signal });
  document.addEventListener('visibilitychange', () => (document.hidden ? finish() : wake()), { signal });
  hero.addEventListener('click', (event) => onGlass(event) && void breakPage(), { signal });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    addEventListener('pointermove', (event) => {
      const glass = onGlass(event);
      Object.assign(pointer, { x: event.clientX / innerWidth - 0.5, y: event.clientY / innerHeight - 0.5, glass });
      hero.style.cursor = glass ? 'pointer' : '';
    }, { signal, passive: true });
  }
  // Sections below can change height, for example when a question is opened.
  const watcher = new ResizeObserver(() => (measure(), wake()));
  watcher.observe(document.body);
  measure();
  if (root.dataset.stage === '3d') lighting = light();
  // Without the scene, this was only loaded because somebody is about to press the button.
  else void film();

  return {
    /** The pointer rests on the button, and the glass shows it. */
    crack(on: boolean) {
      pointer.button = on;
    },
    breakPage,
    undo,
    /** The visitor takes hold of time. */
    hold(goal: number) {
      if (!crisis) return;
      Object.assign(crisis, { mode: 'hand', goal, until: performance.now() + PATIENCE * 1000 });
    },
    /** Let go near the beginning, the page completes itself. Anywhere else it waits. */
    letGo() {
      if (crisis?.mode === 'hand' && crisis.goal < 0.25) undo();
    },
    destroy() {
      gone = true;
      stop.abort();
      watcher.disconnect();
      cancelAnimationFrame(frame);
      finish();
      scene?.dispose();
    }
  };
}

export type Director = ReturnType<typeof direct>;
