# Known Gaps & Deferred Items

All items listed here are intentional architectural boundaries, out-of-scope features, or future roadmap items. No fake, stubbed, or mocked implementations are permitted in production code paths without being logged in this document.

---

## 0. Status on 2026-12-24 (plugin 1.2.0)

This section replaces anything below that contradicts it.

**Plugin**

- Updates do not arrive by themselves. WordPress.org does not accept new file managers (read on 2026-12-28), and the plugin does not ask our website for new versions yet.
- The `readme.txt` in the ZIP of 1.2.0 still says that people can search for the plugin under Plugins, Add New Plugin. Correct this with the next version.
- Folders cannot be dropped into the file manager to upload them. They have to be zipped first.
- On servers that ignore `.htaccess` and `web.config`, such as nginx, trash and backups are kept private only by their random folder name.
- The crash guard needs the server to be able to request its own pages. Where it cannot, the screen says after every change to active code that it was not checked.
- Some hosts forbid plugins to clear PHP's compiled code (`opcache.restrict_api`). There, the check after a change can still run the old code.
- Imports from hosts that only have an IPv6 address are refused, because WordPress refuses them too.
- On a network, site administrators are not told that the settings for files belong to the network.
- The crash guard checks the dashboard and the front page, as the user and as a visitor. An error that appears only on another page is not noticed.
- All in One SEO and The SEO Framework keep data in their own format, so the SEO screen points there instead of editing it.
- UI Replicator reads HTML as sent by the server. Pages built in the browser by JavaScript have to be pasted. Colours and fonts are not copied.
- Tested with Apache only. Not tested on nginx, LiteSpeed, IIS or Windows.
- No formal accessibility audit has been done. Keyboard use and accessible names are covered by the browser tests.

**Website**

- The automatic test runs in Chrome only. Firefox and WebKit (Safari's engine) were checked by hand on 2026-12-28. No real iPhone, Mac or Android phone was used.
- How smooth the scene runs was measured on one computer, with Intel UHD 630 graphics.

**API and dashboard**

- Sites, pairing sessions and jobs are kept in memory and are lost on restart.
- The dashboard is a prototype with sample data and simulated actions. `TODO(stub)` It is kept in `apps/pwa/src/dashboard` and is not published (ADR-0020).
- The API is not deployed on Vercel. It answered every request with error 500 there.
- Nothing in the plugin connects to them.

---

## 1. Intentional Architectural Scope Exclusions

| Area | Feature | Status | Rationale / Alternative Provided |
|---|---|---|---|
| **Caching** | Full-Page Caching & Edge Cache | OUT OF SCOPE | Better handled by battle-tested plugins (WP Rocket, LiteSpeed) and CDNs (Cloudflare). Mimic Manager provides cache-purge hooks and Cloudflare guidance. |
| **CDN** | Global CDN Edge Delivery | OUT OF SCOPE | Commodity edge CDNs (Cloudflare, Fastly, Bunny) already excel at this. Mimic Manager generates optimized local assets and rewrite instructions. |
| **Hosting** | Server Config Mutation (Auto Nginx/Apache edit) | OUT OF SCOPE (SAFETY) | Modifying `/etc/nginx/nginx.conf` directly from PHP or Node.js presents unacceptable availability and security risks. Guided copy-paste snippets provided instead. |
| **Video** | Heavy Video Transcoding (FFmpeg H.264/AV1) | DEFERRED (PHASE 7) | High CPU and GPU requirements; will be added in a future phase with optional hardware acceleration flags. |
| **PDF** | PDF Compression & Rasterization | DEFERRED (PHASE 7) | Requires Ghostscript or Poppler; targeted for post-v1 plugin extension. |

---

## 2. In-Progress & Phase Dependencies

- **Phase 0 Active:** Currently constructing foundational monorepo, SSRF guard, cross-language HMAC primitives, and minimal vertical slice.
- **AI Providers:** Ollama and Heuristic providers are foundational. Proprietary commercial providers (OpenAI, Anthropic, Gemini) are strictly optional BYOK (Bring Your Own Key).

---

## 3. Verified Identity Items (Master Prompt Addendum H)

All identity fields confirmed by owner and verified reachable via HTTP/2 200:
- **Product Name:** `Mimic Manager` (confirmed by owner)
- **Owner Domain:** `www.wefik.in` (verified reachable HTTP/2 200)
- Zero open identity gaps.

---

## 4. Owner-Supplied Assets & Polish Layer Status (Addendum J)

- **Menu Icon SVG:** Flat single-color 20x20 Shifted Stack mark vector-projected from `packages/ui/brand/mark.svg` via `scripts/plugin/generate-assets.ts`. Status: Functional & tested across all 8 WordPress admin color schemes via `fill="currentColor"`. If owner requires an artisan hand-tuned 20x20 SVG, owner may supply custom Shifted Stack SVG.
- **Directory Artwork:** High-fidelity directory banners (772x250, 1544x500 retina), icons (128x128, 256x256), and screenshots (1-5) in `connectors/wordpress/.wordpress-org/` generated from verified brand assets (`packages/ui/brand/mark.svg`). Marked as brand-based versions; owner can supply optional photorealistic 3D renders with custom license attribution in `THIRD_PARTY_LICENSES.md`.
- **Zero Stubs:** All polish components (boot sequence, error boundaries, 4px grid spacing, toast provider with 10s undo, empty states, skeletons) are fully implemented, verified, and backed by Playwright E2E tests.

