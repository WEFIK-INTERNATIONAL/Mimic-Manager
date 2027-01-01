# Search visibility

**Status:** ACTIVE
**Last-reviewed:** 2026-12-28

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

`/guides/wordpress-disk-space-full` and `/guides/restore-deleted-wordpress-files` (2026-12-28) answer questions that the site could not answer before. How often people search for them was not looked up.

The first page for "wordpress file manager" belongs to the WordPress.org directory, Reddit and large comparison sites. No text on this website changes that, and a listing is not possible (see below). Links from other sites and tests by others can.

## AI tools

Most crawlers of AI tools do not run scripts, so every fact has to be in the HTML. It is: they get the same text as visitors, and `robots.txt` lets all of them in.

`/llms.txt` is a summary in Markdown. It is built from the same facts as the pages (`apps/pwa/src/app/facts.ts`, `guides/guides.ts` and `apps/pwa/src/site.ts`), so it cannot go out of date. Lighthouse checks for it in its category Agentic Browsing. Do not expect it to change a position.

To find out what is missing, give an AI only the text of our pages and let it answer what people ask before they install a file manager. On 2026-12-28 it could not say how the plugin compares with FTP, whether it slows a site down, how large a file may be, or what to do when the hosting is full. These answers were added. Still open, and not for us to write: reviews by others.

What AI tools recommend depends mostly on what other websites say. Links, tests and reviews matter here as well.

## Plugin directory

**Do not submit this plugin to WordPress.org.** The directory does not accept new plugins that can insert or run code, and it names PHP editors and file managers as examples. It names no exception for a password, for administrators or for an automatic undo. Source: [Plugin Developer FAQ](https://developer.wordpress.org/plugins/wordpress-org/plugin-developer-faq/), "Are there plugins you don’t accept?", last changed 2026-11-10, read on 2026-12-28. The file managers in the directory are older than this rule.

The upload form says the same under "Not accepted plugins" (read on 2027-01-01), and also refuses plugins that load code from elsewhere, such as our own updates.

Instead there is a small plugin for the directory, Wefik Storage Cleaner: [WPORG_STORAGE_CLEANER.md](WPORG_STORAGE_CLEANER.md).

## Adding a guide

First cause the problem on a test WordPress (`KEEP=1 scripts/plugin/test.sh none`) and write down the exact messages and labels. Most pages on the web copy each other here, and some of them are wrong. Say plainly when the plugin cannot help.

Then add the guide to `apps/pwa/src/app/guides/guides.ts` with a group and create its page. The list, sitemap and related links follow. Link to it from one or two older guides. `e2e/site.e2e.mjs` checks titles, descriptions, canonical addresses, structured data and links on every page in the sitemap.

## Repository

The owner wants no public mention of the source repository on the website, in the plugin or in its listing. `e2e/site.e2e.mjs` checks the website.

## Owner steps

1. Add `https://mimicmanager.wefik.world` to Google Search Console and submit `https://mimicmanager.wefik.world/sitemap.xml`. Right after that it can say "Couldn’t fetch" although the file is fine. Google has not read it yet then. “Test live URL” shows whether it can.
2. Add the site to Bing Webmaster Tools. It can import it from Search Console. Copilot and other tools use Bing.
3. On `https://www.wefik.in/products/mimic-manager`, point the link to `https://mimicmanager.wefik.world`. It still goes to the old Vercel address, which redirects. The page also calls the plugin "AI-powered". It has no AI, so take that out. Add links from wefik.world and sitecheckup.wefik.world, which have none (2026-12-24). No page was in Google's index then. Links matter more than any change to the pages.
4. Get links and honest tests from others. The plugin directory is not possible for this plugin.

The site moved from `mimic-manager.vercel.app` on 2026-12-24. Its pages redirect to the new address (`apps/pwa/next.config.ts`). The address used in links and search data is `SITE_URL` in `apps/pwa/src/site.ts`.

Bing and other IndexNow search engines are told about changes with the key file `apps/pwa/public/5013679349e6fa32f30cd1b290fcd32e.txt`. The key is public by design. After a deployment, send the changed addresses to `https://api.indexnow.org/indexnow`.
