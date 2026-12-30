import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';

const ROOT_DIR = process.cwd();
const WP_ORG_DIR = path.join(ROOT_DIR, 'connectors/wordpress/.wordpress-org');
const MARK_SVG_PATH = path.join(ROOT_DIR, 'packages/ui/brand/mark.svg');

async function main() {
  console.log('[plugin:assets] Generating WordPress.org directory assets...');
  fs.mkdirSync(WP_ORG_DIR, { recursive: true });
  fs.mkdirSync(path.join(WP_ORG_DIR, 'blueprints'), { recursive: true });

  const svgBuffer = fs.readFileSync(MARK_SVG_PATH);

  // 0. Flat, single-color, 20x20 viewBox SVG of the "Shifted Stack" mark for WordPress admin menu
  const icon20Svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="20" height="20" fill="currentColor">
  <path fill-rule="evenodd" clip-rule="evenodd" d="M10 2L17.5 5.75L10 9.5L2.5 5.75L10 2ZM10 4.1L14.3 6.25L10 8.4L5.7 6.25L10 4.1Z"/>
  <path d="M2.5 8L10 11.75L17.5 8L17.5 9.8L10 13.55L2.5 9.8V8Z"/>
  <path d="M2.5 12L10 15.75L17.5 12L17.5 13.8L10 17.55L2.5 13.8V12Z"/>
</svg>
`;
  const wpAssetsDir = path.join(ROOT_DIR, 'connectors/wordpress/assets');
  fs.mkdirSync(wpAssetsDir, { recursive: true });
  fs.writeFileSync(path.join(wpAssetsDir, 'icon-20.svg'), icon20Svg, 'utf-8');
  fs.writeFileSync(path.join(ROOT_DIR, 'packages/ui/brand/icon-20.svg'), icon20Svg, 'utf-8');
  console.log('  [✓] Generated flat 20x20 Shifted Stack icon-20.svg');

  // 1. icon.svg
  fs.copyFileSync(MARK_SVG_PATH, path.join(WP_ORG_DIR, 'icon.svg'));
  fs.copyFileSync(MARK_SVG_PATH, path.join(wpAssetsDir, 'icon.svg'));
  console.log('  [✓] Generated icon.svg');

  // 2. icon-128x128.png
  await sharp(svgBuffer)
    .resize(128, 128)
    .png()
    .toFile(path.join(WP_ORG_DIR, 'icon-128x128.png'));
  console.log('  [✓] Generated icon-128x128.png');

  // 3. icon-256x256.png
  await sharp(svgBuffer)
    .resize(256, 256)
    .png()
    .toFile(path.join(WP_ORG_DIR, 'icon-256x256.png'));
  console.log('  [✓] Generated icon-256x256.png');

  // 4. Banners: Dark theme with centered mark, brand title, and tagline
  const createBannerSvg = (width: number, height: number, fontSizeTitle: number, fontSizeSubtitle: number) => `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0a0c10"/>
          <stop offset="50%" stop-color="#141824"/>
          <stop offset="100%" stop-color="#0d1017"/>
        </linearGradient>
        <radialGradient id="accentGlow" cx="20%" cy="50%" r="60%">
          <stop offset="0%" stop-color="#7c6cff" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="#7c6cff" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#bg)"/>
      <rect width="${width}" height="${height}" fill="url(#accentGlow)"/>
      <text x="${width * 0.42}" y="${height * 0.45}" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-weight="800" font-size="${fontSizeTitle}" fill="#ffffff" letter-spacing="-0.5px">Mimic Manager</text>
      <text x="${width * 0.42}" y="${height * 0.65}" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-weight="500" font-size="${fontSizeSubtitle}" fill="#a5aec0">The file manager that keeps your site safe</text>
    </svg>
  `;

  // Banner 772x250
  const banner772Svg = Buffer.from(createBannerSvg(772, 250, 42, 18));
  const markResized772 = await sharp(svgBuffer).resize(160, 160).png().toBuffer();
  await sharp(banner772Svg)
    .composite([{ input: markResized772, top: 45, left: 60 }])
    .png()
    .toFile(path.join(WP_ORG_DIR, 'banner-772x250.png'));
  console.log('  [✓] Generated banner-772x250.png');

  // Banner 1544x500 (Retina)
  const banner1544Svg = Buffer.from(createBannerSvg(1544, 500, 84, 36));
  const markResized1544 = await sharp(svgBuffer).resize(320, 320).png().toBuffer();
  await sharp(banner1544Svg)
    .composite([{ input: markResized1544, top: 90, left: 120 }])
    .png()
    .toFile(path.join(WP_ORG_DIR, 'banner-1544x500.png'));
  console.log('  [✓] Generated banner-1544x500.png');

  // 5. Screenshots are real captures: SHOTS=folder scripts/plugin/test.sh

  // 6. Playground Blueprint (blueprints/blueprint.json)
  const blueprint = {
    $schema: 'https://playground.wordpress.net/blueprint-schema.json',
    landingPage: '/wp-admin/admin.php?page=mimic-manager',
    preferredVersions: {
      php: '8.3',
      wp: 'latest',
    },
    login: true,
    steps: [
      {
        step: 'installPlugin',
        pluginZipFile: {
          resource: 'wordpress.org/plugins',
          slug: 'mimic-manager',
        },
        options: {
          activate: true,
        },
      },
    ],
  };

  fs.writeFileSync(
    path.join(WP_ORG_DIR, 'blueprints/blueprint.json'),
    JSON.stringify(blueprint, null, 2) + '\n',
    'utf-8',
  );
  console.log('  [✓] Generated blueprints/blueprint.json');

  // 7. Validate asset dimensions and formats (J1.4b gate)
  const requiredSpecs: Record<string, { width: number; height: number }> = {
    'icon-128x128.png': { width: 128, height: 128 },
    'icon-256x256.png': { width: 256, height: 256 },
    'banner-772x250.png': { width: 772, height: 250 },
    'banner-1544x500.png': { width: 1544, height: 500 },
  };

  for (const [filename, expected] of Object.entries(requiredSpecs)) {
    const filePath = path.join(WP_ORG_DIR, filename);
    const meta = await sharp(filePath).metadata();
    if (meta.width !== expected.width || meta.height !== expected.height) {
      throw new Error(`Asset ${filename} dimension mismatch: got ${meta.width}x${meta.height}, expected ${expected.width}x${expected.height}`);
    }
  }
  console.log('  [✓] Verified WP.org asset specifications');

  console.log('[✓] All WordPress.org assets successfully generated.');
}

main().catch((err) => {
  console.error('[-] Asset generation failed:', err);
  process.exit(1);
});
