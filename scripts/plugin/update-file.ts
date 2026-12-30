import * as crypto from 'crypto';
import * as fs from 'fs';

export const UPDATE_FILE = 'apps/pwa/public/update.json';
export const SITE_ZIP = 'apps/pwa/public/demo/mimic-manager.zip';
export const sha256 = (data: Buffer) => crypto.createHash('sha256').update(data).digest('hex');

/** The key inside the plugin, which installed copies check releases with. */
function publicKey(): crypto.KeyObject {
  const hex = fs.readFileSync('connectors/wordpress/src/Updates.php', 'utf-8').match(/\$key = '([a-f0-9]{64})'/)?.[1] ?? '';
  return crypto.createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: Buffer.from(hex, 'hex').toString('base64url') }, format: 'jwk' });
}

/** Reads update.json the way installed copies do, and compares it with the ZIP they would download. */
export function verifyUpdate(json: string, zip: Buffer): { version: string; sha256: string } {
  const { release, signature } = JSON.parse(json);
  if (!crypto.verify(null, Buffer.from(release), publicKey(), Buffer.from(signature, 'hex'))) {
    throw new Error('update.json has a wrong signature');
  }
  const data = JSON.parse(release);
  if (data.sha256 !== sha256(zip)) {
    throw new Error('update.json belongs to another ZIP than the one on the website. Run pnpm plugin:release');
  }
  return data;
}
