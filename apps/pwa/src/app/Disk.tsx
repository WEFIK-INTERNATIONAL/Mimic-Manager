'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';

/** An invented hosting plan of 10 GB. */
const PLAN = 10;
const FILES: { name: string; size: number; why?: string }[] = [
  { name: 'uploads', size: 3.6 },
  { name: 'site-backup-2024.zip', size: 3.0, why: 'Old backup' },
  { name: 'old-database.sql', size: 1.2, why: 'Database copy' },
  { name: 'debug.log', size: 0.8, why: 'Log file' },
  { name: 'plugins + themes', size: 0.7 }
];
type Place = 'disk' | 'trash' | 'gone';
const START: Place[] = FILES.map(() => 'disk');

const gb = (size: number) => `${size.toFixed(1)} GB`;
const total = (places: Place[], ...counted: Place[]) => FILES.reduce((sum, file, i) => sum + (counted.includes(places[i]) ? file.size : 0), 0);

/** Font widths the typeface offers, in percent. */
const WIDTHS = [50, 75, 100, 125, 150];

/** Makes each name fill the room its file takes: first as tall as the row, then as wide as the font allows. */
function fit(list: HTMLElement) {
  const labels = Array.from(list.querySelectorAll<HTMLElement>('.disk-name'));
  // Every name in every width at once, so that the browser has to lay them out only once.
  const probe = document.createElement('div');
  probe.className = 'disk-probe';
  for (const { textContent } of labels) {
    for (const width of WIDTHS) {
      const sample = document.createElement('span');
      sample.textContent = textContent;
      sample.style.fontStretch = `${width}%`;
      probe.append(sample);
    }
  }
  list.append(probe);
  const samples = Array.from(probe.children, (sample) => sample.getBoundingClientRect().width / 100);
  const spaces = labels.map((label) => label.clientWidth);
  const height = list.clientHeight;
  probe.remove();
  labels.forEach((label, i) => {
    const measured = samples.slice(i * WIDTHS.length, (i + 1) * WIDTHS.length);
    let size = height * Number(label.closest<HTMLElement>('li')!.dataset.share) * 0.92;
    const room = spaces[i] / Math.max(size, 1);
    let width = WIDTHS[WIDTHS.length - 1];
    if (room <= measured[0]) {
      width = WIDTHS[0];
      size = spaces[i] / measured[0];
    } else {
      const next = measured.findIndex((value) => value > room);
      if (next > 0) width = WIDTHS[next - 1] + 25 * ((room - measured[next - 1]) / (measured[next] - measured[next - 1]));
    }
    label.style.fontSize = `${size}px`;
    label.style.fontStretch = `${width}%`;
  });
}

/** Shows what the Storage view is for. */
export function Disk() {
  const list = useRef<HTMLUListElement>(null);
  const [places, setPlaces] = useState(START);
  const used = total(places, 'disk', 'trash');
  const trashed = total(places, 'trash');
  const free = PLAN - used;

  useEffect(() => {
    const node = list.current!;
    const watch = new ResizeObserver(() => fit(node));
    // Watching begins with a first call.
    document.fonts.ready.then(() => watch.observe(node));
    return () => watch.disconnect();
  }, [places]);

  const move = (index: number, place: Place) => setPlaces(places.map((old, i) => (i === index ? place : old)));

  return (
    <div className="disk">
      <ul ref={list}>
        <li className="is-free" data-share={free / PLAN} style={{ '--share': free / PLAN } as CSSProperties}>
          <span className="disk-name">{gb(free)} free</span>
        </li>
        {FILES.map((file, i) => {
          const place = places[i];
          const share = place === 'gone' ? 0 : file.size / PLAN;
          const inside = (
            <>
              <span className="disk-name">{file.name}</span>
              <span className="disk-note">
                <b>{gb(file.size)}</b>
                {file.why && <span>{place === 'trash' ? 'In the trash' : file.why}</span>}
              </span>
            </>
          );
          return (
            <li key={file.name} className={file.why ? `is-leftover is-${place}` : undefined} data-share={share} style={{ '--share': share } as CSSProperties} inert={place === 'gone'}>
              {file.why ? (
                <button
                  type="button"
                  aria-label={place === 'trash' ? `Put ${file.name}, ${gb(file.size)}, back` : `Move ${file.name}, ${gb(file.size)}, to the trash`}
                  onClick={() => move(i, place === 'trash' ? 'disk' : 'trash')}
                >
                  {inside}
                </button>
              ) : (
                <div>{inside}</div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="disk-bar">
        <p role="status">
          {free > 5
            ? `Done. ${gb(free)} free instead of ${gb(PLAN - total(START, 'disk'))}.`
            : trashed
              ? `${gb(trashed)} in the trash. It still takes up space, and one click puts it back.`
              : `${gb(used)} of ${gb(PLAN)} used. Click something you no longer need.`}
        </p>
        {free > 5 ? (
          <button type="button" className="button is-small is-line" onClick={() => setPlaces(START)}>Start again</button>
        ) : (
          <button type="button" className="button is-small" aria-disabled={!trashed} onClick={() => trashed && setPlaces(places.map((place) => (place === 'trash' ? 'gone' : place)))}>
            Empty the trash
          </button>
        )}
      </div>
    </div>
  );
}
