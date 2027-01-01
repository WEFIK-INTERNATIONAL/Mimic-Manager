import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { SITE_ZIP, sha256 } from './update-file.ts';
import { syncAllVersions } from './version-sync.ts';

/** Builds the ZIP that the website offers: for download, in the live demo and as an update. To publish it as an update, run pnpm plugin:release. */
const ROOT = process.cwd();
const PLUGIN = path.join(ROOT, 'connectors/wordpress');
const STAGE = path.join(ROOT, 'tmp/plugin-build/mimic-manager');
const ZIP = path.join(ROOT, SITE_ZIP);

// Everything that ships. Anything not listed here stays out.
const SHIP = ['mimic-manager.php', 'uninstall.php', 'readme.txt', 'includes', 'src', 'assets', 'languages'];

syncAllVersions();
fs.rmSync(path.dirname(STAGE), { recursive: true, force: true });
fs.mkdirSync(STAGE, { recursive: true });
for (const item of SHIP) {
  fs.cpSync(path.join(PLUGIN, item), path.join(STAGE, item), { recursive: true });
}

// Fixed order, dates and modes make the ZIP identical for identical sources.
const files: string[] = [];
const epoch = new Date('2026-01-01T00:00:00Z');
const walk = (dir: string) => {
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    const isDir = fs.statSync(full).isDirectory();
    if (isDir) walk(full);
    else files.push(path.relative(path.dirname(STAGE), full));
    fs.chmodSync(full, isDir ? 0o755 : 0o644);
    fs.utimesSync(full, epoch, epoch);
  }
};
walk(STAGE);
fs.rmSync(ZIP, { force: true });
execFileSync('zip', ['-X', '-q', '-D', ZIP, ...files], { cwd: path.dirname(STAGE), env: { ...process.env, TZ: 'UTC' } });
fs.rmSync(path.dirname(STAGE), { recursive: true, force: true });

console.log(`[plugin:build] ${SITE_ZIP}: ${files.length} files, ${(fs.statSync(ZIP).size / 1024).toFixed(1)} KB, sha256 ${sha256(fs.readFileSync(ZIP))}`);
