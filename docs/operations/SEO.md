# Search visibility

**Status:** ACTIVE
**Last-reviewed:** 2026-12-24

Nobody can promise a position in Google or in the plugin directory. This is what we target and why.

## Searches and pages

Ahrefs, 2026-12-22. Searches a month worldwide, difficulty for the US from 0 to 100.

| Search | Searches | Difficulty | Page |
|---|---|---|---|
| wordpress white screen of death | 800 | 2 | `/guides/wordpress-critical-error` |
| there has been a critical error on this website | 700 | 0 | `/guides/wordpress-critical-error` |
| wordpress file manager | 600 | 48 | `/` |
| upload_max_filesize wordpress | 200 | 9 | `/guides/wordpress-upload-limit` |
| wordpress maximum upload file size | 200 | 2 | `/guides/wordpress-upload-limit` |
| wordpress file permissions | 200 | 4 | `/guides/wordpress-file-permissions` |
| wp-content folder | 150 | 0 | `/guides/wp-content-folder` |
| wordpress undo changes | 70 | 0 | `/guides/edit-wordpress-files` |
| wordpress theme file editor | 50 | 0 | `/guides/edit-wordpress-files` |

## Plugin directory

"File manager" is held by plugins with 10,000 to 1,000,000 installs. "Disk usage" is led by plugins with 1,000 to 9,000, so it is one of our five tags. After the listing is live, installs, reviews and answered support threads matter more than text.

## Adding a guide

Add it to `apps/pwa/src/app/guides/guides.ts` and create its page. The list, sitemap and related links follow. `e2e/site.e2e.mjs` checks titles, descriptions, canonical addresses, structured data and links on every page in the sitemap.

## Repository

The owner wants no public mention of the source repository on the website, in the plugin or in its listing. `e2e/site.e2e.mjs` checks the website.

## Owner steps

1. Add `https://mimicmanager.wefik.world` to Google Search Console and submit `https://mimicmanager.wefik.world/sitemap.xml`.
2. Link to the website from wefik.in and wefik.world.

The site moved from `mimic-manager.vercel.app` on 2026-12-24. Its pages redirect to the new address (`apps/pwa/next.config.ts`). The address used in links and search data is `SITE_URL` in `apps/pwa/src/site.ts`.

Bing and other IndexNow search engines are told about changes with the key file `apps/pwa/public/5013679349e6fa32f30cd1b290fcd32e.txt`. The key is public by design.
