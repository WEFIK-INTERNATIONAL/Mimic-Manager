'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import still from '../images/stage-0.webp';
import { DOWNLOAD, VERSION } from '../site';
import type { Director, Phase } from './direct';
import { drawing, showStills } from './drawing';
import { prefersStillness } from './motion';

const LABEL: Record<Phase, string> = { whole: 'Break this page', saving: 'Saving…', broken: 'Undo', restored: 'Break it again' };
const STATUS: Record<Phase, string> = {
  whole: `Free plugin, version ${VERSION}, WordPress 6.4+`,
  saving: 'Saving a mistake…',
  broken: 'The page broke. Press Undo, or wait.',
  restored: 'The change was undone. The page is back.'
};

/** The hero, the canvas behind the page, and the break. */
export function Stage() {
  const stage = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const crash = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const director = useRef<Promise<Director>>(null);
  const directed = useRef<Director>(null);
  const [phase, setPhase] = useState<Phase>('whole');

  /** Fetches the 3D scene and the physics, once. After a lost connection the next press tries again. */
  const call = () =>
    (director.current ??= import('./direct').then(
      ({ direct }) => {
        canvas.current ??= document.createElement('canvas');
        stage.current!.replaceChildren(canvas.current);
        return (directed.current = direct({ canvas: canvas.current, hero: hero.current!, crash: crash.current!, slider: () => slider.current, report: setPhase }));
      },
      (error) => {
        director.current = null;
        throw error;
      }
    ));

  useEffect(() => {
    if (document.documentElement.dataset.stage !== '3d') return;
    const stop = new AbortController();
    const once = { once: true, passive: true, signal: stop.signal };
    const begin = () => {
      if (director.current) return;
      canvas.current = document.createElement('canvas');
      if (drawing(canvas.current)) {
        call().catch(showStills);
        return;
      }
      showStills('There is no graphics card.');
      // The page can break without the scene. What it needs for that is fetched at the first sign of life.
      for (const sign of ['pointermove', 'pointerdown', 'keydown', 'scroll']) addEventListener(sign, () => void call().catch(() => {}), once);
    };
    const start = () => ('requestIdleCallback' in window ? requestIdleCallback(begin, { timeout: 1500 }) : setTimeout(begin, 200));
    if (document.readyState === 'complete') start();
    else addEventListener('load', start, once);
    return () => {
      stop.abort();
      directed.current?.destroy();
      directed.current = director.current = canvas.current = null;
    };
  }, []);

  // The controls go when the page is whole. Whoever used them with the keyboard goes on at the button.
  const wasInside = useRef(false);
  useEffect(() => {
    if (phase === 'restored' && wasInside.current) button.current?.focus({ preventScroll: true });
    wasInside.current = false;
  }, [phase]);

  /** The pointer comes close: the glass shows it, or whatever is still missing for the break is fetched. */
  const reach = () => {
    if (directed.current) directed.current.crack(true);
    else if (!prefersStillness()) call().catch(() => {});
  };

  const press = () => {
    if (phase === 'saving') return;
    if (!prefersStillness()) {
      if (phase === 'broken') directed.current?.undo();
      else {
        setPhase('saving');
        call().then((it) => it.breakPage()).catch(() => setPhase('whole'));
      }
      return;
    }
    // Without movement: fade to the error and back.
    const root = document.documentElement;
    const restore = () => {
      delete root.dataset.crash;
      setPhase('restored');
    };
    if (phase === 'broken') {
      restore();
      return;
    }
    setPhase('broken');
    root.dataset.crash = '';
    setTimeout(() => 'crash' in root.dataset && restore(), 5000);
  };

  return (
    <>
      <div ref={stage} className="stage" aria-hidden="true" />
      <section ref={hero} className="hero">
        <div className="hero-copy">
          <h1>The WordPress file manager with an undo button</h1>
          <p className="lead">Edit, move and delete files without FTP. If a PHP change takes your site down, Mimic Manager puts the old version back by itself.</p>
          <div className="actions">
            <a className="button" href={DOWNLOAD}>Download free</a>
            <button
              ref={button}
              type="button"
              className="button is-white"
              aria-disabled={phase === 'saving'}
              onClick={press}
              onPointerEnter={reach}
              onPointerLeave={() => directed.current?.crack(false)}
            >
              {LABEL[phase]}
            </button>
          </div>
          <p className="fine" role="status">{STATUS[phase]}</p>
        </div>
        <Image className="still" src={still} alt="" sizes="(max-width: 900px) 100vw, 60vw" priority />
        <div ref={crash} className="crash" aria-hidden="true">
          <div>
            <p>There has been a critical error on this website.</p>
            <p><u>Learn more about troubleshooting WordPress.</u></p>
          </div>
          <span>Only an example</span>
        </div>
        {phase === 'broken' && (
          <div className="time" role="group" aria-label="Undo the crash" onFocus={() => (wasInside.current = true)} onBlur={() => (wasInside.current = false)}>
            <button type="button" className="button is-small" onClick={press}>Undo</button>
            <label>
              <span>or drag time back</span>
              <input
                ref={slider}
                type="range"
                min="0"
                max="2.8"
                step="0.05"
                defaultValue="0"
                aria-label="Time since the crash"
                onPointerDown={(event) => directed.current?.hold(event.currentTarget.valueAsNumber)}
                onChange={(event) => directed.current?.hold(event.currentTarget.valueAsNumber)}
                onPointerUp={() => directed.current?.letGo()}
                onKeyUp={() => directed.current?.letGo()}
              />
            </label>
          </div>
        )}
      </section>
    </>
  );
}
