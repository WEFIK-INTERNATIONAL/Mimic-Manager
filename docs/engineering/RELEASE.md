# Releasing the WordPress plugin

**Status:** ACTIVE
**Last-reviewed:** 2026-12-22
**Applies-to-version:** 1.0.0

1. Set the version in `package.json` and run `pnpm version:sync`.
2. Add the version to `CHANGELOG.md` and to the changelog in `connectors/wordpress/readme.txt`.
3. When WordPress has a new major version, test with it and update `Tested up to`.
4. Run `pnpm plugin:pot`, `pnpm lint:php`, `pnpm plugin:build` and `pnpm plugin:verify-zip`.
5. Unpack the ZIP and run `PLUGIN=<folder> scripts/plugin/test.sh`. Repeat with `WP_IMAGE=wordpress:6.4-php8.0-apache` and with `MULTISITE=1`.
6. Commit, then push a tag such as `v1.0.0`. The release workflow repeats the checks and publishes the ZIP.
7. Publish on WordPress.org as described in [the submission guide](../operations/WPORG_SUBMISSION_GUIDE.md).

Versions follow [Semantic Versioning](https://semver.org/).
