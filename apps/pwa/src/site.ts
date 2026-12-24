import pkg from '../package.json';

export const VERSION = pkg.version;
/** Release date of VERSION. */
export const RELEASED = '2026-12-24';
export const SITE_URL = 'https://mimicmanager.wefik.world';
/** Written by pnpm plugin:build. Also installed by the live demo. */
export const DOWNLOAD = '/demo/mimic-manager.zip';
export const CONTACT = 'https://www.wefik.in/contact';
export const ORGANIZATION = { '@type': 'Organization', name: 'Wefik', url: 'https://www.wefik.in' };
export const SUMMARY =
  'A free WordPress file manager with password-locked editing, trash, automatic backups, and PHP changes that undo themselves if they break the site.';
