import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { SITE_ZIP } from './update-file.ts';

/** Checks what is inside the ZIP that the website offers. */
const ZIP = path.join(process.cwd(), SITE_ZIP);
const read = (entry: string) => execFileSync('unzip', ['-p', ZIP, `mimic-manager/${entry}`], { encoding: 'utf-8', maxBuffer: 1 << 26 });
const entries = execFileSync('unzip', ['-Z1', ZIP], { encoding: 'utf-8' }).trim().split('\n');
const version = JSON.parse(fs.readFileSync('package.json', 'utf-8')).version;
const problems: string[] = [];
const check = (ok: boolean, message: string) => ok || problems.push(message);

const allowed = /^mimic-manager\/((mimic-manager|uninstall)\.php|readme\.txt|includes\/Brand\.php|src\/[\w/]+\.php|assets\/(js|css)\/\w+\.(js|css)|assets\/icon(-20)?\.svg|assets\/fonts\/([\w-]+\.woff2|OFL\.txt)|languages\/mimic-manager\.pot)$/;
entries.forEach((entry) => check(allowed.test(entry), `unexpected file: ${entry}`));
for (const file of ['mimic-manager.php', 'uninstall.php', 'readme.txt', 'src/Plugin.php', 'assets/js/files.js', 'languages/mimic-manager.pot']) {
  check(entries.includes(`mimic-manager/${file}`), `missing file: ${file}`);
}
for (const entry of entries.filter((e) => e.endsWith('.php'))) {
  check(/defined\( ?'(ABSPATH|WP_UNINSTALL_PLUGIN)' ?\) \|\| exit;/.test(read(entry.replace('mimic-manager/', ''))), `no direct-access guard: ${entry}`);
}
const main = read('mimic-manager.php');
const readme = read('readme.txt');
check(main.includes(`* Version: ${version}\n`), 'plugin header version differs from package.json');
check(readme.includes(`Stable tag: ${version}\n`), 'readme stable tag differs from package.json');
check(readme.includes(`= ${version} =`), 'readme has no changelog entry for this version');
for (const field of ['Requires at least', 'Requires PHP']) {
  const value = (text: string) => text.match(new RegExp(`${field}: (.+)`))?.[1];
  check(value(main) === value(readme), `"${field}" differs between plugin header and readme`);
}
check((readme.match(/^Tags: (.+)$/m)?.[1].split(',').length ?? 0) <= 5, 'more than 5 tags');
check((readme.split('\n\n')[1]?.trim().length ?? 999) <= 150, 'short description is longer than 150 characters');

if (problems.length) {
  console.error(`[plugin:verify-zip] FAILED\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`[plugin:verify-zip] OK: ${entries.length} files, version ${version}, ${(fs.statSync(ZIP).size / 1024).toFixed(1)} KB`);
