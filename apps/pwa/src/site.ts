import pkg from '../package.json';

export const VERSION = pkg.version;
/** Release date of VERSION. */
export const RELEASED = '2026-12-24';
/** When the home page last changed. */
export const UPDATED = '2026-12-28';
export const SITE_URL = 'https://mimicmanager.wefik.world';
/** Written by pnpm plugin:build. Also installed by the live demo. */
export const DOWNLOAD = '/demo/mimic-manager.zip';
export const CONTACT = 'https://www.wefik.in/contact';
/** The same @id as on wefik.in, so that search engines see one company. */
export const ORGANIZATION = { '@type': 'Organization', '@id': 'https://www.wefik.in/#organization', name: 'Wefik', url: 'https://www.wefik.in', logo: 'https://www.wefik.in/icon-512.png' };
export const SUMMARY =
  'A free WordPress file manager with password-locked editing, trash, automatic backups, and PHP changes that undo themselves if they break the site.';
