# Test Execution Report: Mimic Manager

**Date of Execution:** October 29, 2026  
**Environment:** Ubuntu 26.04.1 LTS, Node v22.23.2, PHP 8.2.29, pnpm 12.16.1  
**Test Suite Status:** ALL GATES PASSED (100% Green)

---

## 1. Summary by Phase & Package

| Suite | Component | Tests Run | Passed | Failed | Duration | Status |
|---|---|---|---|---|---|---|
| **Phase 0** | Cross-Language HMAC (TypeScript) | 5 | 5 | 0 | 4ms | **PASSED** |
| **Phase 0** | Cross-Language HMAC & Storage (PHP) | 4 | 4 | 0 | 10ms | **PASSED** |
| **Phase 0** | SSRF Guard Hardened Attack Corpus | 76 | 76 | 0 | 17ms | **PASSED** |
| **Phase 0** | NestJS Fastify API & HMAC Auth Guard | 6 | 6 | 0 | 159ms | **PASSED** |
| **Phase 0** | Sharp Media Worker Processor | 3 | 3 | 0 | 29ms | **PASSED** |
| **Phase 0** | Cross-System End-to-End Signed Roundtrip | 1 | 1 | 0 | 42ms | **PASSED** |

**Total Tests:** 95  
**Passed:** 95  
**Failed:** 0  

---

## 2. Test Execution Evidence & Command Logs

### A. Cross-Language HMAC PHP Tests (PHPUnit 10.5.66)
```
PHPUnit 10.5.66 by Sebastian Bergmann and contributors.
Runtime: PHP 8.2.29
....                                                                4 / 4 (100%)
Time: 00:00.010, Memory: 8.00 MB
OK (4 tests, 26 assertions)
```

### B. SSRF Guard Attack Corpus (76 Vectors)
```
 ✓ SSRF Guard Attack Corpus (≥ 60 Malicious Bypass Vectors) (76 tests) 17ms
   - Blocks 127.0.0.1, 127.0.0.2, 127.255.255.255, 127.1
   - Blocks 0.0.0.0, 0
   - Blocks 169.254.169.254 (AWS / GCP / Azure metadata)
   - Blocks RFC1918 (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16)
   - Blocks CGNAT 100.64.0.0/10
   - Blocks Octal representations (0177.0.0.1, 012.0.0.1)
   - Blocks Hex representations (0x7f000001, 0x0a000001, 0xa9fea9fe)
   - Blocks Decimal dwords (2130706433, 2852039166)
   - Blocks IPv6 loopback (::1, ::), ULA (fc00::/7), link-local (fe80::/10)
   - Blocks IPv4-mapped IPv6 (::ffff:127.0.0.1, ::ffff:169.254.169.254)
   - Blocks file://, gopher://, dict://, ftp://, data:, javascript:
   - Blocks .internal, .local, .lan, .home, .onion TLDs
   - Blocks sensitive ports 22, 25, 6379, 27017
   - Blocks embedded URL credentials
```

### C. NestJS Fastify API & HMAC Auth Guard
```
 ✓ Mimic Manager API Integration Tests (6 tests) 159ms
   ✓ GET /api/v1/health returns 200 with ok status 19ms
   ✓ POST /api/v1/sites/pair creates a new site pairing 8ms
   ✓ POST /api/v1/media/jobs fails with 401 if missing HMAC headers 4ms
   ✓ POST /api/v1/media/jobs fails with 401 if HMAC signature is forged 4ms
   ✓ POST /api/v1/media/jobs succeeds with valid HMAC signature 4ms
   ✓ POST /api/v1/media/jobs rejects replayed nonce 6ms
```

### D. Media Worker Sharp Optimization
```
 ✓ MediaProcessor Sharp Worker Tests (3 tests) 29ms
   ✓ converts a test JPEG image to WebP with byte savings and correct SHA256 10ms
   ✓ converts an image to AVIF format 6ms
   ✓ rejects corrupt or spoofed files without valid magic bytes 1ms
```

### E. Cross-System End-to-End Signed Roundtrip
```
 ✓ Phase 0 End-to-End Signed Roundtrip Verification (1 test) 153ms
   ✓ completes signed roundtrip: client signs -> API verifies -> Worker optimizes -> Webhook signs -> Connector verifies 42ms
```

---

## Addendum I & J: PLUGIN-UI-V2 & Polish Layer Verification Report (2026-10-29)

### 1. PHPUnit Connector Suite (39 Tests, 119 Assertions)
```
PHPUnit 10.5.66 by Sebastian Bergmann and contributors.
.......................................                           39 / 39 (100%)
Time: 00:00.049, Memory: 8.00 MB
OK (39 tests, 119 assertions)
```
- JailGuard traversal blocking: `../`, `%2e%2e`, null bytes, symlink traversal out of wp-content.
- Core folder locking: `wp-admin` and `wp-includes` read-only lockdown.
- PHP AST syntax pre-check: syntax errors caught before saving.
- SPA shell routing: `mm-fullbleed` body class filter, 301 legacy submenu redirecting to hash routes.

### 2. Design Tokens Contrast Gate (33/33 Token Pairs Passing)
```
All 33 token contrast pairs passed WCAG 2.2 AA standards (min 4.5:1 text, 3:1 boundary)!
- Deep Space canvas (#0A0A0B) to text.primary (#F4F4F6): 18.02:1
- Graphite surface (#161618) to text.primary (#F4F4F6): 16.45:1
- Electric Cyan (#00E5FF) to dark text (#0A0A0B): 12.86:1
- Neon Violet (#7B61FF) boundary to Graphite surface: 4.30:1
```

### 3. Spacing & 4px Grid Audit (`lint:spacing`)
```
[audit-spacing] Auditing codebase for arbitrary values and 4px-grid compliance...
[✓] Spacing & Design System Audit PASS: zero arbitrary value violations found.
[✓] Proof test with intentional violation correctly caught and failed.
```

### 4. Playwright Headless Chrome E2E Suite (`e2e/spa-zero-reload.test.ts`)
```
 ✓ e2e/spa-zero-reload.test.ts (8 tests) 5752ms
   ✓ PLUGIN-UI-V2 Playwright SPA Zero-Reload & Full-Bleed Verification > guarantees ZERO document reloads across all internal hash routes (1329ms)
   ✓ PLUGIN-UI-V2 Playwright SPA Zero-Reload & Full-Bleed Verification > measures full-bleed breakout geometry (viewport height minus admin bar, no body scrollbars) (637ms)
   ✓ PLUGIN-UI-V2 Playwright SPA Zero-Reload & Full-Bleed Verification > relocates WordPress notices into collapsible header tray (652ms)
   ✓ PLUGIN-UI-V2 Playwright SPA Zero-Reload & Full-Bleed Verification > resists hostile injected CSS (* { box-sizing: content-box !important }) without layout destruction (687ms)
   ✓ PLUGIN-UI-V2 Playwright SPA Zero-Reload & Full-Bleed Verification > J1: renders server-side boot sequence and handles JS failure fallback with screenshot (235ms)
   ✓ PLUGIN-UI-V2 Playwright SPA Zero-Reload & Full-Bleed Verification > J5: toast provider supports 10s undo and deduplication (671ms)
   ✓ PLUGIN-UI-V2 Playwright SPA Zero-Reload & Full-Bleed Verification > J5: handles backend outage by showing deduplicated toast and local-only connection badge (652ms)
   ✓ PLUGIN-UI-V2 Playwright SPA Zero-Reload & Full-Bleed Verification > J6: renders designed empty state with honest disabled CTA for empty folder (723ms)
```

### 5. Production ZIP Package Verification (`pnpm plugin:verify-zip`)
```
[✓] ZIP Verification PASS!
  Package: mimic-manager.zip
  Entries: 56
  Size:    0.07 MB (Budget: < 5 MB)
  SHA256:  7e25a10fe448f2b0730dbc89cb4ad9dfee177e90c1be53818099e8bfa52bad9c
```

---

## Run: 2026-10-30T11:20:00Z — RELEASE-ENG (Addendum K)

### 1. Version Synchronization & Consistency Audit (`version:check`)
```
[version:check] Running version consistency audit across monorepo and built artifacts...
  [•] Authoritative root version: 1.0.0-rc.1
[✓] Version Check PASS: all source files and built artifacts are strictly synchronized.
```

### 2. Full Monorepo Production Build (`pnpm build`)
```
Tasks:    7 successful, 7 total
Cached:   0 cached, 7 total
Time:     18.26s
All packages built: @mimic-manager/api, @mimic-manager/pwa, @mimic-manager/worker, @mimic-manager/ir, @mimic-manager/ssrf-guard, @mimic-manager/types, @mimic-manager/ui
```

### 3. WordPress Connector PHPUnit Suite (`pnpm test:php`)
```
PHPUnit 10.5.66 by Sebastian Bergmann and contributors.
.......................................                           39 / 39 (100%)
Time: 00:00.061, Memory: 8.00 MB
OK (39 tests, 119 assertions)
```

### 4. Dual Plugin Packaging & WP.org Scanner (`pnpm plugin:build` & `scan-updater`)
```
======================================================
  WP.org Artifact: dist/mimic-manager.zip
  Size:            70.5 KB (Files: 42)
  SHA256:          69d21d0c2b1e2fcfe53487a55c2982c234c9ebf8017b083c3e9c79ef50adbfa1
------------------------------------------------------
  GitHub Artifact: dist/mimic-manager-github.zip
  Size:            73.0 KB (Files: 43)
  SHA256:          4f8cd2797ae47a4778d18ddec6ebf1c0532958597afde41f22058c1751f7d09c
======================================================
[plugin:scan-updater] Verifying channel flavor separation & WP.org compliance...
[1/2] Scanning wporg package for forbidden third-party updater code...
  [✓] wporg package contains ZERO third-party updater code or endpoints.
[2/2] Scanning github package for auditable updater implementation...
  [✓] github package correctly includes auditable GitHubUpdater with consent guard.
[✓] Channel flavor separation PASS: wporg is 100% clean and github channel is fully verified.
```

### 5. Full End-to-End Suite (`e2e/roundtrip.test.ts` & `e2e/spa-zero-reload.test.ts`)
```
 ✓ e2e/roundtrip.test.ts (1 test) 160ms
 ✓ e2e/spa-zero-reload.test.ts (8 tests) 5941ms
 Test Files  2 passed (2)
      Tests  9 passed (9)
```

---

## Run: 2026-12-22: plugin 1.0.0, built ZIP

`dist/mimic-manager.zip` was unpacked and tested with `scripts/plugin/test.sh`.

| Environment | Groups | Result |
|---|---|---|
| WordPress 7.2, PHP 8.3 | php | OK (34 tests, 384 assertions) |
| WordPress 7.2, PHP 8.3 | files, site | All 14 browser steps passed, no console errors |
| WordPress 7.2, PHP 8.3 | check (Plugin Check) | No errors found |
| WordPress 7.2, PHP 8.3, multisite | php | OK (34 tests, 391 assertions) |
| WordPress 6.4.1, PHP 8.0 | php, files, site, mobile | OK (34 tests, 384 assertions); all 15 browser steps passed |
| WordPress 7.2, PHP 8.5 | php | OK (34 tests, 384 assertions) |

Also run: `pnpm test` (11 of 11 tasks), `e2e/roundtrip.test.ts`, WordPress coding standards with PHP 8.0+ compatibility (no findings), and the manual checks named in `docs/product/PLUGIN_FEATURE_MATRIX.md`.

---

## Run: 2026-12-22: plugin 1.1.0, built ZIP

| Environment | Groups | Result |
|---|---|---|
| WordPress 7.2, PHP 8.3 | files, site, check | All 16 browser steps passed; Plugin Check found no errors |
| WordPress 7.2, PHP 8.5 | php | OK (35 tests, 418 assertions) |
| WordPress 7.2, PHP 8.3, multisite | php | OK (35 tests, 425 assertions) |
| WordPress 6.4.1, PHP 8.0 | php, files, site | OK (35 tests, 418 assertions); all 16 browser steps passed |

The small-screen group passed on WordPress 7.2 on the build just before the version change. Text colours were measured at 4.7:1 or better against their backgrounds.

---

## Run: 2026-12-22: plugin 1.1.1 and the website

A new browser step breaks a theme file on purpose, once for the public site and once for wp-admin only. It failed on the published 1.1.0 and passes on 1.1.1.

| What | Result |
|---|---|
| Plugin ZIP, WordPress 7.2, PHP 8.3: files, check | All 12 browser steps passed; Plugin Check found no errors |
| Plugin ZIP, WordPress 6.4.1, PHP 8.0: files | All 12 browser steps passed |
| Plugin ZIP, WordPress 7.2 multisite: php | OK (35 tests, 425 assertions) |
| Website, `e2e/site.e2e.mjs` | Page, redirects, live demo and small screens passed |

## Run: 2026-12-22: plugin 1.1.2 (credited to Wefik only)

Only names, links and version numbers changed. Tested the built ZIP (sha256 `7bbd9ca399386fab059b4b6d64fc688e13d94e617cf2f26b8c912afc7098fe30`) on WordPress 7.2 with PHP 8.3: PHPUnit 35 tests and 418 assertions, all 18 browser steps, and Plugin Check without errors. `pnpm test`, `pnpm build`, `pnpm lint:php`, `pnpm version:check` and `pnpm brand:check --release` passed. WordPress 6.4 and multisite were not run again for this version.

## Run: 2026-12-22: plugin 1.1.3 and search visibility

Built ZIP (sha256 `badfbb2bcb2c89669c0597d3f86d1ca3e7dc3f6105aa3aa8dbd1ea183d749729`) on WordPress 7.2 with PHP 8.3: PHPUnit 35 tests and 418 assertions, all browser steps, Plugin Check without errors. `pnpm test`, `pnpm build`, `pnpm lint:php` and `pnpm version:check` passed. `e2e/site.e2e.mjs` now also checks titles, descriptions, canonical addresses, share previews, structured data, internal links and the 404 page for all 7 pages in the sitemap; all passed. WordPress 6.4 and multisite were not run again: only the readme and version numbers changed in the plugin.

## Run: 2026-12-22: plugin 1.1.4 and self-hosted download

Built ZIP (sha256 `8a33dfce030d2bad74aedd373ad5c49e276b2b4ab5d10d4d3ef09995972daf58`) on WordPress 7.2 with PHP 8.3: PHPUnit 35 tests and 418 assertions, all browser steps, Plugin Check without errors. `pnpm test`, `pnpm build`, `pnpm lint:php`, `pnpm version:check` and `e2e/site.e2e.mjs` passed. WordPress 6.4 and multisite were not run again: only a link and version numbers changed in the plugin.

## Run: 2026-12-24: plugin 1.2.0 and the new home page

**Plugin, before the changes (1.1.4 source):** PHPUnit 35 tests and 418 assertions and all 18 browser steps passed. A review of every file by four reviewers, a hands-on pass through all screens at three window sizes, and a second set of reviewers who tried to disprove each finding, left ten findings. Eight were fixed. Four PHP tests and the browser steps for them failed on the old code and pass now. Not changed: site administrators on a network get no warning for file settings that they never see, and imports from hosts that only have an IPv6 address stay impossible, because WordPress refuses them too.

**Plugin, second round.** Checking the words on the new home page against the code led to defects that the review had missed. The largest was hidden by the test setup itself: it switched PHP's code cache off, so the crash check always saw the newest file. With the cache as on an ordinary host, a file that breaks an active plugin was accepted, and the site went down, in these ways:

| Attempt to break an active plugin | PHP 8.3 before | PHP 8.0 before | Now, both |
|---|---|---|---|
| Edit a `.php` file | undone | undone | undone |
| Edit an `.inc` file | site down | site down | undone |
| Replace a file by upload | site down | site down | undone |
| Trash, rename or move a file | undone | site down | undone |
| Trash, rename or move a folder | site down | site down | undone |

Also found and fixed in this round, each with a test that fails on the build before: errors that only visitors get; an older error elsewhere that switched the check off; requests with several items that were left half done, or whose Undo failed; backups of files that are not text, which could not be reached; histories that were lost when a folder was renamed; backups that stayed after their file was deleted for good; WebP copies of replaced images; replacements that failed but were reported as done; table headers and alt text in UI Replicator.

Three testers then tried to break the promises on sites set up like ordinary hosts, and a second agent repeated what they found. Two findings about UI Replicator and one about histories were fixed. The last one is the limit named on the home page: when WordPress cannot start at all, no plugin can help.

Further checks by hand, all passed: parent and child theme, a plugin that is one file, drop-ins, must-use plugins and used-up memory with `opcache.validate_timestamps=0`; a 180 MB file replaced, restored and copied with a memory limit of 64 MB; nine awkward file names through eight operations each; eight operations on a full disk without a lost byte; a folder of 100,000 files renamed in 0.1 seconds; image addresses in responsive images, galleries, covers, featured images, feeds, after regenerating and after rotating; deferred scripts with real jQuery code.

**Plugin, built ZIP** (sha256 `ce3c5e03eb5bb1b58da78d47cfbd75c252dca95daf6f9e840da769072cc8dd1c`):

| Environment | Groups | Result |
|---|---|---|
| WordPress 7.2, PHP 8.3 | all | OK (47 tests, 543 assertions), all 20 browser steps, Plugin Check without errors |
| WordPress 7.2, PHP 8.5 | php, files | OK (47 tests, 543 assertions), all 14 browser steps for files |
| WordPress 7.2, PHP 8.3, multisite | php | OK (47 tests, 550 assertions) |
| WordPress 6.4.1, PHP 8.0 | php, files | OK (47 tests, 543 assertions), all 14 browser steps for files |

**Website, production build:** `e2e/site.e2e.mjs` passed with the 3D scene and the live demo, and as the still version. Lighthouse, still version: 100 in every category on phone and desktop. On a computer with a graphics card, performance on the phone setting was 99. The 3D code (146 KB compressed) loads only after the first movement, touch or scroll, or after three seconds, so Lighthouse does not include it. When it was loaded from the start, performance on the phone setting was between 71 and 86. The running scene held 60 frames per second on an Intel UHD 630. Firefox 158 and WebKit 27.2 showed every section, and the page returned to exactly the same place after the break.

**Everything else:** `pnpm test` (11 of 11 tasks), `e2e/roundtrip.test.ts`, coding standards, version, brand, spacing, contrast and ZIP checks passed, together with the package updates of 2026-12-22.

**Not tested:** real phones, Safari on a Mac or iPhone, nginx, LiteSpeed, IIS, Windows, sites behind HTTP basic authentication, and page cache plugins.

## Run: 2026-12-28: website, second version

The plugin did not change. Its ZIP is still the one of 1.2.0 (sha256 `ce3c5e03eb5bb1b58da78d47cfbd75c252dca95daf6f9e840da769072cc8dd1c`).

**Production build, `e2e/site.e2e.mjs`:** all four parts (home, pages, demo, phones) passed with the 3D scene and as the still version, including the live demo with a real WordPress. New in the test: the slider by mouse and keyboard, Undo, Escape, a click on the glass, the end of the page, a press right after loading, and a lost connection. 14 pages with their titles, descriptions, dates, structured data and 15 internal links.

**Other browsers, by hand:** WebKit 27.2 at 390×844 and 1280×800 (scene drawn by the processor, so it switched to still pictures after the first break, as intended), Firefox 158 with the graphics card at 1440×900, Firefox 162 without one at 390×844 and 1440×900. Everything returned to exactly the same place.

**Smoothness**, `e2e/smooth.mjs`, Intel UHD 630, 1920×969, computer 90 % idle: passed. Late frames: 0 % at rest, 0.8 % during the break, 0 % in the sections, 2.5 % in the flight, 0.5 % in the rest. The published version before: 19 %, 18 % and 4 %. After that run, the start, the physics and the colours of the break were made faster still. No quiet moment came for the final build. With the computer fully busy and a larger processor share for the test, it had 0 % at rest, 4 to 5 % during the break, 3 to 6 % in the sections, 6.5 % in the flight and 0.8 % in the rest. The limit of the test is 3 %, so it does not pass then.

**Lighthouse**, still version, computer 76 % idle (2026-12-24, one build earlier): phone 98, desktop 100, and 100 in every other category.

**Flashing:** at most 3 changes of brightness by 10 % in any second, on desktop and phone. 3 are allowed.

**Processor time per picture** on the main thread, which does not depend on other programs: 1.8 ms at rest and 3.9 ms during the break at 412×823. The worst tenth of the pictures of the break needed 15 ms of script before colours were kept off the root element, and 1.6 ms after.

**Live site** (commit `7f43594`, 2026-12-28): `e2e/site.e2e.mjs` passed with the 3D scene and the live demo. WebKit 27.2 at two sizes and Firefox 158 passed. **PageSpeed Insights: 100 on phone** (largest content after 1.4 s, 0 ms blocked) **and 100 on desktop** (0.3 s, 0 ms), and 100 on phone for the guide on undoing changes. Google's machine has no graphics card and sees the still version. The CI pipeline passed. IndexNow accepted all 14 addresses.

**Everything else:** `pnpm test` (11 of 11 tasks), version, brand, spacing, contrast and ZIP checks passed.

**Not tested:** real phones, Safari on a Mac or iPhone.

## Run: 2026-12-28: website, more answers

The plugin did not change (ZIP sha256 `ce3c5e03eb5bb1b58da78d47cfbd75c252dca95daf6f9e840da769072cc8dd1c`).

**What an AI can answer.** Three readers got only the text of the 14 live pages. One wrote 25 questions about the plugin before reading: 18 were answered, 5 in part, 2 not at all (reviews by others, a public repository). One wrote 40 questions about problems with files: all but five were answered. The missing topics, first of all a full hosting account, became two guides and three answers.

**Facts for the guides**, on WordPress 7.2 in Docker:

| Test | Result |
|---|---|
| `wp-content` on a full disk | Site and sign-in work. A photo and a plugin ZIP: "The uploaded file could not be moved to wp-content/uploads/2026/12." Empty files stay behind. A post can be saved |
| Database on a full disk | A small change is saved. A post of 1 MB: "Could not update post in the database." Then MariaDB 10.11 stopped with "Out of disk space", and every page said "Error establishing a database connection" |
| One photo of 4000 × 3000 pixels, 3.03 MB | 8 files, 4.64 MB, and 1.10 MB more for WebP copies. At 2560 pixels 1.91 MB, at 1600 pixels 0.71 MB. "Delete permanently" left nothing |
| Plugin folder gone | Site runs, plugin switched off. Installed again: its setting was still there |
| Folder of the active theme gone | Empty page with status 200. The Themes screen switched to Twenty Twenty-Five. Put back: its setting was still there |
| `.htaccess` gone | Home page works, a post gives 404. Saving the permalinks brought it back |
| `wp-config.php` gone | Every visitor gets the setup page. With a wrong table prefix: `/wp-admin/install.php` |
| A core file gone | Works until PHP's code cache is cleared, then "There has been a critical error on this website" |
| Cost for a visitor, 30 requests, twice each | 27 instead of 25 database queries, 25 kB more memory, 57.7 ms with and without the plugin, the same 3 script and style files |

**Checks of the new text.** One checker tried to disprove 20 statements about the plugin and to find bugs in the new code: all statements held, no bug. A second one tested the statements about WordPress on the test site. A restart cut it off before its verdict. The results it had collected confirm the text and led to three more exact sentences.

**Production build, `e2e/site.e2e.mjs`:** all four parts passed: 16 pages, home page with the 3D scene and as the still version, phones, and the live demo. The 3D part timed out once, with the live demo and the tests of another project running next to it (load 23 on 12 cores), and passed alone. New in the test: `/llms.txt` exists and lists every guide.

**Lighthouse 13.9.1** on the two new guides: 100 for accessibility, best practices, SEO and Agentic Browsing, which includes `/llms.txt`. Performance was not measured, because the computer was busy.

**Everything else:** `pnpm test` (11 of 11 tasks), types, version, brand, spacing and contrast checks passed.

**Not tested:** real phones, Safari on a Mac or iPhone, and what AI tools make of the new pages.

## Run: 2026-12-28: plugin 1.3.0, signed updates

**Tests first.** The ten tests in `UpdatesTest.php` were written before the code. Each was seen to fail for its own reason, and one more found a crash before it could happen: another plugin's updater may call the same hooks without a package. Then five mistakes were built in on purpose (signature not checked, file not compared, site named in the request, asking although switched off, offers forgotten on every save). The tests caught all five.

| Environment | What | Result |
|---|---|---|
| WordPress 7.2, PHP 8.3 | PHPUnit | OK (57 tests, 607 assertions) |
| WordPress 7.2, PHP 8.3, network of sites | PHPUnit | OK (57 tests, 614 assertions) |
| WordPress 7.2, PHP 8.3 without the sodium extension | update tests | OK |
| WordPress 7.2, PHP 8.3 | `test.sh update`: an older copy updates itself in a real browser | passed |
| WordPress 6.4.1, PHP 8.0 | `test.sh update` | passed |
| WordPress 7.2 | the same with WP-CLI, and by itself in the background | updated, still active |

A wrong signature is not offered. A file that is not the signed one is refused in the browser and in WP-CLI, and the old version stays active.

**Plugin Check** reports one error, `plugin_updater_detected`: WordPress.org does not allow updates from another place. That is the purpose here, so our check ignores this one code.

**Built ZIP** (sha256 `2b85fe54e1036779a7fd4ed7d35e97fb6120c908baa2b41b597c03065bd011bb`), WordPress 7.2 with PHP 8.3: PHPUnit OK (57 tests, 607 assertions), all browser steps for files, the other screens and phones, Plugin Check, and the update test.

**The release itself.** `RELEASE=1 scripts/plugin/test.sh update` is new. It updates a test WordPress with exactly the files in `apps/pwa/public`, with the real signature. It failed at first, because the test helper did not spoil the real signature. The plugin was right to offer that version. The helper was corrected.

**Real HTTPS.** The tests above answer inside WordPress. So once more with WP-CLI and a second container in the role of `mimicmanager.wefik.world`, with the certificate checked:

| The website sends | Result |
|---|---|
| the release | 1.3.0 offered and installed, 49 files, all the same as in the ZIP |
| a certificate nobody trusts | nothing offered |
| another signature | nothing offered |
| a ZIP with one more byte | refused, 1.0.0 stays, no file left behind |
| a file of 26 MB | refused, the same |
| three redirects | refused, the same |

Its access log showed only the user agent "MimicManager; WordPress", never the address of the site.

**Two reviewers tried to break it**, one as an attacker who controls the website completely, one as a WordPress expert. No way was found to install a file without the signature. They found that an endless answer could fill the disk and that five redirects were followed. Both were limited, with a test. One finding, an offer that stays after switching off, could not be repeated: that site had a background job running at the same moment, and even then the update is refused.

**Website, production build:** all parts of `e2e/site.e2e.mjs` passed. New in the test: `/update.json` is checked with the key in the plugin against the ZIP next to it. The live demo timed out once, with three test browsers running at the same time, and passed alone.

**Not tested:** an update from the live website. That is possible only after publishing.

## Run: 2026-12-30: plugin 1.3.0 published, checked with the live website

Commit `c1eb358`. The files are the ones tested on 2026-12-28. Only the release date on the website changed.

| What | Result |
|---|---|
| CI | passed |
| `PART=pages` of `e2e/site.e2e.mjs` on the live website, 16 pages | passed |
| The ZIP on the live website | the tested file, byte for byte |
| 1.2.0, then **Upload Plugin** and **Replace current with uploaded** in a browser | 1.3.0, active, settings kept |
| An older copy with the real key, **update now** in a browser | offered and updated from the live website, active |
| The same copy with automatic updates on, through `wp-cron.php` | updated by itself, active, WordPress found no fatal error |

**A 503 during an update in the background is WordPress, not the plugin.** It shows its maintenance notice, here for about 3 seconds. Classic Editor from WordPress.org, updated the same way, took about 4 seconds.

**Two traps when repeating this.** Chrome stops with `ERR_NETWORK_CHANGED` when Docker creates a network at that moment, so run the page test and the WordPress test one after the other. WordPress skips a version check when the last one was less than a minute ago, so a background test has to forget the last check first.

**Not tested:** an update from the live website on a real hosting company, or on WordPress older than 7.2. WordPress 6.4.1 passed on 2026-12-28 without the live website.

**A false alarm in the pipeline.** The run for `4ba4ce7`, a commit with text only, failed after all steps had passed: "global-styles-css-custom-properties-inline-css was added to the iframe incorrectly". WordPress 7.2 prints this about its own style whenever its editor opens, also without this plugin (3 of 3 times). The browser test threw such notices away before a slow machine had printed them. Slowed down by four seconds, the old test failed with the same message and the corrected one passed. It now leaves the editor first.

## Run: 2027-01-01: Wefik Storage Cleaner 1.0.0, before submission

Tested file: `dist/wefik-storage-cleaner.zip`, 9 files, sha256 `5a61503b122deda66ac5b5b2dc847fc8b58ce48b8c7dc10c5ff8405a534e77bd`. Every row installs that ZIP in a new WordPress (`scripts/storage-cleaner.sh test`).

| Environment | PHPUnit | Browser, 8 steps | Plugin Check 2.2.0 |
|---|---|---|---|
| WordPress 7.2, PHP 8.3 | 65 tests, 231 assertions | passed | no errors, no warnings |
| WordPress 7.2, PHP 8.3, network of sites | 65 tests, 236 assertions | passed | |
| WordPress 7.2, PHP 8.5 | passed | passed | |
| WordPress 6.7.2, PHP 8.2 | passed | | |
| WordPress 6.4.1, PHP 8.0 | passed | passed | |
| WordPress 6.7.2 and 6.4, PHP 7.4 | PHPUnit needs PHP 8 | passed | |

**Do the tests find mistakes?** 20 mistakes were built in on purpose, each in a clean WordPress. All 20 were caught, each by the test that is meant for it. In the first round one was caught only by accident, so its test was made stricter.

**Checked once, outside of the script**

| Situation | Result |
|---|---|
| Disk completely full, 0 bytes free | Moving, restoring and deleting work, and after that the site can write again |
| Uploads on another disk | Content and date stay the same. If that disk is full: clear message, the file stays where it is |
| Uploads outside of `wp-content` | A made-up path to a file outside is refused |
| 150,598 files | measured in 0.68 s with 1.3 MB more memory. With one second of time allowed it stops and says so |
| Mimic Manager 1.3.0 active on the same site | both work |

**Reviews.** Six independent readers: a directory reviewer, an attacker, a data-loss checker, a site owner who also tested accessibility (axe-core: no violations), a reader of the final code, and a fact checker for the readme and the form text. What changed because of them or of the checks above:

- An older database made the plugin forget its trash. Now the files keep their names there and can still be restored.
- A file that went to another disk and back got the date of today, so an old backup looked like the newest one.
- After Undo, the files were still chosen.
- Archives in the folders of shops and form plugins are never offered any more, and neither is `blogs.dir` of old networks.
- The total stayed too low while files were in the trash.
- An error message stayed on the screen after the next success.

**Not tested:** a real hosting company, Windows servers, and real phones. Whether WordPress.org accepts the plugin is open.

## Run: 2027-01-01: Mimic Manager for WordPress.org 1.0.0, under its final name

The small plugin from the entry above is now called exactly "Mimic Manager" (ADR-0024). Tested file: `dist/mimic-manager.zip`, 9 files, sha256 `5418b7eb4ed6a3acb4254fcb3863019501ae6fbefdca4cf93b9f94a76321aa9b`. Every row installs that ZIP in a new WordPress (`scripts/wordpress-org.sh test`).

| Environment | PHPUnit | Browser, 8 steps | Plugin Check 2.2.0 |
|---|---|---|---|
| WordPress 7.2, PHP 8.3 | 67 tests, 241 assertions | passed | no errors, no warnings |
| WordPress 7.2, PHP 8.3, network of sites | 67 tests, 246 assertions | passed | |
| WordPress 7.2, PHP 8.5 | passed | passed | |
| WordPress 6.7.2, PHP 8.2 | passed | | |
| WordPress 6.4.1, PHP 8.0 | passed | passed | |
| WordPress 6.7.2 and 6.4, PHP 7.4 | PHPUnit needs PHP 8 | passed | |

**One name, two editions.** A site can have only one of them. So both were exchanged in a real browser with **Upload Plugin** and **Replace current with uploaded**:

| Situation | Result |
|---|---|
| Full edition 1.3.0, then this one, then back again | both stay active and work, nothing in the PHP log |
| The same on a network of sites | the same |
| Files in the trash of each edition | still there after every change, can be restored |
| One edition is deleted with all its data | the trash of the other one stays |
| A server with PHP 7.4, which the full edition does not support | WordPress refuses the full edition and says why, this one keeps working |
| WordPress.org offers 1.0.1 (answered by the test site itself) | this edition updates. The full editions 1.2.0 and 1.3.0 are offered nothing |

**What changed because of these checks and two rounds of reviews**

- WordPress does not run the activation hook when a plugin is replaced by upload. So files in the trash were never deleted after 30 days. Now the daily check is also scheduled with every move.
- If the disk is already full when the plugin is activated, `.htaccess` and the other files that protect the trash were made with 0 bytes, and stayed like that. Now they are written as soon as there is space.
- `scripts/wordpress-org.sh verify` also fails when header, constant and readme have different versions. Tried with eleven situations.
- Our test sites reported their plugins to WordPress.org with every update check. They answer that question themselves now. Checked by logging every request.

**Do the tests find mistakes?** 24 mistakes were built in on purpose. All 24 were caught.

**Repeated with the final code:** a full disk, uploads on another disk and outside of `wp-content`, and 150,598 files (0.62 s). New: a disk that is full before the plugin is activated.

**The full edition** is unchanged (sha256 `2b85fe54e1036779a7fd4ed7d35e97fb6120c908baa2b41b597c03065bd011bb`). Its test script changed, so all its parts ran again with the ZIP: PHPUnit (57 tests, 607 assertions), browser for files, the other screens, phones and the update, Plugin Check. All passed.

**Not tested:** a real hosting company, Windows servers, and real phones. Whether WordPress.org accepts the plugin is open, and also how many sites it already knows with this name.
