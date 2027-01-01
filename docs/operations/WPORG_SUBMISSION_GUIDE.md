# Submitting to WordPress.org

> **Not possible for this plugin (2026-12-28).** WordPress.org does not accept new file managers. See [SEO.md](SEO.md#plugin-directory). The small plugin for the directory has its own guide: [WPORG_STORAGE_CLEANER.md](WPORG_STORAGE_CLEANER.md).

**Status:** NOT POSSIBLE
**Last-reviewed:** 2026-12-22
**Applies-to-version:** 1.2.0

## Before you submit

- [ ] **Address.** WordPress.org makes the plugin's address from its name and never changes it after approval. It must be `mimic-manager`; if the confirmation email says something else, reply to it at once.
- [ ] **Name, after approval only.** The title counts most in the directory search. Once the address is fixed, release an update named “Mimic Manager – File Manager with Undo & Backups” in both `mimic-manager.php` and `readme.txt`. Doing this earlier would produce a long address that does not match the text domain.
- [ ] **Contributors.** `readme.txt` lists only `wefik`. That profile exists on WordPress.org, but only you can confirm it is yours. Submit from that account.
- [ ] Two-factor authentication is on for that account.
- [ ] `security@wefik.in` and `support@wefik.in` receive mail.

The slug `mimic-manager` was free on 2026-12-22.

## Submit

1. Build: `pnpm plugin:build && pnpm plugin:verify-zip`
2. Sign in at WordPress.org and open <https://wordpress.org/plugins/developers/add/>.
3. Upload `dist/mimic-manager.zip`.
4. Answer the reviewers' email. Reviews are done by people and often ask for changes.

## After approval

You receive a Subversion repository. Put the unpacked ZIP in `trunk/` and in `tags/1.2.0/`, and the contents of `connectors/wordpress/.wordpress-org/` in `assets/`.

## Answers reviewers may need

**Does it contact other servers?** Only when an administrator imports a file or page by address. This is described under "External services" in the readme.

**Why direct file access instead of `WP_Filesystem()` credentials?** Operations use the `WP_Filesystem_Direct` class. A few calls have no equivalent there: appending upload pieces, streaming downloads and ZIP entries, and moving folders between disks. Each has a comment saying why.

**Where does it write?** Trash, backups and temporary files go to a randomly named folder in uploads. Everything else is a change the administrator asked for, inside `wp-content`. The plugin refuses to change its own files.

**Who can use it?** `manage_options`, or `manage_network_options` on multisite. Every change also needs the password unlock. `DISALLOW_FILE_EDIT` and `DISALLOW_FILE_MODS` make it read-only.

**Is the code readable?** Yes. There is no build step and nothing is minified or bundled.
