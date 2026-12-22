# Testing

**Status:** ACTIVE
**Last-reviewed:** 2026-12-22
**Applies-to-version:** 1.0.0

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

| Variable | Use |
|---|---|
| `WP_IMAGE=wordpress:6.4-php8.0-apache` | Another WordPress or PHP version |
| `MULTISITE=1` | A network install |
| `PLUGIN=path/to/unpacked/mimic-manager` | Test a built ZIP instead of the source |
| `SHOTS=folder` | Save screenshots |
| `KEEP=1` | Leave the containers running |

Groups do not depend on each other, so they can run at the same time.

PHPUnit refuses to start unless `MIMIC_ENV=test` is set, because the tests change the site they run on.

## Everything else

```bash
pnpm test                                  # API, worker, shared packages
pnpm vitest run e2e/roundtrip.test.ts      # signed API to worker round trip
pnpm test:contrast                         # design token contrast
```
