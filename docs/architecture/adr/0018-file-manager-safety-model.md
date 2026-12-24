# ADR-0018: File manager safety model

- **Status:** APPROVED (delegated by the owner's full-ownership request of 2026-12-22)
- **Date:** 2026-12-22
- **Context:** Findings A-01 to A-08 and A-21 to A-28.
- **Decision:**
  1. **Who:** `manage_options`; on multisite `manage_network_options`, because `wp-content` is shared.
  2. **Unlock:** every write needs a server-side unlock, granted by password, bound to one user and one login session, expiring after 15 minutes. Five wrong passwords block attempts for 15 minutes. `DISALLOW_FILE_EDIT` and `DISALLOW_FILE_MODS` keep it read-only.
  3. **Where:** `wp-content` only. Parents are resolved with `realpath`; links are never followed out or recursed into.
  4. **Protected files** (dotfiles, `wp-config*`, SQL dumps, keys) can be seen and trashed, never read, created, renamed, copied or downloaded.
  5. **Locked items:** core folders, active plugins and themes, and this plugin cannot be moved, renamed or trashed.
  6. **Undo:** deletes go to a trash; every overwrite is backed up first. Both live in an uploads folder with a random name and deny rules.
  7. **Crash guard:** after saving PHP that the site loads, the plugin requests the front end and admin using WordPress's own scrape check. If that edit broke them, the previous version is put back. Since 1.2.0 it first drops the compiled code PHP keeps in memory, so that the check runs what is on disk. Everything in one request is one change: it is checked once, and all of it is taken back or none.
- **Alternatives Considered:** Unlocking per site (A-03). Running `php -l` (A-27).
- **Consequences:** Application-password requests cannot unlock, since they have no session. If a host blocks loopback requests, saves succeed but are reported as unverified.
- **Verification:** `connectors/wordpress/tests/FilesTest.php`, `e2e/plugin.e2e.mjs`.
