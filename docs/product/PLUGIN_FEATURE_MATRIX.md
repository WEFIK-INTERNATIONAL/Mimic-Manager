# Plugin feature matrix

**Last-reviewed:** 2026-12-24
**Applies-to-version:** 1.2.0

Every row was exercised on a real WordPress install. "Browser" means `e2e/plugin.e2e.mjs`; "PHP" means `connectors/wordpress/tests`.

| Feature | Tested by |
|---|---|
| Password unlock, per session, attempt limit | Browser, PHP |
| Browse, sort, open, address follows folder | Browser |
| Upload in pieces, keep both, replace | Browser |
| Download file | Browser |
| Create, rename, duplicate, permissions, details | Browser, PHP |
| Move, copy, cut, paste | Browser, PHP |
| Trash, undo, restore, delete for good, expiry | Browser, PHP |
| Edit, syntax check, conflict check, backups, compare, restore | Browser, PHP |
| Restore earlier versions of files that are not text, from their details | Browser, PHP |
| Undo changes that crash the site or wp-admin | Browser, PHP |
| The same while PHP keeps compiled code in memory: edit, replace, trash, rename, move, files and folders | Browser |
| ZIP create and extract, unsafe archives refused | Browser, PHP |
| Search names and contents | Browser, PHP |
| Storage view | Browser, PHP |
| Thumbnails, pinned folders, shortcuts | Browser |
| Search result preview | Browser |
| Import from URL | Manual check with a live address, 2026-12-22 |
| WebP convert, deliver, remove; alt text | Browser, PHP |
| WebP copy of a replaced image is not used | PHP |
| Speed switches with measurement and undo | Browser, PHP |
| SEO titles and descriptions without an SEO plugin | Browser, PHP |
| Yoast SEO, Rank Math, SEOPress | Manual check with each plugin, 2026-12-22 |
| UI Replicator from HTML, blocks valid in the editor | Browser, PHP |
| UI Replicator from an address | Manual check with a live address, 2026-12-22 |
| Multisite permissions and shared settings | PHP (`MULTISITE=1`) |
| Upgrade from rc.1 | PHP |
| Uninstall | Manual check, 2026-12-22 |
