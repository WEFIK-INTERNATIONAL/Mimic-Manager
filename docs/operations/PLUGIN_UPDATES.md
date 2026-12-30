# Updates of the plugin

**Status:** ACTIVE
**Last-reviewed:** 2026-12-28

Installed copies ask `https://mimicmanager.wefik.world/update.json` for the newest version. The file is signed. The reasons are in [ADR-0023](../architecture/adr/0023-signed-updates-from-our-website.md).

## Publish a new version

1. Raise `version` in `package.json`. Write the changes under `= x.y.z =` in `connectors/wordpress/readme.txt`, and set `RELEASED` in `apps/pwa/src/site.ts`.
2. `pnpm plugin:release` builds the ZIP and signs it. It needs the secret key.
3. `pnpm version:check && scripts/plugin/test.sh && RELEASE=1 scripts/plugin/test.sh update`. The last one updates a test WordPress with exactly the files that will be on the website.
4. Commit and push. As soon as the website is deployed, WordPress offers the version everywhere, usually within 12 hours.

There is no way back to an older version. If a release is bad, publish a newer one.

## The secret key

It is one small file: `~/.config/mimic-manager/update-key.pem` on the computer that makes releases. It is not in the repository, not on the website and not in the pipeline. `MIMIC_UPDATE_KEY` can name another place.

- **Keep a copy** in a safe place that does not depend on this computer, such as a password manager or a USB stick in a drawer.
- **Never** send it by email or chat, and never put it into the repository.
- **Lost?** Installed copies refuse everything that this key has not signed. Make a new key, put its public half into `$key` in `connectors/wordpress/src/Updates.php`, release, and ask all users to upload the new ZIP once.
- **Stolen?** Do the same at once. A thief also needs the website to do harm, so change those passwords first.

Make a new key and show its public half:

```bash
openssl genpkey -algorithm ed25519 -out ~/.config/mimic-manager/update-key.pem && chmod 600 ~/.config/mimic-manager/update-key.pem
```

```bash
node -p "Buffer.from(require('crypto').createPublicKey(require('fs').readFileSync(require('os').homedir()+'/.config/mimic-manager/update-key.pem')).export({format:'jwk'}).x,'base64url').toString('hex')"
```
