'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import files from '../images/files.webp';
import still from '../images/stage-0.webp';
import { DOWNLOAD, VERSION } from '../site';
import { clamp, lerp, prefersStillness, smooth, swell } from './motion';
import type { Pose, StageScene, Target } from './scene';

type Phase = 'whole' | 'saving' | 'broken' | 'restored';

const AMBER = [255, 178, 26];
const INK = [27, 16, 5];
/** The background of the page WordPress shows after a crash. */
const CRASH = [241, 241, 241];

/** The break, in seconds: a moment to save, the fall, stillness, and the way back. */
const SAVE = 0.4;
const FALL = 1.9;
const HOLD = 1.1;
const BACK = 1.2;

type Stop = Pick<Pose, 'x' | 'y' | 'scale' | 'yaw' | 'pitch' | 'gap'>;

/** Where the stack stands beside the hero and sections 2 to 5, on wide and on tall windows. */
const WIDE: Stop[] = [
  { x: 0.74, y: 0.6, scale: 1, yaw: 45, pitch: 30, gap: 0.72 },
  { x: 0.755, y: 0.57, scale: 1.06, yaw: 60, pitch: 21, gap: 0.76 },
  { x: 0.25, y: 0.83, scale: 0.82, yaw: 40, pitch: 14, gap: 0.7 },
  { x: 0.735, y: 0.52, scale: 0.8, yaw: 30, pitch: 24, gap: 0.95 },
  { x: 0.25, y: 0.56, scale: 0.96, yaw: 45, pitch: 34, gap: 0.62 }
];
const TALL: Stop[] = [
  // y is worked out from the words above it.
  { x: 0.5, y: 0, scale: 1, yaw: 45, pitch: 30, gap: 0.72 },
  { x: 0.5, y: 0.33, scale: 0.92, yaw: 60, pitch: 21, gap: 0.74 },
  { x: 0.47, y: 0.4, scale: 0.6, yaw: 40, pitch: 15, gap: 0.6 },
  { x: 0.5, y: 0.31, scale: 0.68, yaw: 30, pitch: 24, gap: 0.9 },
  { x: 0.5, y: 0.33, scale: 0.92, yaw: 45, pitch: 34, gap: 0.62 }
];

const mix = (a: number[], b: number[], k: number) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], k))).join(', ')})`;

interface Piece {
  node: HTMLElement;
  /** x, y and rotation, 60 times a second. */
  path: Float32Array;
}

/** Works out one fall in advance. Playing it backwards then ends exactly where it began. */
function fall(node: HTMLElement, blast: { x: number; y: number }, floor: number): Piece {
  const box = node.getBoundingClientRect();
  const dx = box.left + box.width / 2 - blast.x;
  const dy = box.top + box.height / 2 - blast.y;
  const away = Math.hypot(dx, dy) || 1;
  const steps = Math.ceil(FALL * 60) + 2;
  const path = new Float32Array(steps * 3);
  let [x, y, turn] = [0, 0, 0];
  // Some land on top of others.
  floor -= Math.random() * 64;
  let vx = (dx / away) * 110 + (Math.random() - 0.5) * 460;
  let vy = (dy / away) * 260 - 240 - Math.random() * 260;
  let spin = (Math.random() - 0.5) * (box.width > 160 ? 1.4 : 9);
  for (let i = 0; i < steps; i++) {
    // The blast needs a moment to get there.
    if (i / 60 > away / 3200) {
      vy += 2500 / 60;
      x += vx / 60;
      y += vy / 60;
      turn += spin / 60;
      if (box.bottom + y > floor) {
        y = floor - box.bottom;
        vy *= -0.3;
        vx *= 0.55;
        spin *= 0.5;
      }
      // The sides of the window hold, so nothing is lost from view.
      const inside = clamp(x, 8 - box.left, innerWidth - 8 - box.right);
      if (inside !== x) {
        x = inside;
        vx *= -0.4;
      }
    }
    path.set([x, y, turn], i * 3);
  }
  return { node, path };
}

/** Puts a copy in place of an element, cut into letters, words and buttons that can fall. The original keeps its text and focus. */
function shatter(source: HTMLElement, blast: { x: number; y: number }, floor: number) {
  const copy = source.cloneNode(true) as HTMLElement;
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  copy.classList.add('copy');
  for (const node of [copy, ...copy.querySelectorAll('[id]')]) node.removeAttribute('id');
  if (getComputedStyle(source).position !== 'fixed') {
    Object.assign(copy.style, { left: `${source.offsetLeft}px`, top: `${source.offsetTop}px`, width: `${source.offsetWidth}px` });
  }
  source.after(copy);
  source.classList.add('is-away');
  const pieces: HTMLElement[] = [];
  const cut = (text: string, whole: boolean): HTMLElement => {
    const span = document.createElement('span');
    span.className = 'piece';
    if (whole) {
      span.textContent = text;
      pieces.push(span);
    } else {
      span.append(...Array.from(text, (letter) => cut(letter, true)));
    }
    return span;
  };
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  for (const text of texts) {
    const parent = text.parentElement!;
    if (parent.closest('a, button')) continue;
    text.replaceWith(...text.data.split(/(\s+)/).map((word) => (word.trim() ? cut(word, !parent.closest('h1')) : word)));
  }
  pieces.push(...copy.querySelectorAll<HTMLElement>('a, button, img'));
  const loose = pieces.length ? pieces : [copy];
  return {
    pieces: (source.matches('header') ? [copy] : loose).map((node) => fall(node, blast, floor)),
    remove() {
      copy.remove();
      source.classList.remove('is-away');
    }
  };
}

/** Why the 3D scene cannot be used here, or an empty string. */
function obstacle() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return 'no WebGL 2';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|softpipe|basic render/i.test(name) ? `drawn without a graphics card: ${name}` : '';
}

/** Runs the scene and the break. Returns what the page needs to talk to it. */
function direct(canvas: HTMLCanvasElement, hero: HTMLElement, crash: HTMLElement, report: (phase: Phase) => void) {
  const root = document.documentElement;
  const find = (name: string) => document.querySelector<HTMLElement>(`[data-${name}]`)!;
  const beats = Array.from(document.querySelectorAll<HTMLElement>('[data-beat]'));
  const [flight, pin, landing, finale] = [find('flight'), find('pin'), find('landing'), find('finale')];
  const copy = hero.querySelector<HTMLElement>('.hero-copy')!;
  const closingCopy = finale.querySelector<HTMLElement>('.finale-copy')!;
  const header = document.querySelector<HTMLElement>('.top')!;

  let scene: StageScene | null = null;
  let gone = false;
  let frame = 0;
  let last = 0;
  let begun = 0;
  let cracked = false;
  let fallen: ReturnType<typeof shatter>[] = [];
  let ratio = Math.min(devicePixelRatio, 1.5);
  let slow = 0;
  let size = { width: 0, height: 0, view: 0, wide: true, unit: 0 };
  let marks: number[] = [];
  let [takeoff, touchdown] = [0, 0];
  let target: Target | null = null;
  const pointer = { x: 0, y: 0, atX: 0, atY: 0 };
  const eased = { beat: -1, dive: 0, build: 0 };

  const measure = () => {
    const [width, height] = [canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight];
    // `view` is the height with the browser's bars showing, so nothing jumps when a phone hides them.
    const view = (scene && pin.offsetHeight) || innerHeight;
    const wide = width >= 900;
    const changed = width !== size.width || height !== size.height;
    size = { width, height, view, wide, unit: wide ? Math.min(view * 0.36, width * 0.22) : Math.min(width * 0.37, view * 0.22) };
    if (!scene) return;
    if (changed) scene.resize(width, height, ratio);
    const top = (node: HTMLElement) => node.getBoundingClientRect().top + scrollY;
    marks = [0, ...beats.map((beat) => top(beat) + (beat.offsetHeight - view) / 2)];
    takeoff = top(flight) - view * 0.35;
    touchdown = top(flight) + flight.offsetHeight - view;
    const [inner, outer] = [landing.getBoundingClientRect(), pin.getBoundingClientRect()];
    const crop = parseFloat(getComputedStyle(landing.querySelector('img')!).objectPosition) / 100;
    target = { x: inner.left, y: inner.top - outer.top, width: inner.width, height: inner.height, crop };
  };

  /** Seconds since the glass broke: from the clock while the button's break runs, otherwise from the scroll position. */
  const breakTime = (now: number) => {
    const passed = (now - begun) / 1000 - SAVE;
    if (passed < 0) return 0.014;
    if (passed < FALL + HOLD) return Math.min(passed, FALL);
    const k = clamp((passed - FALL - HOLD) / BACK);
    return FALL * (1 - (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2));
  };

  const finish = () => {
    if (!begun) return;
    begun = 0;
    // The pointer may still rest on the button. The page is whole again all the same.
    cracked = false;
    fallen.forEach((part) => part.remove());
    fallen = [];
    crash.style.opacity = '';
    root.style.removeProperty('--ground');
    report('restored');
  };

  const draw = (now: number) => {
    const step = Math.min(now - last, 100);
    last = now;

    let time = 0;
    if (begun) {
      time = breakTime(now);
      const passed = (now - begun) / 1000 - SAVE;
      if (passed > 0 && !fallen.length) {
        const blast = { x: size.width * (size.wide ? 0.72 : 0.5), y: size.view * (size.wide ? 0.42 : 0.7) };
        fallen = [copy, header].map((node) => shatter(node, blast, innerHeight - 6));
        report('broken');
      }
      if (passed > FALL + HOLD + BACK) finish();
      const at = Math.min(time * 60, FALL * 60);
      const i = Math.floor(at);
      for (const { node, path } of fallen.flatMap((part) => part.pieces)) {
        const [x, y, turn] = [0, 1, 2].map((n) => lerp(path[i * 3 + n], path[i * 3 + 3 + n], at - i));
        node.style.transform = `translate(${x}px, ${y}px) rotate(${turn}rad)`;
      }
    } else if (cracked) {
      time = 0.014;
    }
    const drained = begun ? smooth(0.08, 0.45, time) : 0;
    if (begun) {
      crash.style.opacity = String(smooth(0.5, 0.75, time));
      root.style.setProperty('--ground', mix(AMBER, CRASH, drained));
    }

    if (!scene) return;
    const at = scrollY;
    const ending = finale.getBoundingClientRect();
    const closing = at > touchdown && ending.top < size.view;
    const dive = clamp((at - takeoff) / (touchdown - takeoff));
    let beat = marks.length - 1;
    for (let i = 1; i < marks.length; i++) {
      if (at < marks[i]) {
        beat = i - 1 + clamp((at - marks[i - 1]) / (marks[i] - marks[i - 1]));
        break;
      }
    }
    beat += at > marks[marks.length - 1] ? 0.5 * clamp((at - marks[marks.length - 1]) / (takeoff - marks[marks.length - 1])) : 0;
    // Whole again just before the last headline reaches the top.
    const build = clamp((size.view - ending.top) / (size.view * 0.9));

    // The object follows the scroll position with a little weight. The page itself scrolls natively.
    const pull = eased.beat < 0 || dive >= 1 ? 1 : 1 - Math.exp(-step / 90);
    eased.beat = lerp(Math.max(0, eased.beat), beat, pull);
    eased.dive = dive >= 1 ? 1 : lerp(eased.dive, dive, pull);
    eased.build = lerp(eased.build, closing ? build : 0, 1 - Math.exp(-step / 140));
    pointer.atX = lerp(pointer.atX, pointer.x, 1 - Math.exp(-step / 200));
    pointer.atY = lerp(pointer.atY, pointer.y, 1 - Math.exp(-step / 200));

    const b = closing ? 0 : eased.beat;
    const stops = size.wide ? WIDE : TALL;
    const from = Math.min(Math.floor(b), stops.length - 1);
    const to = Math.min(from + 1, stops.length - 1);
    const k = smooth(0.12, 0.88, b - from);
    const stop = (name: keyof Stop) => lerp(stops[from][name], stops[to][name], k);
    // On phones the stack stands below the words of the hero and of the last section, whatever their height.
    const below = (words: HTMLElement) => (words.getBoundingClientRect().bottom + 16 + size.unit * 1.62) / size.view;
    const y = size.wide || from > 0 ? stop('y') : lerp(below(closing ? closingCopy : copy), stops[to].y, k);
    // Once the live demo runs, its window stays put and the flight is over.
    const running = landing.querySelector('iframe') !== null;
    const flying = closing || running ? 0 : eased.dive;
    const calm = 1 - smooth(0, 0.2, flying);
    if (!time && !closing) time = 0.95 * swell(0.5, 0.92, 1.08, 1.46, b);

    scene.draw(
      {
        x: stop('x'),
        y: (y * size.view) / size.height,
        scale: stop('scale') * size.unit,
        yaw: stop('yaw') + calm * (Math.sin(now / 2100) * 2.2 + pointer.atX * 7),
        pitch: stop('pitch') + calm * (Math.sin(now / 2700) * 1.1 + pointer.atY * 4),
        gap: stop('gap') + Math.sin(now / 1500) * 0.012,
        twist: swell(3.38, 3.56, 3.58, 3.84, b),
        close: smooth(3.86, 4, b) * (1 - smooth(0, 0.22, flying)),
        copies: swell(1.56, 1.96, 2.12, 2.46, b),
        drop: swell(2.56, 2.96, 3.1, 3.44, b),
        time,
        dive: flying,
        build: closing ? eased.build : 1,
        ground: begun ? mix(AMBER, CRASH, drained) : mix(AMBER, INK, smooth(0.5, 0.92, flying))
      },
      target
    );
    beats.forEach((node, i) => {
      node.style.setProperty('--shown', String(1 - smooth(0.34, 0.5, Math.abs(eased.beat - i - 1))));
    });
    flight.toggleAttribute('data-landed', running || eased.dive > 0.992);
    if (!('ready' in root.dataset)) root.dataset.ready = '';

    // Draw fewer pixels when the machine cannot keep up.
    slow = slow * 0.92 + (step > 26 ? 0.08 : 0);
    if (slow > 0.6 && ratio > 0.75) {
      ratio = Math.max(0.75, ratio - 0.25);
      scene.resize(size.width, size.height, ratio);
      slow = 0;
    }
  };

  const needed = () => {
    if (gone || document.hidden) return false;
    if (begun) return true;
    if (!scene) return false;
    return scrollY < touchdown || !flight.hasAttribute('data-landed') || finale.getBoundingClientRect().top < size.view;
  };
  const tick = (now: number) => {
    frame = 0;
    if (!needed()) return;
    draw(now);
    wake();
  };
  const wake = () => {
    if (!frame && needed()) {
      if (performance.now() - last > 200) last = performance.now() - 16;
      frame = requestAnimationFrame(tick);
    }
  };

  /** Falls back to pictures and plain sections. */
  const goFlat = (reason: unknown) => {
    console.info('Mimic Manager: showing still pictures instead of the 3D scene.', reason);
    scene = null;
    delete root.dataset.ready;
    // Browsers count the sections below as jumping although nobody sees them, unless they are hidden meanwhile.
    root.dataset.switching = '';
    const later = (run: () => void) => requestAnimationFrame(() => requestAnimationFrame(run));
    later(() => {
      delete root.dataset.stage;
      later(() => delete root.dataset.switching);
    });
  };

  const load = async () => {
    if (root.dataset.stage !== '3d' || gone) return;
    const problem = obstacle();
    if (problem) {
      goFlat(problem);
      return;
    }
    try {
      const font = getComputedStyle(root).getPropertyValue('--font-display');
      const screen = document.createElement('img');
      screen.src = files.src;
      // The typeface is only for the title on the small page. Its stand-in may be missing on this machine, which is fine.
      const letters = document.fonts.load(`850 100px ${font}`).catch(() => []);
      const [{ createScene }] = await Promise.all([import('./scene'), screen.decode(), letters]);
      if (gone) return;
      const make = async () => {
        const made = await createScene(canvas, font, screen);
        if (gone) {
          made.dispose();
          return;
        }
        scene = made;
        // For e2e/stills.mjs, which takes the still pictures.
        if (process.env.NODE_ENV === 'development') Object.assign(window, { scene });
        size.width = 0;
        measure();
        eased.beat = -1;
        wake();
      };
      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        scene = null;
        delete root.dataset.ready;
      });
      canvas.addEventListener('webglcontextrestored', () => void make().catch(goFlat));
      await make();
    } catch (error) {
      // For example an old browser or a lost connection. The page is complete without the scene.
      goFlat(error);
    }
  };
  const stop = new AbortController();
  const { signal } = stop;
  // The still picture is the scene's first frame, so the scene can wait for a sign of the visitor, or for three quiet seconds.
  const settle = () => {
    let asked = false;
    const start = () => {
      if (asked) return;
      asked = true;
      if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 800 });
      else setTimeout(load, 100);
    };
    for (const sign of ['pointermove', 'pointerdown', 'touchstart', 'scroll', 'keydown']) addEventListener(sign, start, { signal, once: true, passive: true });
    setTimeout(start, 3000);
    if (scrollY > 0) start();
  };
  if (document.readyState === 'complete') settle();
  else addEventListener('load', settle, { signal, once: true });
  addEventListener('scroll', wake, { signal, passive: true });
  addEventListener('resize', () => (measure(), wake()), { signal });
  addEventListener('pageshow', () => (measure(), wake()), { signal });
  document.addEventListener('visibilitychange', () => (document.hidden ? finish() : wake()), { signal });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    addEventListener('pointermove', (event) => Object.assign(pointer, { x: event.clientX / innerWidth - 0.5, y: event.clientY / innerHeight - 0.5 }), { signal, passive: true });
  }
  // Sections below can change height, for example when a question is opened.
  const watch = new ResizeObserver(() => (measure(), wake()));
  watch.observe(document.body);
  measure();

  return {
    crack(on: boolean) {
      cracked = on;
      wake();
    },
    breakPage() {
      if (begun) return;
      measure();
      begun = performance.now();
      report('saving');
      wake();
    },
    destroy() {
      gone = true;
      stop.abort();
      watch.disconnect();
      cancelAnimationFrame(frame);
      finish();
      scene?.dispose();
    }
  };
}

const LABEL: Record<Phase, string> = { whole: 'Break this page', saving: 'Saving…', broken: 'Undoing…', restored: 'Break it again' };

/** The hero, the canvas behind the page, and the break. */
export function Stage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hero = useRef<HTMLElement>(null);
  const crash = useRef<HTMLDivElement>(null);
  const director = useRef<ReturnType<typeof direct>>(null);
  const [phase, setPhase] = useState<Phase>('whole');
  const busy = phase === 'saving' || phase === 'broken';

  useEffect(() => {
    director.current = direct(canvas.current!, hero.current!, crash.current!, setPhase);
    return () => director.current?.destroy();
  }, []);

  const breakPage = () => {
    if (busy) return;
    if (!prefersStillness()) {
      director.current?.breakPage();
      return;
    }
    // Without movement: fade to the error and back.
    const root = document.documentElement;
    setPhase('broken');
    root.dataset.crash = '';
    setTimeout(() => {
      delete root.dataset.crash;
      setPhase('restored');
    }, 2600);
  };

  return (
    <>
      <canvas ref={canvas} className="stage" aria-hidden="true" />
      <section ref={hero} className="hero">
        <div className="hero-copy">
          <h1>The WordPress file manager with an undo button</h1>
          <p className="lead">Edit, move and delete files without FTP. If a PHP change takes your site down, Mimic Manager puts the old version back by itself.</p>
          <div className="actions">
            <a className="button" href={DOWNLOAD}>Download free</a>
            <button
              type="button"
              className="button is-white"
              aria-disabled={busy}
              onClick={breakPage}
              onPointerEnter={() => director.current?.crack(true)}
              onPointerLeave={() => director.current?.crack(false)}
            >
              {LABEL[phase]}
            </button>
          </div>
          <p className="fine" role="status">
            {phase === 'broken'
              ? 'The page broke. The change is being undone.'
              : phase === 'restored'
                ? 'The change was undone. The page is back.'
                : `Version ${VERSION}, for WordPress 6.4 and newer`}
          </p>
        </div>
        <Image className="still" src={still} alt="" sizes="(max-width: 900px) 100vw, 60vw" priority />
        <div ref={crash} className="crash" aria-hidden="true">
          <div>
            <p>There has been a critical error on this website.</p>
            <p><u>Learn more about troubleshooting WordPress.</u></p>
          </div>
          <span>Example. Undoing it now.</span>
        </div>
      </section>
    </>
  );
}
