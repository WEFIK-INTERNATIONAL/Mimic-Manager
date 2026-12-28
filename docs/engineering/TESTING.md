# Testing

**Status:** ACTIVE
**Last-reviewed:** 2026-12-24
**Applies-to-version:** 1.2.0

## WordPress plugin

Plugin tests run inside a real, disposable WordPress. The rc.1 suite used mocks and passed while most features were broken.

```bash
scripts/plugin/test.sh [php|files|site|mobile|check|all]
```

| Group | What it does |
|---|---|
| `php` | PHPUnit through the REST server, permission checks included (`connectors/wordpress/tests`) |
| `files`, `site`, `mobile` | Clicks through every screen in Chrome and fails on any console error (`e2e/plugin.e2e.mjs`) |
| `check` | Official Plugin Check; fails on errors |

Every run also fails when WordPress logs an unexpected PHP warning, notice or deprecation.

The browser groups run with PHP's code cache (opcache) as on a real host, where PHP keeps compiled code for a while instead of looking at each file every time. Until 1.2.0 the tests switched that off, which hid a crash check that ran old code. The `php` group still switches it off, because tests on the command line cannot clear the web server's cache. PHP does not cache files younger than two seconds, so a test about the cache needs older files, such as the plugin `mm-cached` that `test.sh` creates.

| Variable | Use |
|---|---|
| `WP_IMAGE=wordpress:6.4-php8.0-apache` | Another WordPress or PHP version |
| `MULTISITE=1` | A network install |
| `PLUGIN=path/to/unpacked/mimic-manager` | Test a built ZIP instead of the source |
| `SHOTS=folder` | Save screenshots |
| `KEEP=1` | Leave the containers running |

Groups do not depend on each other, so they can run at the same time.

PHPUnit refuses to start unless `MIMIC_ENV=test` is set, because the tests change the site they run on.

## Website

```bash
pnpm --filter @mimic-manager/pwa build
pnpm --filter @mimic-manager/pwa exec next start -p 3417
GPU=1 node e2e/site.e2e.mjs [screenshot folder]   # with the 3D scene
node e2e/site.e2e.mjs [screenshot folder]         # the still version, as on a machine without a graphics card
```

The test runs in Chrome. Look at Firefox and Safari by hand after larger changes.

`SITE_URL` points it at another address, for example the live site. `SKIP_DEMO=1` leaves out the live demo, which needs playground.wordpress.net. `PART=home`, `pages`, `demo` or `phones` runs one part only, so that several can run side by side.

`node e2e/smooth.mjs [width height]` measures how many frames come late in each scene. Run it on a quiet computer with a graphics card: other programs count as well.

After changing the scene in `apps/pwa/src/app/scene.ts`, take its still pictures again with `node e2e/stills.mjs`. After changing one of the two large headlines, make their solid letters again with `python scripts/site/letters.py`. If a letter is missing, the headline falls as HTML instead, and nothing breaks.

## Everything else

```bash
pnpm test                                  # API, worker, shared packages
pnpm vitest run e2e/roundtrip.test.ts      # signed API to worker round trip
pnpm test:contrast                         # design token contrast
```
