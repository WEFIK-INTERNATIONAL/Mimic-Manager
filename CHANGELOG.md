# Changelog

All notable changes to the Mimic Manager platform will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## Mimic Manager for WordPress.org 1.0.0 - 2027-01-01

A separate, small edition for the WordPress.org directory, which accepts no file managers ([ADR-0024](docs/architecture/adr/0024-small-storage-plugin-for-wordpress-org.md)). It has the same name, so a site can have one of the two. The full edition on our website stays as it is.

### Added

- `connectors/wordpress-org`: measures `wp-content`, finds old backups, database copies and logs, and moves them to a trash with undo.
- `scripts/wordpress-org.sh` builds `dist/mimic-manager.zip` and tests exactly that file. The pipeline runs it too.
- Icon and banners for its page, and a guide with the text for the submission form ([WORDPRESS_ORG.md](docs/operations/WORDPRESS_ORG.md)).

### Changed

- `dist` holds exactly one file, the ZIP for WordPress.org, and it is part of the repository. `pnpm version:check` and the pipeline fail when it is not the current version. The same source always makes the same ZIP.
- The ZIP of the full edition is built only where the website offers it, in `apps/pwa/public/demo`.

## [1.3.0] - 2026-12-30

### Added

- Plugin: automatic updates from our own website, through WordPress' own screens ([ADR-0023](docs/architecture/adr/0023-signed-updates-from-our-website.md)). WordPress.org does not accept new file managers. Releases are signed with a key that is not on the website. A setting switches the question for new versions off.
- `pnpm plugin:release` builds the ZIP and signs `apps/pwa/public/update.json`. `pnpm version:check` fails when that file, the ZIP on the website and the version do not belong together.
- `scripts/plugin/test.sh update` updates an older copy in a real browser, and tries a wrong signature and a wrong file.

### Security

- `Update URI` in the plugin header. Before, WordPress could have offered a plugin of the same name on WordPress.org as an update.

## Website, more answers - 2026-12-28

The plugin stays at 1.2.0.

### Added

- Guide: what to do when the hosting is full. Written from a test site whose disk we filled up, with the messages that WordPress shows then, and what one photo really takes up.
- Guide: how to restore deleted files, from a plugin folder to `wp-config.php`, each taken away from a test site first.
- Home page: answers on FTP, on speed and on the size of files.
- `/llms.txt`, a summary for AI tools, built from the same facts as the pages.
- A comparison of the ways to open `wp-content`.
- Home page: why the plugin is not in the WordPress plugin directory. It does not accept new file managers.

### Fixed

- The guide on "Failed to write file to disk" gave only permissions as the reason for "The uploaded file could not be moved". A full disk causes the same message.
- On phones, file names in tables were broken in the middle of a word.

## Website, second version - 2026-12-28

The plugin stays at 1.2.0.

### Added

- The page now really falls apart ([ADR-0022](docs/architecture/adr/0022-own-renderer-and-time-in-hand.md)): the letters of the headline become solid, everything falls into the same room with weight and bounce, and a slider moves time back and forth. An Undo button and the Escape key bring it back at once. The end of the page plays the same fall backwards while it scrolls.
- Seven guides, each written from what WordPress 7.2 really does: undoing changes, "Failed to write file to disk", "The link you followed has expired", maintenance mode, the error log, "this file type is not permitted", and child themes. The list of guides is sorted into groups.
- "by Wefik" under the name, the Wefik mark in the footer, and a small maker's mark on the middle ring.

### Changed

- The 3D scene is drawn by a small renderer of our own instead of three.js: 25 KB of script instead of 150 KB, and about half the work for the graphics card. It starts when the page has loaded, not at the first movement. Devices without a graphics card load none of it until the button is used. Where a browser can move sections with CSS alone, no script does it.
- Search: dates for every page, large previews, data about the plugin, its maker and the guides, `/favicon.ico`, and a title that names the kind of plugin.
- Guides corrected where WordPress 7.2 differs: the name of the upload screen, where Additional CSS is, and who sends the 503 status during maintenance. The Speed section says when a change is undone: after a server error.

### Fixed

- A lost connection while the scene was loading left the button at "Saving…" until the page was loaded again.

## [1.2.0] - 2026-12-24

### Added

- Website: a new home page ([ADR-0021](docs/architecture/adr/0021-home-page-break-and-undo.md)). The logo stands on it as a real 3D object. A button breaks the page and undoes it, scrolling leads through the protections and into the live demo, and an example disk shows the Storage view. Without 3D, or with reduced motion, still pictures of the scene take its place.
- Website: sections on what protects a site and where that stops, and how to update.
- Plugin: after an upload, move, rename, copy, deletion or restore of active code, a lasting message says when the server could not load the site to check it. Before, only the editor said so.
- Plugin: earlier versions of any file can be restored from its details. Backups of images and other files that are not text were saved, but could not be reached.

### Changed

- The website lives at https://mimicmanager.wefik.world. The old address redirects.
- Plugin: on phones, the menu wraps so that every screen is visible.

### Fixed

- The crash check could run compiled code that PHP still had in memory and miss a fatal error, so the site went down and nothing was undone. It happened after replacing a PHP file by upload, editing an `.inc` file, or moving, renaming or trashing a folder of an active plugin or theme. On PHP 8.0 it also happened with single files. The tests had missed it because they switched that memory off.
- The crash check loaded the front page only as the logged-in administrator, so an error in code for visitors was missed: the site failed for everyone else and the plugin said that it still works. It now loads the front page as a visitor too.
- An older fatal error on another page, such as in a dashboard widget, made the crash check conclude that the site "was already broken" and put a harmful change back. After undoing a change it now repeats only the requests that the change affected.
- Items moved, copied, trashed or restored in one request are now one change, checked once and taken back as a whole. Before, each item was its own change: the first ones stayed changed when a later one was undone, files that need each other were refused depending on their order, and Undo could fail for the same reason. Ten files of an active plugin now take 0.1 instead of 1.1 seconds.
- Earlier versions of a file were lost from view when a folder around it was renamed or moved, or when the file came back from the trash under another name. A new file inherited the versions of an older one with the same path. Backups of files deleted for good stayed on the disk and could not be reached.
- Moving two files with the same name, or a folder together with something inside it, stopped halfway.
- Visitors kept getting the WebP copy of an image after the image itself was replaced or trashed in the file manager.
- A replacement that the server refused was reported as done when both files had the same size.
- Restoring a large backup needed as much memory as the file is big.
- UI Replicator turned the header cells of tables into ordinary ones, and dropped the alt text of images whose address it could not tell.
- Replacing a file by uploading a new one reset its permissions to 0644, so a private file became readable by other accounts on the server.
- An entry in the trash without its file, left by an interrupted request, stopped the daily cleanup for good and could not be removed.
- The Undo of an earlier deletion disappeared as soon as something else was deleted.
- The Delete and F2 keys asked for the password before refusing to change locked items. They now give the reason right away.
- Cancelling the password prompt cleared the selection.
- After a crash was undone, the message claimed that the site was running even when that could not be checked.
- The search title and description of a password-protected page were printed before its password was entered.

## [1.1.4] - 2026-12-22

### Changed

- The plugin links to its website instead of the source repository. No change in how it works.
- The website serves the download itself and no longer links to the repository.

## [1.1.3] - 2026-12-22

### Changed

- Plugin listing: tags, short description and FAQ now use the words people search for. No change in how the plugin works.
- Website: five guides to WordPress files, page titles and descriptions for search, structured data and a complete sitemap.

## [1.1.2] - 2026-12-22

### Changed

- Mimic Manager is credited to Wefik only: the plugin author, license notices, API contact and documentation. No change in how the plugin works.

## [1.1.1] - 2026-12-22

### Fixed

- The check after a PHP change now reaches wp-admin. In 1.0.0 and 1.1.0 it was sent to the login page instead, so saves were reported as unverified, and a change that broke only wp-admin was not undone. Errors on the public site were undone in all versions.

## [1.1.0] - 2026-12-22

### Added

- Storage view: size by area, largest folders and files, and a list of leftover backups, database copies and log files, each with a way to trash it.
- Thumbnail layout, pinned folders, keyboard shortcuts with a list (`?`), and direct actions for selected items.
- Live preview of the search result on the SEO screen.
- Navigation between the plugin's screens at the top of each page.

### Changed

- New visual identity ([ADR-0019](docs/architecture/adr/0019-premium-interface-and-storage-view.md)): brand violet and amber, Inter and JetBrains Mono bundled with the plugin, line icons.
- Only the latest message is shown, so messages no longer pile up.

## [1.0.0] - 2026-12-22

First stable release of the WordPress plugin. The plugin was audited and rebuilt; see [the audit](docs/project/AUDIT_1_0_0.md).

### Security

- Every file change now needs a password unlock, checked on the server, for one user and one login session, for 15 minutes. In rc.1 most changes worked while "read-only".
- Restoring a backup could copy any file on the server, including `wp-config.php`. Fixed.
- Protected files cannot be read, created, renamed, copied, zipped or downloaded.
- Trash and backups moved to a folder with a random name and deny rules. Data from rc.1 is moved there.
- URL imports connect only to the public address that was checked, on every redirect.
- On multisite, only network administrators can use the file manager.

### Added

- File manager: uploads in pieces, move, copy, paste, trash with restore, backups with comparison, search in names and contents, folder downloads, activity list, keyboard shortcuts.
- Automatic undo when a change to active PHP code causes a fatal error.
- Images: WebP for every thumbnail size, bulk conversion with progress, alt text editor.
- Speed, SEO and UI Replicator screens that do what they say.
- Translation template, WordPress 7.2 and PHP 8.5 support, tests that run inside a real WordPress.

### Changed

- Interface rebuilt with WordPress components. Each screen is a normal admin page.
- Requires WordPress 6.4 (was 6.0).

### Fixed

- Front-end images pointed to AVIF and WebP files that did not exist.
- `photo.jpg` and `photo.png` overwrote each other's WebP copy.
- "Restore original", image quality, Copy, Cut and Upload had no effect.

### Removed

- Pairing with an external backend, which had no function.
- The separate GitHub ZIP and its updater, which could not be turned on.

## [1.0.0-rc.1] - 2026-10-30

### Fixed & Enhanced (Addendum L - PLUGIN-REPAIR Pass)

- **WordPress Admin Sidebar & Rail:**
  - Registered persistent top-level menu with brand SVG icon and 8 native submenus (Dashboard, Media, Speed, SEO, Files, Sites/Connection, Settings, About).
  - Added collapsible in-app left rail synchronized via hashchange without page reload.
  - Added plugin row action links (Settings, Docs, Support) and admin-bar quick menu.
- **File Manager Guided Elevation & Context Menu:**
  - Added "Enable Write Mode" flow with administrator password re-authentication (`wp_authenticate`), 15-minute countdown session, and manual lock.
  - Built comprehensive right-click context menu and toolbar for file creation, Monaco editor editing, safe saving, downloading, renaming, permissions, and trash restore.
- **Pairing & Site Connection Handshake:**
  - Implemented 6-digit CSPRNG pairing protocol in API and WordPress connector with 10-minute expiry, hashed storage, and rate-limit lockout.
  - Built 2-step pairing wizard in PWA with site identity confirmation ("Is this your site?") before binding HMAC credentials.
- **Media UI & Compression Wizard:**
  - Dynamic permalink client supporting both plain (`?rest_route=`) and pretty permalinks.
  - Built responsive media gallery grid with format, status, and savings pills.
  - Added multi-tier Compress & Convert Wizard supporting WebP conversion via local GD / Imagick.

### Added (1.0.0-rc.1)

- **Phase 1 Media Optimization & AI Metadata (MVP):**
  - Next.js 15.5 Command Center shell (`apps/pwa`) with 13 prerendered routes and lightweight bundle footprint (< 130 kB).
  - 6-digit site pairing protocol and HMAC-signed handshake.
  - Interactive Before/After slider and multi-tier bulk media compression.
  - Alt-Text review queue with keyboard triage (`A/E/R`) and Ollama vision integration with heuristic EXIF/IPTC fallback.
  - WordPress Action Scheduler background tasks and picture rewriter.
- **Phase 2 SEO Engine:**
  - Plugin-aware `MetaSync` adapter supporting Yoast, Rank Math, SEOPress with strict zero-overwrite rule.
  - Output buffer `SchemaFilter` eliminating duplicate Schema.org definitions.
  - SEO Gap Fill dashboard (`SCR-07`) with diff preview modal and 1-click restore.
- **Phase 3 PageSpeed Engine:**
  - Tiered Fix Registry (`Safe`, `Moderate`, `Guided`) with 6 Core Web Vitals fixes.
  - Headless Preview Verifier enforcing 0 JS error tolerance and <= 1.0% visual difference threshold.
  - Auto-revert coordinator on regression with 10s undo window.
  - PageSpeed Engine Command Center view (`SCR-06`).
- **Phase 4 UI Replicator:**
  - Package `@mimic-manager/ir` with multi-viewport Intermediate Representation schema.
  - Native WordPress Core Gutenberg Block compiler (group, columns, heading, paragraph, button, image, list).
  - Replicator Studio view (`SCR-08`) with 3-viewport responsive switcher and visual fidelity inspector.
- **Phase 5 Visual File Manager:**
  - Sandboxed `JailGuard` filesystem jail strictly contained within `wp-content/`.
  - Path traversal and null byte injection defenses with sensitive file blacklists.
  - Pre-save `PhpAstLinter` syntax checks preventing WSOD.
  - `ShadowBackup` manager with timestamped backup creation and 1-click restore.
  - Visual File Manager view (`SCR-09`) with code editor, syntax indicator, and sudo re-auth modal.
- **Phase 6 Hardening & Release Engineering:**
  - End-to-end Requirements Traceability Matrix updated with 100% test mappings.
  - Full state audit and monorepo regression sweeps verified clean.

## [0.1.0-alpha] - 2026-10-29

### Added (0.1.0-alpha)

- **Phase -1 Documentation Suite:**
  - Product specifications: PRD, Personas & JTBD, User Stories with Given/When/Then, Competitive Analysis, Roadmap, Glossary, Success Metrics, Pricing & Sustainability, Red Team Reviews.
  - Architecture specifications: C4 System Architecture, Data Model (MongoDB & WP DDL), REST API & OpenAPI 3.1, Events & Signed Webhooks, Queues & Workers, Storage Pipeline, WordPress Plugin Blueprint, Fix Registry, Fix Authoring Guide, Connector Authoring Guide, Replicator IR, Visual File Manager Design, AI Vision Providers, SEO Adapters, Observability, Performance Budgets, Scaling & Capacity, Compatibility Matrix, and 5 foundational ADRs.
  - Security suite: STRIDE Threat Model, Security Architecture, SSRF Guard with DNS Pinning, File Manager Security (CVE-2020-25213 defense), Privacy Policy, Data Retention, Penetration Test Review, Incident Response Playbook, Supply Chain Security.
  - Design system specifications: Master Design System (`DESIGN.md`), Design Principles, Brand Identity & SVG mark, Components Catalog, Design Tokens (`tokens.json`), Motion Spec, Iconography Spec, Content Style Guide & 4-part error formula, WCAG 2.2 AA Accessibility Spec, i18n & RTL Spec, Responsive & PWA UX Spec, WordPress Admin Shadow DOM Integration Spec, Design QA Checklist, Design Critique Log with 100-point rubric scores, Usability Test Plan, and interactive HTML wireframe prototype.
  - Engineering & operations documentation: Development Guide, Coding Standards, Testing Strategy, CI/CD Pipeline, Release Process, Definition of Done, Traceability Matrix, Self-Hosting Guide, Configuration Reference, Operational Runbooks, Backup & Disaster Recovery, Upgrade & Migration Guide, Troubleshooting Manual, Android TWA Packaging Guide, WordPress.org Submission Checklist.
- **Design Tokens & Programmatic Contrast Checker:**
  - Automated WCAG 2.2 AA contrast checker in `@mimic-manager/ui` (`pnpm test:contrast`), validating 31/31 token pairs (100% green).
- **Phase 0 Monorepo Foundations & Spikes:**
  - `@mimic-manager/types` with Zod schemas, error codes, and HMAC signer with cross-language test vectors.
  - `@mimic-manager/ssrf-guard` with DNS pinning and 76 attack vector test suite.
  - `apps/api` with Fastify 5 + NestJS 12 modular monolith, raw body capture, and HMAC authentication guard.
  - `apps/worker` with Sharp 0.35 libvips image processor and signed webhook dispatcher.
  - `connectors/wordpress` with PHP PSR-4 library, HMAC signer, and PHPUnit test suite.
  - Cross-system end-to-end integration test (`e2e/roundtrip.test.ts`).
