<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/logo-light.svg">
    <img alt="Mimic Manager Logo" src=".github/assets/logo-dark.svg" width="400">
  </picture>
</p>

<p align="center">
  <strong>A WordPress file manager that keeps your site safe.</strong><br>
  Created by & A <a href="https://www.wefik.in">Wefik</a> product
</p>

Mimic Manager lets WordPress administrators manage files without the usual risk. Editing is locked behind a password, deleted files go to a trash, every overwrite is backed up, and a PHP change that breaks the site is undone automatically. It also converts images to WebP, trims front-end bloat, fills SEO gaps and rebuilds pages as blocks.

**[Try it in your browser](https://mimic-manager.vercel.app/#demo)**, with nothing to install.

![The file manager](connectors/wordpress/.wordpress-org/screenshot-1.png)

## What is in this repository

| Part | State | What it is |
|---|---|---|
| [`connectors/wordpress`](connectors/wordpress) | **1.1.1, stable** | The WordPress plugin. Works on its own, on your server, with no account. |
| [`apps/api`](apps/api), [`apps/worker`](apps/worker) | Preview | NestJS API and image worker. Sites and jobs are kept in memory and are lost on restart. |
| [`apps/pwa`](apps/pwa) | Live | The website at [mimic-manager.vercel.app](https://mimic-manager.vercel.app), with a live demo of the plugin. The unpublished dashboard prototype is in `src/dashboard`. |
| [`packages`](packages) | Preview | Shared TypeScript libraries: SSRF guard, HMAC signing, block compiler, design tokens. |

The plugin does not use the API or the dashboard. See [ADR-0017](docs/architecture/adr/0017-plugin-1-0-local-only-scope.md) for why.

## Install the plugin

1. Download `mimic-manager.zip` from the [latest release](https://github.com/WEFIK-INTERNATIONAL/Mimic-Manager/releases/latest), or build it as shown below.
2. In WordPress, go to **Plugins > Add New Plugin > Upload Plugin** and choose the file.
3. Activate it and open **Mimic Manager** in the admin menu.

It needs WordPress 6.4 or newer and PHP 8.0 or newer. The [plugin readme](connectors/wordpress/readme.txt) lists every feature and answers common questions.

## Work on the plugin

You need Node 22, pnpm, PHP 8, Composer, Docker, WP-CLI and Chrome.

```bash
pnpm install
composer --working-dir=connectors/wordpress install

pnpm test:plugin          # everything, on a disposable WordPress in Docker
pnpm test:php             # PHP tests only
scripts/plugin/test.sh files   # browser tests of the file manager
pnpm lint:php             # WordPress coding standards and PHP 8.0+ compatibility
pnpm plugin:build && pnpm plugin:verify-zip   # dist/mimic-manager.zip
```

The plugin has no build step: what you see in `src/` and `assets/` is what ships. [How it is tested](docs/engineering/TESTING.md) explains other WordPress versions, multisite and testing a built ZIP.

`pnpm test` runs the TypeScript tests of the other parts.

## Security

The [file manager safety model](docs/architecture/adr/0018-file-manager-safety-model.md) says what is protected and how. Please report problems privately, as described in [SECURITY.md](SECURITY.md).

## Documentation

Start at the [documentation index](docs/00-index.md). Useful entry points are the [1.0.0 audit](docs/project/AUDIT_1_0_0.md), the [known gaps](docs/project/KNOWN_GAPS.md) and the [WordPress.org submission guide](docs/operations/WPORG_SUBMISSION_GUIDE.md).

## License

The plugin is [GPL-2.0-or-later](LICENSE-PLUGIN). Everything else is [AGPL-3.0](LICENSE). Copyright (c) 2026 Wefik.
