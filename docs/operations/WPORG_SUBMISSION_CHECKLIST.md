# WordPress.org guideline checklist

> **Not possible for this plugin (2026-12-28).** WordPress.org does not accept new file managers. See [SEO.md](SEO.md#plugin-directory). The small plugin for the directory has its own guide: [WPORG_STORAGE_CLEANER.md](WPORG_STORAGE_CLEANER.md).

**Last-reviewed:** 2026-12-22
**Applies-to-version:** 1.2.0

| Guideline | Result | Evidence |
|---|---|---|
| GPL-compatible | Pass | GPL-2.0-or-later; bundled fonts are OFL-1.1 and icons ISC, both compatible and credited in the readme |
| Readable code | Pass | No build step, nothing minified |
| No trialware, ads or locked features | Pass | None in the code |
| No tracking | Pass | No request without an administrator entering an address |
| External services disclosed | Pass | "External services" in `readme.txt` |
| No remote code | Pass | URL import accepts only media library file types; no updater |
| Uses WordPress's own libraries | Pass | `wp-element`, `wp-components`, CodeMirror from core |
| Unique prefixes | Pass | Namespace `Wefik\\MimicManager`, options and hooks `mimic_manager_` |
| Data only where allowed | Pass | Options, post meta, and a folder in uploads |
| Permissions, nonces, escaping | Pass | REST nonce and capability on every route; coding standards run clean |
| Plugin Check | Pass | No errors on the 1.2.0 ZIP, WordPress 7.2 |
| Uninstall | Pass | Keeps data by default; removes all of it when asked (checked on a real install) |
| Contributors are real accounts | **Owner to confirm** | See the submission guide |
