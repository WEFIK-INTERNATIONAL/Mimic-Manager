import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { SITE_ZIP, UPDATE_FILE, sha256, verifyUpdate } from './update-file.ts';

/** Signs the ZIP on the website, so that installed copies accept it as an update. See docs/operations/PLUGIN_UPDATES.md. */
const KEY = process.env.MIMIC_UPDATE_KEY ?? path.join(os.homedir(), '.config/mimic-manager/update-key.pem');
if (!fs.existsSync(KEY)) {
  console.error(`[plugin:release] The secret key is missing: ${KEY}\nWithout it nobody can publish an update. Put your copy back; see docs/operations/PLUGIN_UPDATES.md.`);
  process.exit(1);
}

const readme = fs.readFileSync('connectors/wordpress/readme.txt', 'utf-8');
const field = (name: string) => readme.match(new RegExp(`^${name}: (.+)$`, 'm'))![1].trim();
const inline = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/`(.+?)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
// The last three versions, for the window "View version details".
const changelog = readme.split('== Changelog ==')[1].split('\n== ')[0].split(/^= /m).slice(1, 4).map((entry) => {
  const [title, ...lines] = entry.trim().split('\n');
  return `<h4>${title.replace(/ =$/, '')}</h4><ul>${lines.filter((line) => line.startsWith('* ')).map((line) => `<li>${inline(line.slice(2))}</li>`).join('')}</ul>`;
}).join('');

const zip = fs.readFileSync(SITE_ZIP);
const release = JSON.stringify({
  version: field('Stable tag'),
  requires: field('Requires at least'),
  requires_php: field('Requires PHP'),
  tested: field('Tested up to'),
  sha256: sha256(zip),
  changelog
});
const json = JSON.stringify({ release, signature: crypto.sign(null, Buffer.from(release), fs.readFileSync(KEY)).toString('hex') }, null, 2) + '\n';
// Fails if this key is not the one that installed copies know.
const { version } = verifyUpdate(json, zip);
fs.writeFileSync(UPDATE_FILE, json);
console.log(`[plugin:release] ${UPDATE_FILE}: version ${version}, signed`);
