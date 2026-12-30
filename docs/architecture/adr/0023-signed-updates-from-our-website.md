# ADR-0023: Signed updates from our own website

- **Status:** APPROVED (requested by the owner on 2026-12-28)
- **Date:** 2026-12-28
- **Context:** WordPress.org does not accept new file managers ([SEO.md](../../operations/SEO.md#plugin-directory)). Without the directory, people who install the ZIP get no updates, not even security fixes. The plugin also had no `Update URI`, so WordPress could have offered a plugin of the same name in the directory as its update.
- **Decision:**
  1. WordPress does the asking, showing and installing. The header `Update URI` and the hook `update_plugins_mimicmanager.wefik.world` tell it the newest version. `plugins_api` fills the details window. No screen, schedule or cache of our own.
  2. `update.json` and the ZIP are static files of the website. `update.json` holds the release as text and an Ed25519 signature of that text. The secret key is only on the release computer; the public key is in the plugin.
  3. Before installing, the plugin asks for `update.json` again, downloads the ZIP itself, and hands it over only if its SHA-256 is the signed one. This also covers the minutes during a deployment when old and new files are mixed.
  4. The address of the ZIP is fixed in the plugin.
  5. On by default, because a file manager without security fixes is a risk. A setting switches it off, for the whole network at once.
  6. The request names neither the site nor its versions. WordPress' own user agent would name the site.
- **Alternatives considered:**
  - *Only HTTPS, as most vendors do:* whoever takes over the domain, the hosting or the repository, or buys the domain after it lapses, could run code on every site.
  - *Off until somebody agrees ([ADR-0015](0015-two-channel-plugin-update-architecture.md)):* most copies would stay without security fixes. WordPress asks for updates of every plugin without a question too.
  - *GitHub releases:* the owner does not want the repository to be mentioned.
  - *A ready-made update library:* more code than this needs, and none of the usual ones checks a signature.
- **Consequences:**
  - The key has to be kept safe and copied. If it is lost, users have to upload one version by hand ([PLUGIN_UPDATES.md](../../operations/PLUGIN_UPDATES.md)).
  - Copies of 1.2.0 and older need that upload once as well.
  - "No contact with other servers" is no longer true and was replaced everywhere.
  - Somebody who controls the website can still withhold updates or repeat an old release. WordPress does not install a version that is not newer.
- **Verification:** `connectors/wordpress/tests/UpdatesTest.php`, `scripts/plugin/test.sh update` with a real browser on WordPress 7.2 and 6.4.1, `pnpm version:check`, and `e2e/site.e2e.mjs`, which checks what the website serves with the key in the plugin.
