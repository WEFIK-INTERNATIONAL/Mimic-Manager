'use client';

import { useEffect, useState } from 'react';

type Phase = 'ready' | 'saving' | 'broken' | 'undone';

const NEXT: Partial<Record<Phase, [Phase, number]>> = { saving: ['broken', 900], broken: ['undone', 2000] };

/** Shows what the plugin does when an edit breaks the site. */
export function Undo() {
  const [phase, setPhase] = useState<Phase>('ready');

  useEffect(() => {
    const next = NEXT[phase];
    if (!next) return;
    const timer = setTimeout(() => setPhase(next[0]), next[1]);
    return () => clearTimeout(timer);
  }, [phase]);

  const edited = phase === 'saving' || phase === 'broken';
  const busy = Boolean(NEXT[phase]);

  return (
    <figure className="undo" data-phase={phase}>
      <div className="undo-editor">
        <div className="undo-bar">
          <span>bakery-hours.php</span>
          <button type="button" disabled={busy} onClick={() => setPhase('saving')}>
            {phase === 'saving' ? 'Saving…' : phase === 'broken' ? 'Checking the site…' : phase === 'undone' ? 'Break it again' : 'Break the site'}
          </button>
        </div>
        <pre>
          <code>
            <span><i>add_action</i>( <b>&apos;wp_footer&apos;</b>, <b>&apos;bakery_hours&apos;</b> );</span>
            <span><i>function</i> bakery_hours() {'{'}</span>
            <span>{'  '}<i>echo</i> <b>&apos;Open daily from 7 to 15&apos;</b>;</span>
            <span>{'}'}</span>
            <span className={edited ? 'bad' : 'gone'}>bakery_oven_on_fire();</span>
          </code>
        </pre>
      </div>
      <div className="undo-site">
        <div className="undo-address"><i /><i /><i /><span>harbour-bakery.example</span></div>
        {phase === 'broken' ? (
          <p className="undo-error">There has been a critical error on this website.</p>
        ) : (
          <div className="undo-page">
            <strong>Harbour Bakery</strong>
            <p>Fresh bread, every morning.</p>
            <small>Open daily from 7 to 15</small>
          </div>
        )}
      </div>
      <figcaption aria-live="polite">
        {phase === 'undone' ? (
          <span className="undo-note">This change caused a fatal error, so it was undone and your site is still running.</span>
        ) : phase === 'broken' ? (
          'The plugin loads the site after saving and finds the error.'
        ) : (
          'An illustration. Press the button to save a line that calls a missing function.'
        )}
      </figcaption>
    </figure>
  );
}
