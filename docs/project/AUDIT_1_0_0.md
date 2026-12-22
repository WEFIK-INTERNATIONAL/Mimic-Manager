# Plugin Audit before 1.0.0

**Status:** ACTIVE
**Last-reviewed:** 2026-12-22
**Applies-to:** `connectors/wordpress` at commit `2ab41c5` (1.0.0-rc.1)
**Method:** every PHP/JS file in the plugin was read, then the plugin was activated on WordPress 7.2 / PHP 8.3 and its REST routes were called directly. "Confirmed" means observed on that install. "Code" means established by reading.

All 46 PHPUnit tests and the whole TypeScript suite passed at this commit, so none of the defects below were covered by a test.

## Critical

| # | Finding | Evidence |
|---|---|---|
| A-01 | "Read-only mode" did not apply to create, rename, delete, restore or chmod. | Confirmed (create, rename, delete) |
| A-02 | `files/restore-backup` accepted any absolute path as the backup source. It copied `wp-config.php` into a readable file and exposed the database password. | Confirmed |
| A-03 | The 15-minute unlock never expired on the server: it set a permanent site-wide option for every administrator. | Code |
| A-04 | `settings` could turn write mode on without a password. | Confirmed |
| A-05 | `files/create` could create `.htaccess`, and rename could turn any file into a protected name. | Confirmed (create) |
| A-06 | Front-end `<img>` tags were rewritten to `.avif`/`.webp` URLs without checking the files exist. The AVIF files never exist, so browsers that support AVIF show broken images. | Confirmed (markup) |
| A-07 | `plugins`, `themes`, `uploads` and `wp-content` itself could be renamed or trashed. | Confirmed (`themes`) |
| A-08 | Trash and backups lived in predictable public folders with no access rules of their own. | Confirmed |

## Features that did not exist or did nothing

| # | Finding | Evidence |
|---|---|---|
| A-09 | Speed screen was a static sentence. `FixEngine` was never called. | Confirmed |
| A-10 | SEO screen was a static sentence. `MetaSync` and `SchemaFilter` were never called. | Confirmed |
| A-11 | Pairing invented a random code when the backend was unreachable and reported success. After a real pairing, nothing used the stored secret. | Confirmed / Code |
| A-12 | No upload of any kind behind the Upload button. | Code |
| A-13 | Copy and Cut filled a clipboard that nothing could paste. | Code |
| A-14 | "Search usages" and "Reveal in tree" only showed a message. | Code |
| A-15 | Quality, preset and format in the image wizard were ignored by the server. | Code |
| A-16 | "Restore original" reported success without doing anything. | Code |
| A-17 | Media list stopped at 50 images. Thumbnails were never converted. | Code |
| A-18 | The activation routine was never registered. | Confirmed |
| A-19 | The replicator "fidelity score" was the constant 88. Its preview CSS was a comment. | Code |
| A-20 | The GitHub updater was gated on an option no screen could set, and pointed at a different repository. | Code |

## Reliability, security and standards

| # | Finding | Evidence |
|---|---|---|
| A-21 | Emptying the trash silently left non-empty folders behind. | Confirmed |
| A-22 | `photo.png` and `photo.jpg` both converted to `photo.webp`, overwriting each other. | Confirmed |
| A-23 | Jail check compared path prefixes without a separator, so `/wp-content-old` counted as inside `/wp-content`. | Code |
| A-24 | Paths were URL-decoded repeatedly, so a file with `%` in its name could not be opened. | Code |
| A-25 | Deleting a symlink moved its target instead of the link. | Code |
| A-26 | The SSRF check resolved DNS separately from the request and did not re-check redirects. | Code |
| A-27 | PHP linting ran `PHP_BINARY`, which is `php-fpm` or empty on many hosts. | Code |
| A-28 | On multisite, any single-site administrator could edit files shared by the whole network. | Code |
| A-29 | Replicated drafts hot-linked images from `placehold.co`, an undisclosed external service. | Code |
| A-30 | "Missing image dimensions" stamped 800x600 on every image, distorting layouts. | Code |
| A-31 | Downloads used the public URL, so PHP files executed instead of downloading. | Code |
| A-32 | Uninstall skipped several options and every stored file. | Code |
| A-33 | State changes re-rendered the whole app with `innerHTML`, losing focus, scroll and typed text. | Code |
| A-34 | Menu entries redirected to hash routes with permanent (301) redirects. | Code |
| A-35 | Interface strings in JavaScript were not translatable. | Code |
| A-36 | The five WordPress.org "screenshots" were drawn placeholder boxes, not the product. | Confirmed |

## Resolution

All 36 findings are resolved in 1.0.0, by a fix or by removing the feature (A-11, A-20). Tests name the finding they cover.

## Security review of the rebuilt plugin

An independent review of the new code on 2026-12-22 found nine more problems. All were fixed before release and have tests, except where noted.

| # | Severity | Finding | Fix |
|---|---|---|---|
| R-1 | High | Copy, trash, rename and restore in sequence turned `b.sql.gz` into the readable `b.sql-2.gz` | Any suffix after a protected extension stays protected |
| R-2 | Medium | Parallel requests bypassed the password attempt limit | One attempt at a time, using a database lock |
| R-3 | Low | Some cloud-internal and reserved addresses counted as public | Added to the refused ranges |
| R-4 | High | ZIP extraction failed on PHP 8.0 and 8.1 | Uses a function that exists there; the suite runs on PHP 8.0 |
| R-5 | High | On multisite, one site's administrator could shorten the shared trash | File settings are stored once per network |
| R-6 | Medium | On multisite, code active on other sites was not locked | Active code is read from every site |
| R-7 | Medium | Moving, copying or restoring broken PHP into a loaded folder was not guarded | Guard covers both ends of every operation |
| R-8 | Medium | A cached front page hid errors in wp-admin | Both addresses are always checked |
| R-9 | Medium | Links were lost when a folder moved between disks | Links are recreated (copy routine tested; not tested with a second disk) |
