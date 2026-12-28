# Search visibility

**Status:** ACTIVE
**Last-reviewed:** 2026-12-24

Nobody can promise a position in Google or in the plugin directory. This is what we target and why.

## Searches and pages

Ahrefs, 2026-12-24. Searches a month worldwide, difficulty from 0 to 100.

| Search | Searches | Difficulty | Page |
|---|---|---|---|
| wp file manager | 1,100 | 29 | none. It means another plugin |
| wordpress file manager | 600 | 48 | `/` |
| wordpress file manager plugin | 250 | 46 | `/` |
| wordpress child theme | 1,600 | 5 | `/guides/wordpress-child-theme` |
| wordpress white screen | 800 | 2 | `/guides/wordpress-critical-error` |
| wordpress critical error | 600 | 1 | `/guides/wordpress-critical-error` |
| wordpress failed to write file to disk | 600 | 0 | `/guides/failed-to-write-file-to-disk` |
| wordpress revisions | 600 | 10 | `/guides/undo-changes-in-wordpress` |
| the link you followed has expired | 400 | 0 | `/guides/link-you-followed-has-expired` |
| wordpress debug log | 400 | 8 | `/guides/wordpress-error-log` |
| wordpress error log | 350 | 2 | `/guides/wordpress-error-log` |
| wordpress increase upload size | 350 | 0 | `/guides/wordpress-upload-limit` |
| how to undo changes in wordpress | 250 | 0 | `/guides/undo-changes-in-wordpress` |
| wordpress restore previous version | 250 | 0 | `/guides/undo-changes-in-wordpress` |
| wordpress stuck in maintenance mode | 250 | 1 | `/guides/wordpress-maintenance-mode` |
| briefly unavailable for scheduled maintenance | 200 | 0 | `/guides/wordpress-maintenance-mode` |
| sorry this file type is not permitted for security reasons | 200 | 0 | `/guides/file-type-not-permitted` |
| wordpress file structure | 200 | 4 | `/guides/wp-content-folder` |
| wordpress file permissions | 200 | 4 | `/guides/wordpress-file-permissions` |
| wp-content folder | 150 | 0 | `/guides/wp-content-folder` |

The first page for "wordpress file manager" belongs to the WordPress.org directory, Reddit and large comparison sites. No text on this website changes that. A listing in the directory and links from other sites can.

## Plugin directory

"File manager" is held by plugins with 10,000 to 1,000,000 installs. "Disk usage" is led by plugins with 1,000 to 9,000, so it is one of our five tags. After the listing is live, installs, reviews and answered support threads matter more than text.

## Adding a guide

First cause the problem on a test WordPress (`KEEP=1 scripts/plugin/test.sh none`) and write down the exact messages and labels. Most pages on the web copy each other here, and some of them are wrong. Say plainly when the plugin cannot help.

Then add the guide to `apps/pwa/src/app/guides/guides.ts` with a group and create its page. The list, sitemap and related links follow. Link to it from one or two older guides. `e2e/site.e2e.mjs` checks titles, descriptions, canonical addresses, structured data and links on every page in the sitemap.

## Repository

The owner wants no public mention of the source repository on the website, in the plugin or in its listing. `e2e/site.e2e.mjs` checks the website.

## Owner steps

1. Add `https://mimicmanager.wefik.world` to Google Search Console and submit `https://mimicmanager.wefik.world/sitemap.xml`.
2. On `https://www.wefik.in/products/mimic-manager`, point the link to `https://mimicmanager.wefik.world`. It still goes to the old Vercel address, which redirects. The page also calls the plugin "AI-powered". It has no AI, so take that out. Add links from wefik.world and sitecheckup.wefik.world, which have none (2026-12-24). No page was in Google's index then. Links matter more than any change to the pages.
3. Submit the plugin to the WordPress.org directory.

The site moved from `mimic-manager.vercel.app` on 2026-12-24. Its pages redirect to the new address (`apps/pwa/next.config.ts`). The address used in links and search data is `SITE_URL` in `apps/pwa/src/site.ts`.

Bing and other IndexNow search engines are told about changes with the key file `apps/pwa/public/5013679349e6fa32f30cd1b290fcd32e.txt`. The key is public by design. After a deployment, send the changed addresses to `https://api.indexnow.org/indexnow`.
