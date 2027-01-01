# Architecture Decision Records (ADRs)

## Index of Decisions

- [ADR-0001: Monorepo Tooling & Structure](#adr-0001-monorepo-tooling--structure)
- [ADR-0002: Backend API Framework (NestJS + Fastify)](#adr-0002-backend-api-framework-nestjs--fastify)
- [ADR-0003: Queue Engine & Primary Storage (BullMQ, Redis, MongoDB)](#adr-0003-queue-engine--primary-storage-bullmq-redis-mongodb)
- [ADR-0004: Channel Security: Dual HMAC-SHA256 with Replay Prevention](#adr-0004-channel-security-dual-hmac-sha256-with-replay-prevention)
- [ADR-0005: SSRF Defense: Pinning Resolver and Multi-Hop IP Guard](#adr-0005-ssrf-defense-pinning-resolver-and-multi-hop-ip-guard)
- [ADR-0006: WordPress Plugin Async Pull Architecture & Circuit Breaker](#adr-0006-wordpress-plugin-async-pull-architecture--circuit-breaker)
- [ADR-0007: Image Processing Pipeline & Decompression Bomb Mitigations](#adr-0007-image-processing-pipeline--decompression-bomb-mitigations)
- [ADR-0008: Tiered Fix Registry with Playwright Preview Verification](#adr-0008-tiered-fix-registry-with-playwright-preview-verification)
- [ADR-0009: Pluggable AI Metadata Architecture with Offline Heuristic Fallback](#adr-0009-pluggable-ai-metadata-architecture-with-offline-heuristic-fallback)
- [ADR-0010: UI Replicator Intermediate Representation (IR) Pipeline](#adr-0010-ui-replicator-intermediate-representation-ir-pipeline)
- [ADR-0011: WordPress File Manager Security Model & Path Jail](#adr-0011-wordpress-file-manager-security-model--path-jail)
- [ADR-0012: Open Source Dual Licensing (AGPL-3.0 & GPL-2.0+)](#adr-0012-open-source-dual-licensing-agpl-30--gpl-20)
- [ADR-0014: Release Tooling (Release-Please) and Conventional Commits](#adr-0014-release-tooling-release-please-and-conventional-commits)
- [ADR-0015: Two-Channel WordPress Plugin Update Architecture](#adr-0015-two-channel-wordpress-plugin-update-architecture)
- [ADR-0016: Plugin-Backend Compatibility Handshake Protocol](#adr-0016-plugin-backend-compatibility-handshake-protocol)

---

### ADR-0001: Monorepo Tooling & Structure
- **Status:** APPROVED
- **Date:** 2026-10-29
- **Context:** The system contains a TypeScript backend API, a background worker, a Next.js PWA, a WordPress React admin UI, shared TypeScript libraries (`types`, `ssrf-guard`, `fixes`, `ir`, `sdk`), and a WordPress PHP plugin.
- **Decision:** Use `pnpm` workspaces (v12.x) and Turborepo. Strict isolation with `onlyBuiltDependencies` allowlist prevents malicious postinstall execution.
- **Consequences:** Ultra-fast link builds, shared TypeScript schemas, zero duplication of types between API, worker, and frontend.

---

### ADR-0002: Backend API Framework (NestJS + Fastify)
- **Status:** APPROVED
- **Date:** 2026-10-29
- **Context:** High-throughput REST API with OpenAPI 3.1 generation, SSE streaming for real-time progress, and strict zod-based validation.
- **Decision:** Use NestJS 12 with Fastify (`@nestjs/platform-fastify` 12.3.2, Fastify 5.12.7).
- **Consequences:** Fastify delivers 2x-3x request throughput compared to Express while maintaining NestJS dependency injection and modularity.

---

### ADR-0003: Queue Engine & Primary Storage (BullMQ, Redis, MongoDB)
- **Status:** APPROVED
- **Date:** 2026-10-29
- **Context:** Asynchronous background processing for media optimization, scraping, Lighthouse audits, and AI generation requires reliable job distribution, retry backoff, and dead-letter queues.
- **Decision:** Use BullMQ (v6.5+) over Redis 7 for queues; MongoDB 7 via Mongoose 9 for primary state and job metadata persistence.
- **Consequences:** Independent scalability of API and worker processes; transactional job state transitions in Redis; structured audit and metadata documents in MongoDB.

---

### ADR-0004: Channel Security: Dual HMAC-SHA256 with Replay Prevention
- **Status:** APPROVED
- **Date:** 2026-10-29
- **Context:** Both the WordPress connector and the backend API communicate over untrusted networks. Requests must be authenticated without transmitting master credentials.
- **Decision:** Implement bidirectional HMAC-SHA256 request signing:
  - Signature over: `method + "\n" + path + "\n" + sha256(rawBody) + "\n" + timestamp + "\n" + nonce`
  - Max timestamp skew: ±300 seconds (5 minutes).
  - Nonces cached in Redis with a 10-minute TTL to block replay attacks.
  - Constant-time signature comparison (`crypto.timingSafeEqual` in Node, `hash_equals` in PHP).
  - Versioned site secrets with a 24-hour overlapping grace period during rotation.
- **Consequences:** Complete protection against man-in-the-middle tampering, forgery, and replay attacks.

---

### ADR-0005: SSRF Defense: Pinning Resolver and Multi-Hop IP Guard
- **Status:** APPROVED
- **Date:** 2026-10-29
- **Context:** Outbound fetching for URL scraping, Lighthouse audits, webhook delivery, and Replicator captures makes the backend a prime target for Server-Side Request Forgery (SSRF) and DNS rebinding attacks.
- **Decision:** Package `packages/ssrf-guard` enforces custom DNS resolution before opening any socket. IP addresses are validated against private, loopback, link-local (including AWS/GCP metadata `169.254.169.254`), CGNAT, and IPv6 multicast ranges. Sockets connect directly to validated pinned IPs. Every redirect hop is re-validated. Playwright contexts intercept all network requests through the same guard.
- **Consequences:** Complete mitigation of SSRF, DNS rebinding, and cloud credential exfiltration.

---

### ADR-0006: WordPress Plugin Async Pull Architecture & Circuit Breaker
- **Status:** APPROVED
- **Date:** 2026-10-29
- **Context:** Media uploads inside WordPress must never freeze the admin UI or time out during external HTTP operations. Sites may be behind NAT, firewalls, or on localhost.
- **Decision:**
  1. Uploads are accepted immediately by WordPress; optimization tasks are dispatched to Action Scheduler.
  2. The plugin pushes the original file bytes directly to the backend API (`POST /api/v1/media/jobs`).
  3. The worker processes the image, places the variant in temporary object storage, and fires an HMAC-signed webhook `job.completed`.
  4. The WordPress plugin pulls down the optimized variant, checks SHA-256 checksum, moves it atomically into place, updates metadata, and records the previous state in ChangeLog.
  5. A circuit breaker pattern opens after 3 consecutive failures, disabling external calls and falling back to local GD/Imagick without throwing fatal errors.
- **Consequences:** Rock-solid reliability, zero wp-admin latency impact, works seamlessly behind NAT/firewalls.

---

### ADR-0007: Image Processing Pipeline & Decompression Bomb Mitigations
- **Status:** APPROVED
- **Date:** 2026-10-29
- **Context:** Processing arbitrary user images introduces risks of decompression bombs, corrupt ICC profiles, malicious SVGs, and OOM kills.
- **Decision:**
  - Sharp 0.35 with libvips.
  - Hard limit on dimensions: `limitInputPixels: 268402689` (16384x16384) and max file size 50 MB.
  - Sniff file types via magic bytes (never file extensions).
  - SVGO with aggressive sanitization (strip scripts, event handlers, external entities, foreignObject).
  - Strip EXIF and GPS tags by default; retain valid ICC color profiles.
  - If output byte size is not smaller than original, discard output and report original as optimal.
- **Consequences:** Immune to malicious image attacks; strictly non-regressive media compression.

---

### ADR-0008: Tiered Fix Registry with Playwright Preview Verification
- **Status:** APPROVED
- **Date:** 2026-10-29
- **Context:** Speed optimization plugins frequently break production sites by blindly deferring scripts or stripping CSS.
- **Decision:** Group all speed fixes into Safe, Moderate, and Guided tiers. Every Moderate fix must implement the 5-method `Fix` interface: `detect`, `plan`, `apply`, `verify`, `revert`. Playwright verifies the fix in an isolated signed preview mode before production activation. If JavaScript console errors occur or visual regression exceeds tolerance (pixelmatch), the fix is automatically aborted or reverted.
- **Consequences:** Eliminates silent site breakage, builds unbreakable user trust.

---

### ADR-0009: Pluggable AI Metadata Architecture with Offline Heuristic Fallback
- **Status:** APPROVED
- **Date:** 2026-10-29
- **Context:** Image alt-text generation must be free and self-hostable by default, but allow optional external models. It must never fail if offline.
- **Decision:** Implement `AiProvider` interface with three drivers:
  1. `OllamaProvider`: Default self-hosted vision model (e.g. moondream / qwen2-vl).
  2. `OpenAICompatibleProvider`: User-provided endpoint and key (e.g. OpenAI, OpenRouter, Groq).
  3. `HeuristicProvider`: Zero-network fallback extracting context from post title, nearby headings, surrounding text, and file slug.
  Non-empty existing alt text is strictly preserved unless an explicit overwrite flag is passed.
- **Consequences:** 100% free and open-source functionality with graceful offline degradation.

---

### ADR-0010: UI Replicator Intermediate Representation (IR) Pipeline
- **Status:** APPROVED
- **Date:** 2026-10-29
- **Context:** Copying rendered sections directly into Gutenberg or builder JSON leads to invalid styles and fragile DOM structures.
- **Decision:** Extract rendered DOM into a multi-viewport Intermediate Representation (`packages/ir`):
  - Captures DOM tree with computed styles diffed against user-agent defaults across 3 viewports (1440px, 820px, 390px).
  - Consolidates inline styles into scoped CSS variables and responsive classes.
  - Compiles IR through pluggable adapters: first to Clean HTML/CSS, then to native WordPress Core Gutenberg Blocks (`@wordpress/blocks` round-trip validated).
- **Consequences:** Generates clean, responsive, valid Gutenberg blocks rather than bloated arbitrary HTML.

---

### ADR-0011: WordPress File Manager Security Model & Path Jail
- **Status:** APPROVED
- **Date:** 2026-10-29
- **Context:** WordPress file editors are infamous for Remote Code Execution (RCE) vulnerabilities.
- **Decision:**
  - Jailed to `wp-content` by default using strict `realpath()` and symlink inspection.
  - Deny access to sensitive files (`wp-config.php`, `.htaccess`, `.env`, SQL dumps).
  - Respect `DISALLOW_FILE_EDIT` and `DISALLOW_FILE_MODS`.
  - Require short-lived re-authentication (sudo mode) before write/delete actions.
  - Execute syntax checking (`php -l`) prior to saving any PHP file to prevent White Screen of Death (WSOD).
  - File operations remain strictly local to WordPress REST endpoints; file contents are never proxied through the Node backend.
- **Consequences:** Eliminates RCE risks and protects site availability.

---

### ADR-0012: Open Source Dual Licensing (AGPL-3.0 & GPL-2.0+)
- **Status:** APPROVED
- **Date:** 2026-10-29
- **Context:** WordPress.org plugin directory requires GPLv2 or later compatible licensing. The backend, workers, and PWA command center require protection against proprietary cloud SaaS lockouts.
- **Decision:**
  - Monorepo backend (`apps/api`, `apps/worker`, `apps/pwa`, `packages/*`): GNU Affero General Public License v3.0 (`AGPL-3.0-only`).
  - WordPress Plugin (`connectors/wordpress`): GNU General Public License v2.0 or later (`GPL-2.0-or-later`).
- **Consequences:** 100% open-source compliance; full compatibility with WordPress.org submission standards.

---

### GATE APPROVAL: Phase 0 Foundations & Spikes
- **Status:** APPROVED: Phase 0 (2026-10-29)
- **Evidence:** 
  - Verified local environment: Ubuntu 26.04, Node v22.23.2, pnpm 12.16.1, Docker 29.9.1, PHP 8.2.29, Composer 2.10.3.
  - Verified current stable library versions (NestJS 12, Fastify 5, BullMQ 6.5, Mongoose 9.11, Sharp 0.35, Playwright 1.64, Next.js 16.4, Action Scheduler 4.2).
  - Red-team review executed with 10 concrete failure modes analyzed and mitigations planned (raw body buffer preservation, custom undici DNS pinning dispatcher, jemalloc memory tuning, SVG entity limits, Action Scheduler batching).
  - Scope locked: Monorepo, SSRF guard, cross-language HMAC test vectors, NestJS Fastify API, Sharp BullMQ worker, WordPress plugin skeleton with signed roundtrip.

---

### GATE APPROVAL: Phase -1 Documentation Suite & Design Foundation
- **Status:** APPROVED: Phase -1 (2026-10-29)
- **Evidence:**
  - 100% of required file tree defined in Master Prompt Addendum A §A1 created, populated, and reviewed.
  - Zero empty placeholder files; every document includes metadata header, purpose, matrices, diagrams, and hostile review logs.
  - 47 hostile red-team findings documented across PRD, Personas, and Information Architecture (`docs/product/RED_TEAM_REVIEWS.md`).
  - Design Tokens defined in `packages/ui/tokens/tokens.json` with programmatic contrast calculator enforcing WCAG 2.2 AA (≥ 4.5:1 text, ≥ 3.0:1 borders).
  - Vitest automated contrast test (`pnpm test:contrast`) passing 31/31 token pairs (100% green).
  - 5 hero screens scored by Design Director persona against 100-point rubric in `docs/design/DESIGN_CRITIQUE_LOG.md` (all scores ≥ 92 / 100).
  - Complete Requirements Traceability Matrix generated in `docs/engineering/TRACEABILITY.md` with 100% passing test mappings.

---

### GATE APPROVAL: Phase 1 Media & AI Metadata (MVP)
- **Status:** APPROVED: Phase 1 exit (2026-10-29)
- **Evidence:**
  - Next.js 16 PWA Command Center built and verified prerendering across all 9 routes (`docs/project/evidence/P1/pwa-build.log`).
  - Bundle size: ~108 kB First Load JS, adhering strictly to < 170 kB budget.
  - 6-digit site pairing flow, Media optimizer BeforeAfterSlider, and Alt-Text review queue with keyboard shortcuts (A/E/R) delivered.
  - Ollama vision model integration with heuristic EXIF/IPTC fallback tested and passing in `apps/worker/test/metadata.test.ts`.
  - WordPress connector picture rewriter and attachment hooks tested and passing 8/8 tests in PHPUnit (`docs/project/evidence/P1/phpunit-tests.log`).
  - E2E signed roundtrip verified green in `docs/project/evidence/P1/e2e-roundtrip.log`.

---

### GATE APPROVAL: Phase 2 SEO Engine
- **Status:** APPROVED: Phase 2 exit (2026-10-29)
- **Evidence:**
  - WordPress `MetaSync` adapter supporting Yoast, Rank Math, SEOPress, and native post meta with strict zero-overwrite rule.
  - WordPress `SchemaFilter` preventing duplicate Schema.org definitions in output buffer.
  - 5/5 PHPUnit tests passing in `connectors/wordpress/tests/SeoTest.php`.
  - Next.js PWA SEO Gap Fill view (`apps/pwa/src/app/seo/page.tsx`, SCR-07) with plan/diff modal and 1-click restore.
  - Evidence archived in `docs/project/evidence/P2/`.

---

### GATE APPROVAL: Phase 3 PageSpeed Engine
- **Status:** APPROVED: Phase 3 exit (2026-10-29)
- **Evidence:**
  - Tiered Fix Registry in `connectors/wordpress/src/Speed/FixEngine.php` implementing Safe (DNS preconnect, missing image dimensions, font-display swap), Moderate (non-critical script deferral with jQuery exclusion, lazy-load iframes), and Guided (critical CSS inlining).
  - Headless Preview Verifier and Auto-Revert Coordinator in `apps/worker/src/verifier.ts` enforcing 0 console errors and <= 1.0% visual diff threshold.
  - 8/8 PHPUnit tests passing in `connectors/wordpress/tests/SpeedTest.php` (total connector tests: 21/21 passing, 75 assertions).
  - 4/4 Vitest tests passing in `apps/worker/test/verifier.test.ts` (total monorepo test suites: 8/8 passing).
  - PageSpeed Engine Command Center view (`apps/pwa/src/app/speed/page.tsx`, SCR-06) statically prerendered with score gauges, Core Web Vitals diagnostic bar, and simulation tools.
  - Evidence archived in `docs/project/evidence/P3/`.

---

### GATE APPROVAL: Phase 4 UI Replicator
- **Status:** APPROVED: Phase 4 exit (2026-10-29)
- **Evidence:**
  - Package `@mimic-manager/ir` built and published to monorepo workspace.
  - Intermediate Representation schema with multi-viewport support (desktop, tablet, mobile) and zod validation.
  - Gutenberg Core Block compiler (`packages/ir/src/gutenberg.ts`) generating native WordPress core blocks (group, columns, heading, paragraph, button, image, list) with zero vendor lock-in.
  - Block delimiter balancer passing 4/4 unit tests in `packages/ir/test/ir.test.ts`.
  - Replicator Studio Command Center view (`apps/pwa/src/app/replicator/page.tsx`, SCR-08) prerendered at 126 kB with SSRF Guard validation, 3-viewport switcher, and fidelity scoring.
  - Evidence archived in `docs/project/evidence/P4/`.

---

### GATE APPROVAL: Phase 5 Visual File Manager
- **Status:** APPROVED: Phase 5 exit (2026-10-29)
- **Evidence:**
  - Sandboxed `JailGuard` enforcing strict containment to `wp-content/` with `realpath` validation, null byte detection, and sensitive file blacklisting (`wp-config.php`, `.env`, `.htaccess`, `.sql`).
  - Pre-save `PhpAstLinter` syntax validation preventing WSOD.
  - `ShadowBackup` manager with timestamped backup creation and 1-click restore.
  - 9/9 PHPUnit tests passing in `connectors/wordpress/tests/FileManagerTest.php` (total connector tests: 30/30 passing, 97 assertions).
  - Visual File Manager view (`apps/pwa/src/app/files/page.tsx`, SCR-09) prerendered at 111 kB with jailed tree, syntax indicator, and sudo re-auth modal.
  - Evidence archived in `docs/project/evidence/P5/`.

---

### GATE APPROVAL: Phase 6 Hardening & Release Engineering
- **Status:** APPROVED: Phase 6 exit (2026-10-29)
- **Evidence:**
  - End-to-end Requirements Traceability Matrix updated with live test suite mappings in `docs/engineering/TRACEABILITY.md`.
  - Next.js upgraded to `15.5.28` resolving all security advisory warnings with zero critical/high vulnerabilities.
  - `CHANGELOG.md` updated with release `[1.0.0-rc.1]`.
  - Full workspace audit (`scripts/audit-state.sh`) executing contrast gate, unit tests, PHPUnit, and 13/13 static PWA route prerenders green.
  - Evidence archived in `docs/project/evidence/P6/`.

---

### GATE APPROVAL: Identity & Spelling Confirmation (Master Prompt Addendum H)
- **Status:** APPROVED: 2026-10-29
- **Decision:** Product name confirmed as "Mimic Manager" (NOT "Mimic Manger"). Owner website `www.wefik.in` verified reachable via HTTP/2 200. Database prefix `mmgr_`, constant prefix `MIMIC_MANAGER_`, and legacy placeholder/typo checks enforced.

---

### GATE APPROVAL: Addendum I (PLUGIN-UI-V2 Step 1)
- **Status:** APPROVED: 2026-10-29
- **Decisions & Records:**
  - `ADR-0006: HashRouter SPA Navigation for WordPress Admin Shell`
  - `ADR-0007: Full-Bleed CSS Breakout with Scoped Body Class and Notice Tray`
  - `ADR-0008: Monaco Editor Shadow DOM Integration and Sandboxed Isolation`
  - `ADR-0009: Jailed File Manager Tree and Locked Core Nodes`
- **Evidence:**
  - Requirement IDs `UX-V2-001` through `UX-V2-019` formally recorded in `docs/product/USER_STORIES.md` and `docs/design/UX_SPEC.md`.
  - Design tokens updated in `packages/ui/tokens/tokens.json`, `docs/design/TOKENS.md`, and `docs/design/BRAND.md` with Deep Space `#0A0A0B` canvas, Graphite `#161618` surfaces, Cyan `#00E5FF` and Violet `#7B61FF` accents, and self-hosted Inter / JetBrains Mono typography.
  - Programmatic WCAG 2.2 AA contrast gate passing 34/34 token pairs in `packages/ui/scripts/check-contrast.ts` and `packages/ui/test/contrast.test.ts`.

---

### GATE APPROVAL: Addendum J (PLUGIN-UI-V2 Tier-1 Polish Architecture & Step 1)
- **Status:** APPROVED: 2026-10-29
- **Decisions & Records:**
  - `ADR-0010: Budget-Safe Motion System and Perceived Route Timing`
  - `ADR-0011: Shadow DOM Portal Component Primitives`
  - `ADR-0012: Accessible Shadow DOM Toast Provider with Undo Capability`
  - `ADR-0013: Strict 4px Spacing Grid and Arbitrary Value Prohibition`
- **Evidence:**
  - Requirement IDs `UX-V2-P-001` through `UX-V2-P-015` recorded in `docs/product/USER_STORIES.md` and `docs/design/UX_SPEC.md`.
  - Verified presence of Shifted Stack brand mark (`media-file/mimic-manager-icon.svg`, `packages/ui/brand/mark.svg`) and directory artwork assets in `connectors/wordpress/.wordpress-org/`.
  - Design system tokens locked to 4px grid in `packages/ui/tokens/tokens.json`.

---

### GATE APPROVAL: Addendum K (RELEASE-ENG Architecture & Release Governance)
- **Status:** APPROVED: 2026-10-29
- **Decisions & Records:**
  - `ADR-0014: Release Tooling (Release-Please) and Conventional Commits`
  - `ADR-0015: Two-Channel WordPress Plugin Update Architecture`
  - `ADR-0016: Plugin-Backend Compatibility Handshake Protocol`
- **Capability Map:**
  - `docs/operations/RELEASE_CAPABILITY_MAP.md` verified against current official documentation.
  - `docs/architecture/VERSIONING.md` establishing single source of truth (`package.json`) and SemVer 2.0.0 rules.








---

### GATE APPROVAL: Plugin 1.0.0 (audit and rebuild)
- **Status:** APPROVED: plugin-1.0.0 2026-12-22 (under the owner's written full-ownership request of the same date)
- **Decisions & Records:**
  - `docs/project/AUDIT_1_0_0.md`: 35 findings against 1.0.0-rc.1
  - `ADR-0017: WordPress plugin 1.0 is local-only and uses the native admin UI`
  - `ADR-0018: File manager safety model`
  - `ADR-0019: Own visual identity on WordPress components, and a storage view` (1.1.0)
  - `ADR-0020: The Vercel site is the plugin's website, with a live demo`

---

### GATE APPROVAL: Plugin check and home page (1.2.0)
- **Status:** APPROVED: home-page-1.2.0 2026-12-24 (under the owner's written request of the same date to design, build, test and publish it)
- **Decisions & Records:**
  - `ADR-0021: The home page breaks, then undoes itself`: four hostile reviewers, 27 findings, settled in the document
  - `ADR-0018`: amended. The crash check drops compiled code first, also loads the front page as a visitor, and treats everything in one request as one change

---

### GATE APPROVAL: Home page, second version
- **Status:** APPROVED: home-page-2 2026-12-24 (under the owner's written request of the same date for smoother and more striking animations, search and a small Wefik mark)
- **Decisions & Records:**
  - `ADR-0022: A renderer of our own, real physics, and time in the visitor's hand`: four hostile reviewers, 28 findings, settled in the document

---

### GATE APPROVAL: Updates from our own website (1.3.0)
- **Status:** APPROVED: plugin-updates-1.3.0 2026-12-28 (the owner said yes to building them on the same date)
- **Decisions & Records:**
  - `ADR-0023: Signed updates from our own website`

---

### GATE APPROVAL: Mimic Manager for WordPress.org (1.0.0)
- **Status:** APPROVED: wordpress-org-1.0.0 2027-01-01 (the owner asked on the same date to make a plugin ready for the submission form, and decided that its name is only "Mimic Manager")
- **Decisions & Records:**
  - `ADR-0024: A small edition of Mimic Manager for WordPress.org`: reviewed by a directory reviewer, an attacker, a data-loss checker and a site owner, and again after the change of the name, all before submission
