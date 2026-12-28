# ADR-0022: A renderer of our own, real physics, and time in the visitor's hand

- **Status:** APPROVED (requested by the owner, design left to us, 2026-12-24)
- **Date:** 2026-12-24
- **Context:** The owner asks: "make sure all animation become more smooth and perfect and jaws drop and visitors shocked how's this possible and seo becomes top, also there should be a small wefik branding (not too much highlighted). make sure page insights scores come 90+, but don't decrease quality and animations." Builds on [ADR-0021](0021-home-page-break-and-undo.md), which stays valid except where this document says otherwise.

## What is wrong today

Measured on the live site with an Intel UHD 630, the graphics of an ordinary office computer, at 1920×969:

| Moment | Frames that come late | Longest stall |
|---|---|---|
| First movement until the scene is ready | 14 % | 117 ms |
| Hero, nobody touches anything | 19 % | 33 ms |
| The break | 18 % | 133 ms |
| Sections 1 to 4 | 4 % | 83 ms |

One frame costs the graphics card 11.5 ms. The page notices and lowers its own sharpness to 75 %. The 3D library is 150 KB of script. The falling letters are flat and end in a heap in the corner. PageSpeed Insights gives 100 on phones, but its machine has no graphics card and sees the still version, so the score says nothing about the animated one.

## Goals

1. **Smooth:** at most 1 % late frames in every scene on that computer at 1920×1080 and full sharpness. No stall above 50 ms, also while the scene starts.
2. **One moment that makes a web developer ask how it is done**, and that says what the product does.
3. **PageSpeed Insights 90 or more** on phone and desktop. A local Lighthouse run *with* a graphics card and the scene running reaches 90 as well.
4. **Search:** pages for questions that a new site can win, and no technical gaps.
5. **A Wefik mark that is found, not announced.**

**Not goals:** sound, scroll hijacking, new plugin features, a new layout for the second half, promises about a position in Google.

**It fails if** the effects delay reading or downloading, if text becomes unreadable or unselectable, if a phone gets hot, or if a page claims something the plugin does not do.

## Approaches

| Approach | For | Against |
|---|---|---|
| A. Tune three.js: no transmission pass, simpler materials | Smallest change | Still 150 KB. Its general materials cost more than this scene needs. Measured floor about 7 ms |
| B. three.js in a worker with OffscreenCanvas | The page itself never waits | The graphics card is the bottleneck, not the script. The picture and the HTML drift apart by a frame, which shows when letters turn into 3D. Blank on some Safari versions |
| **C. A small WebGL 2 renderer for exactly this scene, on the main thread** | Prototype: 4.5 ms instead of 11.5 ms per frame, 16 KB instead of 150 KB including letters and physics, sharper and more real picture. HTML and picture change in the same frame | We maintain about 600 lines of our own, including shaders |

## Decision

### 1. The renderer

Six small shaders draw rings, glass, page, letters, floor shadow and thrown shadows. The studio light is a formula, not a picture, so it can move. Because the scene is simple, reflections and shadows are computed exactly: a ray from each point of metal is followed to the other rings and to the little page, so the gold mirrors its neighbours and your site. No textures except the small pages and the maker's mark, no post-processing, no extensions required.

### 2. Real physics, filmed in advance

Rings, page, splinters and letters are solid bodies with weight, friction and bounce. A solver of about 200 lines works out the fall once and stores it as a film: position and rotation of every body, 60 times a second. Playing the film backwards ends exactly where it began. Rings and splinters are filmed while the page is idle, letters when the button is pressed (they depend on the layout). The solver works in slices of 5 ms, so nothing waits for it. While the button says "Saving…" somebody does wait: then a slice may be as long as the wait before it, 40 ms at most. Otherwise the film took 20 seconds on a very busy computer. A film is used only when it is complete: the letters are filmed while the button says "Saving…", which lasts until they are done.

### 3. The break

The headline on the page is ordinary, selectable HTML. When the page breaks, its letters become solid: 3D letters stand in exactly the same place, are swapped in within one frame, and fall into the same room as the gold. They hit the rings, land on the floor and throw shadows. Paragraph, buttons and menu fall as HTML through the same room, with the same physics and the same camera (`matrix3d`). Measured on four sizes and zoom levels: an HTML box lands within 0.007 pixels of where the room says.

The real links stay where they were, invisible but clickable, so a click on Download during the break still downloads.

Order: "Saving…" while cracks grow (0.35 s). The glass bursts at full speed, then time slows to a third for half a second while everything hangs in the air, then falls. The amber drains from the floor in a growing circle around the glass and leaves WordPress's grey. The camera steps back to show the wreck. The three rings crash into a heap, the little page between them shows "critical error". The error box appears top left, marked as an example. No ring may come to rest standing on its edge: on a phone it would look like a stick.

The glass itself can be clicked as well. The button stays the documented way.

Whoever presses the button before the scene is ready sees "Saving…" until it is, 2.5 seconds at most. After that the page breaks without the scene, and the scene waits until that break is over. The two never change places in the middle.

### 4. Time in the visitor's hand

While the page is broken, a dark bar stands at the bottom of the window, like the timeline of a video: an amber button **Undo** and a slider. The headline promises an undo button, and here it is.

The slider is a native range input in our colours: ink track, amber for the time that has passed, an amber knob of 28 pixels. It shows where time is and moves by itself: to the right while things fall. If nobody touches it, the page undoes itself after 1.8 seconds, as the plugin would. Press Undo, and it happens now. Take hold of the slider, and time is yours: letters, gold, glass, colours and camera follow your hand, forwards and backwards. Released within the first quarter of a second of the fall, the page completes itself. Released anywhere else, it waits for you, and undoes itself after 20 seconds without input. Escape means Undo. Scrolling away, leaving the tab or resizing the window ends the break at once.

When the last splinter is home, a light runs once through the glass: it is whole. Status text as before.

### 5. Sections

| Section | Change |
|---|---|
| 1 A bad edit undoes itself | Scrolling runs the film of the rings and the glass forwards until the rings fall, then back. The headline is out of sight by then, so no letters |
| 2 Every overwrite keeps a backup | Versions rise one after another, oldest first, not as one fan |
| 3 Deleted is not gone | The page falls through all three rings; starts only when the heading is readable |
| 4 Locked until you need it | The rings turn in clicks like a combination lock, stop, then close and glint |
| 6 The flight | Darkness begins later. The inner walls mirror the plugin's screen on the way through |
| 13 The end | The same film of rings and glass, and a film of its own headline made in advance, run backwards with the scroll position instead of a clock: the wreck on the grey floor rises, letters fly up into "Give WordPress an undo button", amber returns. Until its film is ready, and in the still version, the headline simply stands there |

The resting object drifts on two slow, unequal waves instead of one. Lamps and rings follow the pointer, each ring a little later than the one above.

### 6. Rules for motion

- Scrolling is native. What follows the scroll position does so through a critically damped spring, so speed never jumps.
- What the visitor drags follows the hand.
- Everything is a function of time or scroll position. A slow machine shows fewer pictures, not a slower film.
- Uploads and protected names (sections 9 and 11) move with CSS scroll-driven animations on `transform`, outside the script. In browsers without them (before Chrome 115, Safari 26, Firefox 159) `Progress.tsx` moves them as before.
- Sharpness is lowered only if frames keep coming late, before a frame is drawn, never after. It starts at the screen's own resolution, at most 2, and never falls below 0.75. After eight quick seconds it gets one chance to rise a step, because a browser is busiest while it loads. On screens with 120 pictures a second, 60 are enough, and sharpness is worth more. If the lowest step is still too slow, the still version takes over, but never during a break.

### 7. Without the scene

As in ADR-0021: no WebGL 2, software renderer, reduced motion, data saver, low window or no script give the still version. Its pictures are taken again from the new renderer. There the break uses the same film, with the letters as HTML, and the still picture fades away together with the yellow it is painted on. With reduced motion it stays a fade.

If a headline contains a letter that is not in our set of 3D letters, for example after automatic translation, all its letters fall as HTML. The two kinds are never mixed.

If the browser drops the WebGL context, the break ends at once and the still pictures return until the scene is rebuilt. The same happens after any error while drawing: the page is never left broken. If the script for the scene cannot be loaded, the button returns to its first state and the next press tries again.

### 8. Assistive technology

- The slider has a name ("Time since the crash"), a spoken value ("1.2 seconds after the crash", updated on input and twice a second), steps of 0.05 seconds, and works with arrow keys, Page Up and Down, Home and End. Undo does the same without dragging. Both exist only while the page is broken. If one of them has the focus when they disappear, the focus returns to the button.
- The break never flashes: no large area may change its brightness by more than a tenth, back and forth, more than three times in a second. Checked frame by frame.
- Everything else as in ADR-0021: the real headline never leaves the document, copies are hidden from screen readers, status messages are polite.

### 9. Cost

- At most 25 KB of compressed script for scene, physics and letters. three.js is removed.
- The scene starts after the page has loaded and the browser is idle. It no longer waits for a movement.
- Without a graphics card, the code for scene and physics is not loaded at all until the pointer or a finger reaches the button. Chrome gives a drawing context even without one, so the page looks at its name.
- Whatever is slow happens in small steps or outside the main thread: shaders, shapes, pictures and films. The page never asks the graphics card a question while it is working, because the answer would hold up everything. A letter is cut once and then only scaled.
- During the break, a picture costs the processor about 2 ms, so that phones keep up: positions are read before anything is written, and no colour is set on the root element, which would restyle the whole page 60 times a second.
- Frame time at most 6 ms on the UHD 630 at 1920×1080.

### 10. Wefik

A maker's mark, struck into the side of the middle ring like a hallmark on jewellery. "by Wefik" in small type under the product name in the header. The Wefik mark, one colour, next to the existing line in the footer. Nothing else. On phones the mark on the ring is tiny, so the header carries the name.

### 11. Search

Volumes from Ahrefs, 2026-12-24, searches a month worldwide / difficulty from 0 to 100. New guides, each written from what WordPress 7.2 and the plugin really do, tried on a real installation:

| Guide | Searches |
|---|---|
| How to undo changes in WordPress | how to undo changes in wordpress 250/0, wordpress restore previous version 250/0, wordpress revisions 600/10 |
| "Failed to write file to disk" | wordpress failed to write file to disk 600/0 |
| "The link you followed has expired" | 400/0 |
| WordPress stuck in maintenance mode | 250/1, briefly unavailable for scheduled maintenance 200/0 |
| WordPress error log and debug.log | wordpress error log 350/2, wordpress debug log 400/8 |
| "Sorry, this file type is not permitted" | 200/0 |
| How to make a child theme | wordpress child theme 1600/5 |

A guide says plainly when the plugin cannot help, for example with `.maintenance`, which lies outside `wp-content`.

Also: large previews allowed in robots, `/favicon.ico`, structured data for the list of guides, real dates for all pages in the sitemap, screenshots in the software data, title "WordPress File Manager Plugin with Undo | Mimic Manager". IndexNow is told about every changed page.

"wordpress file manager" (600/48) and "wp file manager" (1100/29) belong to pages in the WordPress.org directory. Text on this site will not change that; a listing there and links from wefik.in and wefik.world can. Both are the owner's steps.

### 12. Files

`Stage.tsx` (button, slider, when to load the rest), `drawing.ts` (whether this device can draw the scene), `direct.ts` (scroll, break, time), `scene.ts` (renderer), `pictures.ts` (the small pages), `shapes.ts` (geometry), `physics.ts` (solver), `fall.ts` (what falls, and how), `space.ts` (vectors, camera, placing HTML in the room), `letters.json` (made by `scripts/site/letters.py`), `site.css`.

## Verification

- `e2e/site.e2e.mjs`: exact return, slider by mouse and keyboard, focus, still version, phone sizes.
- `e2e/smooth.mjs`: frame times of every scene with a graphics card, against the goals above.
- Lighthouse with and without a graphics card, PageSpeed Insights on the live site.
- Chrome, Firefox and WebKit. Real phones are not available here and stay listed as not tested.

## Result

Measured on 2026-12-28 on the same computer, almost idle, at 1920×969 with full sharpness:

| Moment | Late frames before | Late frames now | Longest stall before | Longest stall now |
|---|---|---|---|---|
| Start of the scene | 14 % | 10 % (3 of 30) | 117 ms | 83 ms |
| Hero, nobody touches anything | 19 % | 0 % | 33 ms | 17 ms |
| The break and the way back | 18 % | 0.8 % | 133 ms | 33 ms |
| Sections 1 to 4 | 4 % | 0 % | 83 ms | 17 ms |
| The flight | not measured | 2.5 % | not measured | 67 ms |

One frame costs the graphics card 4.2 to 6.8 ms. Scene, physics and letters are 22 KB as sent by the server. The start and the flight miss the first goal. The start and the break were improved after this measurement: two waits for the graphics card of 160 to 350 ms each are gone, and the most expensive pictures of the break need a tenth of the processor time. What remains is the browser starting the graphics card, 25 to 130 ms.

Four reviewers then checked the finished code, the guides (against a real WordPress 7.2) and every claim. A second reviewer tried to refute each finding. Eight findings held. Seven were fixed: a button stuck at "Saving…" after a lost connection, errors that would have left the page broken, and wrong labels in guides. Not changed: the plugin's readme says "search for Mimic Manager", which is right for its place, the WordPress.org directory.

## Review before approval

Four hostile reviewers (graphics, accessibility, speed and search, owner and art direction) returned 28 findings. Accepted and settled above: proof for HTML in the room, the film finished before the glass bursts, all or no 3D letters, lost context, an Undo button and 20 seconds instead of 3, the flash check, spoken values and steps, links that work during the break, the bar at the bottom instead of the top corner, its look, rings that never stand on edge, the end section, the small mark on phones, the fallback for slow machines, the moving fallback for older browsers.

Rejected:

| Finding | Reason |
|---|---|
| Slider, solver and renderer "do not exist in production" | True for every design before it is built. Size and speed are measured in the production build before release |
| "Safari 26 had not shipped" | It has. Scroll-driven animations are in all current browsers |
| A guide on child themes brings the wrong visitors | Making a folder and files in `wp-content/themes` is what a file manager is for, and its readers edit theme files |
| Film the hero's letters again for section 1 | The headline is out of sight there |
| The guide on undoing repeats a section of an existing guide | It does. The older guide now links to the new one instead |
