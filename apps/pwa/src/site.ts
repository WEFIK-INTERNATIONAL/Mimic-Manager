import pkg from '../package.json';

export const VERSION = pkg.version;
export const SITE_URL = 'https://mimic-manager.vercel.app';
export const REPO = 'https://github.com/WEFIK-INTERNATIONAL/Mimic-Manager';
export const DOWNLOAD = `${REPO}/releases/latest/download/mimic-manager.zip`;
export const ORGANIZATION = { '@type': 'Organization', name: 'Wefik', url: 'https://www.wefik.in' };
export const SUMMARY =
  'A free WordPress file manager with password-locked editing, trash, automatic backups, and PHP changes that undo themselves if they break the site.';
