# ADR-0021: The home page breaks, then undoes itself

- **Status:** APPROVED (requested by the owner, 2026-12-24). Amended by [ADR-0022](0022-own-renderer-and-time-in-hand.md): renderer, break, end of the page, guides
- **Date:** 2026-12-24
- **Context:** The owner finds the home page boring and generic, and asked for something more striking than `sitecheckup.wefik.world`. The current page is a pale grey template with violet buttons, Inter and drop shadows. It also names `mimic-manager.vercel.app` as its address, while the site now lives at `https://mimicmanager.wefik.world`. Builds on [ADR-0020](0020-public-website-and-live-demo.md).

## Goals

1. A visitor understands within three seconds: this is a WordPress file manager, and mistakes can be undone.
2. One moment people remember and show to others.
3. Every claim matches what the plugin does today.
4. The page stays fast, and works without WebGL, with reduced motion, by keyboard and on a phone.

**Not goals:** new plugin features, a CMS, analytics, a redesign of the guides beyond the shared header, footer, colours and type.

**It fails if** the effects get in the way of reading or downloading, if anything shown is invented and not marked as an example, or if it could belong to another product.

## Approaches considered

| Approach | For | Against |
|---|---|---|
| A. Polish the current layout with scroll reveals | Cheapest | Still a template. The complaint is about the idea, not the finish |
| B. Repeat Site Checkup's recipe (flat colour, the logo as a portal) in amber | Proven, no 3D library | Two Wefik products would look the same, and it says nothing about undo |
| **C. The logo as a real object that breaks and rewinds** | The logo is already a stack of frames around a glass cube, which is the product: layers of protection around your site. Breaking it and winding time back *is* the feature | About 150 KB of lazily loaded 3D code, and a fallback to maintain |

**C** is chosen. A prototype proved every move below. It draws in 14 ms per frame at 1440×900 on an Intel UHD 630, an ordinary office graphics chip, and weighs 151 KB compressed with three.js included.

## Decision

### 1. The idea

The three gold frames of the logo stand in an amber room. A glass cube sits in the top frame like a stone in a ring. Inside it is a small web page: your site.

The hero has two buttons, **Download free** and **Break this page**. Break it, and the glass shatters, the frames are knocked loose, the headline, text and menu fall down the screen, and the amber drains to WordPress's own grey error page: "There has been a critical error on this website." Then time runs backwards. Every shard and letter returns to exactly where it was, and a line says what happened.

Everything is a function of one number, the time since the break, so rewinding is exact.

### 2. The sequence

The 3D object lives in one fixed canvas behind the page. Text is ordinary HTML that scrolls over it. Scrolling is never taken over.

| # | Section | Ground | What it shows | Driven by |
|---|---|---|---|---|
| 1 | Hero | Amber | The stack, the offer, the break | The button, then a clock |
| 2 | A bad edit undoes itself | Amber | Close to the glass. Shards hang in the air; scrolling moves time forwards, then back | Scroll |
| 3 | Every overwrite keeps a backup | Amber | Earlier versions of the page rise out of the cube, one behind another | Scroll |
| 4 | Deleted is not gone | Amber | The page drops through the frames to the floor and comes back | Scroll |
| 5 | Locked until you need it | Amber | The frames turn like a combination lock and close around the cube | Scroll |
| 6 | Use the real plugin, right here | Amber to dark | The flight (below), then the live demo | Scroll, then a button |
| 7 | What you see after a bad save | Dark | A capture of a real undone save on a real server | Still |
| 8 | Find out what is filling up your hosting | White | An example disk | Buttons |
| 9 | Uploads of any size | Orange | A file name far too tall for the slot marked "upload limit" is cut into slices, passes through and is whole again | Scroll |
| 10 | Everything else it does | White | Five spines that open to real screens | Buttons |
| 11 | What protects your site | Dark | Who can use it, what it never opens, and where it stops | Still |
| 12 | Install, questions, guides | White | Three steps, the version and requirements, questions, five links | Still |
| 13 | Give WordPress an undo button | Amber | The frames fall back into a stack. Download | Scroll |

**The flight (6).** The camera turns until it looks straight down (field of view 16° to 45°) while the small page falls to the floor, face up, and shows the plugin's own screen. The camera descends through the three frames, which leave the view past its edges, and the ground fades from amber to dark. It ends where the page on the floor covers exactly the rectangle of the picture in the HTML, so the picture simply takes over. The live demo (WordPress in the browser) replaces that picture only when the visitor presses **Start the demo**, so nothing has to load during the flight.

**The break (1).** About 2 seconds of falling, 1 second still, 1 second back. It runs on a clock, not on frames, so a slow machine sees fewer pictures, not a longer break. If the tab is hidden, the page is whole when the visitor returns. If the visitor scrolls, the break finishes behind them. The error page carries a label: "Example. Undoing it now."

### 3. Width means amount

The second half has no 3D, so it needs its own idea. Anybody runs from very narrow to very wide, and from here on **width is information**:

- **Disk (8):** a file's name is as tall and wide as the file is large. Three leftovers can be moved to the trash. They still use space there, as in the plugin; emptying the trash frees it, and the words "free" grow into the space. Every name carries its size as text.
- **Uploads (9):** the file name is squeezed to a sliver at the slot and springs back to full width behind it.
- **Spines (10):** closed spines are upright and very narrow. The open one is wide. Native `<details>`, one open at a time.
- **Protection (11):** the names of files it never opens are set wide, with a bar closed over them.
- **Headings** keep one width, so the ones that move mean something.

### 4. Layout

- **No text on metal.** Ink on the darkest metal is 2.5:1. The object stays outside the text column.
- **Wide screens:** the headline fills the upper left, above the slope of the top frame. The paragraph and buttons sit lower left. The object is lower right.
- **Phones (under 900 px):** headline, paragraph, buttons, and the object below them, cropped by the bottom edge. In sections 2 to 5 the object is in the upper half and the text in the lower half.
- **Low windows (under 480 px, including 400 % zoom):** no canvas. The still version is shown.
- The canvas is `100lvh` tall so that phone browser bars never uncover its edge. Positions are computed from the small viewport.

### 5. Facts the copy rests on

| Claim | Source |
|---|---|
| After PHP changes in an active plugin or theme, the dashboard and the front page (as the user and as a visitor) are loaded; on a fatal error the old version goes back | `CrashGuard::run`, `CrashGuard::check` |
| A backup before every overwrite, 20 per file unless changed. Text files can be compared, every file can be put back | `Backups::create`, `FileManager::restore_backup`, `Settings::DEFAULTS` |
| Trash keeps items 30 days unless changed. They use space until then | `Trash::expire`, `Settings::DEFAULTS` |
| File changes need the password, for 15 minutes, for one user in one browser. Five wrong passwords stop further tries for 15 minutes | `Access::unlock`, `Access::check_password` |
| Administrators only; on a network, only network administrators can open the file manager. The other screens change no files and do not ask for the password | `Access::capability`, `Rest::can_manage` |
| wp-config, dotfiles, database dumps and keys cannot be opened, copied or downloaded | `Paths::is_protected` |
| Nothing outside wp-content | `Paths::resolve` |
| Uploads travel in pieces below the host's limit | `Uploads::chunk_bytes` |
| Storage points out archives, database copies and logs | `Usage::reason` |
| No other server is contacted unless you enter an address | readme, External services |

The demo runs in the visitor's browser and cannot show the automatic undo. The page keeps saying so. The page also keeps saying that the plugin is not in the WordPress directory, that updates are installed by hand until it is, and which version is current.

### 6. Look

- **Type:** Anybody (SIL OFL) for headings, Archivo (SIL OFL) for text, JetBrains Mono for code.
- **Colour:** amber `#FFB21A`, orange `#F5700A`, ink `#1B1005`, white. Measured: ink on amber 10.4:1, on orange 6.4:1, on white 18.7:1; soft text on white 7.5:1 and on ink 11.5:1. No violet outside the screenshots, no gradients behind text, no glow.
- **Glass:** transmission 1, roughness 0.04, a bright reflection map and a light rim. Shards use the same material.
- **Frames:** screenshots sit in flat amber frames, the same shape as the logo's.
- Tokens are CSS custom properties at the top of `site.css`.

### 7. When 3D is not available

No WebGL 2, reduced motion, data saver, a software renderer, a low window, or no script: still pictures taken from the scene stand in the hero and beside sections 2 to 5, each with its heading and text. With reduced motion, the break button fades to the error page and back without movement.

All text is in the HTML the server sends. The canvas is an addition and is hidden from assistive technology. If the browser drops the WebGL context, the still pictures return, and the scene is rebuilt when the context comes back.

### 8. Assistive technology

- The button keeps focus and its name during the break. A polite status says: "The page broke. The change is being undone." and then "The change was undone. The page is back." Both fit on one line on a phone, so nothing below them moves.
- The falling letters are a copy hidden from screen readers. The real text never changes.
- Disk rows are buttons named "Move old-database.sql, 1.1 GB, to the trash". A status reports the free space.
- Spines are `<details>`, so keyboard, name and state come from the browser.

### 9. Cost

- three.js (MIT) is added to `apps/pwa`, loaded with a dynamic import, never on the guides. It waits until the page has loaded and the visitor moves, touches or scrolls, or three seconds pass. Until then the still picture, which is the first frame, stands in. No other library.
- Budgets: 3D code at most 170 KB compressed; mobile Lighthouse performance 90 or more, layout shift under 0.05, accessibility and SEO 100.
- The canvas draws only while visible, and lowers its resolution when frames take too long.

### 10. Address

- `SITE_URL` in `apps/pwa/src/site.ts`, the plugin's "Plugin URI" and the documents change to `https://mimicmanager.wefik.world`. Canonical links, sitemap, share data and structured data follow from `SITE_URL`.
- Page requests to `mimic-manager.vercel.app` are redirected permanently. `/demo/` is not, so nothing that fetches the ZIP breaks.

### 11. Files

`apps/pwa/src/app/page.tsx` (content), `Stage.tsx` (scroll, break, fallback), `scene.ts` (three.js), `motion.ts` (easing), `Progress.tsx` (sections 9 and 11 follow the scroll), `Disk.tsx` (example disk), `Menu.tsx` (menu on phones), `site.css`, `Shell.tsx`. `e2e/stills.mjs` takes the still pictures. `Undo.tsx` is removed.

## Review before approval

Four hostile reviewers (art direction, front-end engineering, accessibility and search, a freelancer with forty client sites) returned 27 findings on the first draft. Accepted and settled above: the phone layout, a system for the second half, what drives each section, the flight, glass, contrast figures, context loss, hidden tabs, viewport units, the label on the error page, reduced motion with pictures, server-rendered text, names and states for controls, the redirect, a protection section, updates.

Rejected:

| Proposal | Reason |
|---|---|
| Link the source repository and GitHub releases | The owner does not want the repository linked from anything public |
| Raise the 3D budget to 260 KB, assuming a physics library | Measured at 151 KB with everything. Motion is a formula, not a simulation |
| Load the live demo while the camera flies | It is several megabytes and starts only on request |
| Drop the scroll version of the break | Visitors who never press the button would miss the main feature |

## Review of the finished page

Three reviewers (design, code, accessibility) judged the finished page. Fixed: small pictures in the still version, half-empty slices in the upload picture, bars that hid which files are meant, a crack in the glass that stayed after the break, guide links that were too low to tap.

A fourth, the fact check, claimed more than it had looked at, so its result was thrown away and the check done again by hand. That found what the first one missed: the password protects file changes only, and backups of photos could not be reached. Following the main claim through the code then showed that the crash check could be fooled by code PHP keeps in memory (see the changelog for 1.2.0). The words on the page and the plugin were both corrected.

## Consequences

- The home page and Site Checkup share a level of ambition, not a look.
- The scene is code that someone has to understand. It is one file with no dependency beyond three.js.
- The still pictures and screenshots have to be renewed when the scene or the plugin's interface changes.

## Verification

- `e2e/site.e2e.mjs`: the break and the undo, all sections, the example disk, the live demo, search data, internal links, the text without JavaScript, no sideways scrolling at 320, 390 and 768 px; run once with 3D and once without.
- Screenshots of every section at 390, 768, 1440 and 1920 px, judged by someone who did not build them.
- Lighthouse on the production build, mobile and desktop.
- Firefox, and WebKit for Safari, looked at by hand on a desktop size and WebKit also on a phone size. The automatic test runs in Chrome only.
- Keyboard only, reduced motion, and 400 % zoom.
