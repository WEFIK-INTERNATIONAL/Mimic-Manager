'use client';

import { useEffect } from 'react';
import { clamp, prefersStillness } from './motion';

/**
 * For browsers without scroll-driven animations in CSS: gives elements marked data-progress a --p that runs from 0 to 1
 * while they cross the window. Without it they rest at the end.
 */
export function Progress() {
  useEffect(() => {
    if (prefersStillness() || CSS.supports('animation-timeline: view()')) return;
    const visible = new Set<HTMLElement>();
    let frame = 0;
    const update = () => {
      frame = 0;
      for (const node of visible) {
        const box = node.getBoundingClientRect();
        node.style.setProperty('--p', clamp((innerHeight - box.top) / (innerHeight + box.height)).toFixed(4));
      }
    };
    const request = () => {
      frame ||= requestAnimationFrame(update);
    };
    const watch = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) visible[isIntersecting ? 'add' : 'delete'](target as HTMLElement);
      request();
    });
    document.querySelectorAll<HTMLElement>('[data-progress]').forEach((node) => watch.observe(node));
    addEventListener('scroll', request, { passive: true });
    addEventListener('resize', request);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
      removeEventListener('scroll', request);
      removeEventListener('resize', request);
    };
  }, []);
  return null;
}
