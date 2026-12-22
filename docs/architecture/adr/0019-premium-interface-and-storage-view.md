# ADR-0019: Own visual identity on WordPress components, and a storage view

- **Status:** APPROVED (requested by the owner, 2026-12-22)
- **Date:** 2026-12-22
- **Context:** Version 1.0 looks like default WordPress. The owner asked for a premium look with its own fonts and colours, and for additions that make the plugin more useful day to day.
- **Decision:**
  1. Keep WordPress components and no build step (ADR-0017). Style them inside our own pages and dialogs only, through a body class.
  2. Light theme: brand violet `#6052E0` for actions, amber from the logo for folders, neutral surfaces. Text meets WCAG AA.
  3. Inter and JetBrains Mono ship with the plugin (SIL Open Font License). Nothing loads from another server. Scripts they do not cover use the system font.
  4. Icons are inline SVG from Lucide (ISC), replacing the icon font.
  5. New: Storage view, thumbnail grid, pinned folders, direct actions for a selection, search result preview, keyboard shortcuts.
- **Alternatives Considered:** Dark theme (WordPress components do not support one, so dialogs and menus would clash). Google Fonts from a CDN (a privacy problem, and not allowed on WordPress.org).
- **Consequences:** The ZIP grows by about 200 KB. The user's wp-admin colour scheme no longer applies inside the plugin's pages.
- **Verification:** `e2e/plugin.e2e.mjs`, `connectors/wordpress/tests`, and a contrast check of the palette.
