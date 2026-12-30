# ADR-0017: WordPress plugin 1.0 is local-only and uses the native admin UI

- **Status:** APPROVED (delegated by the owner's full-ownership request of 2026-12-22)
- **Date:** 2026-12-22
- **Context:** `docs/project/AUDIT_1_0_0.md` shows pairing, the GitHub updater and two whole screens did nothing. The backend keeps sites and jobs in memory only, so there is nothing durable to pair with.
- **Decision:**
  1. File management is the core product. Images, Speed, SEO and UI Replicator stay and are made real.
  2. Pairing, HMAC signing and the GitHub updater are removed from the plugin. The backend, PWA and TypeScript HMAC code stay in the repository.
  3. One ZIP is built, for WordPress.org and GitHub alike. No Composer packages ship.
  4. The UI uses the components bundled with WordPress (`wp-element`, `wp-components`, CodeMirror) with no build step. Each screen is a normal admin page.
- **Supersedes:** ADR-0005, ADR-0006, ADR-0007, ADR-0008, ADR-0011, ADR-0012, ADR-0015 for the plugin.
- **Alternatives Considered:** Finishing pairing (rejected: needs a persistent backend first). Keeping the dark full-bleed shell (rejected: it fought wp-admin layout, colour schemes and accessibility).
- **Consequences:** The plugin contacts another server only when an administrator imports a URL. (Since 1.3.0 it also asks our website for new versions: [ADR-0023](0023-signed-updates-from-our-website.md).) Sites paired with rc.1 lose a connection that had no effect.
- **Verification:** `connectors/wordpress/tests` and `e2e/plugin.e2e.mjs` run against a real WordPress install.
