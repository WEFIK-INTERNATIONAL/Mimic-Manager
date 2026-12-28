/** The pictures on the objects of the 3D scene. */
import { WEFIK } from './wefik';

const sheet = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')!] as const;
};

/** One version of the small page. */
function page(typeface: string, title: string, sky: string, sun: string, dark = '#1b1005') {
  // Drawn at 860 by 720. Three quarters of that is as sharp as it is ever shown.
  const [canvas, c] = sheet(645, 540);
  c.scale(0.75, 0.75);
  const box = (color: string, x: number, y: number, w: number, h: number, r = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  box('#fff', 0, 0, 860, 720);
  box('#1b1005', 0, 0, 860, 74);
  [0, 1, 2].forEach((i) => box('#ffb21a', 35 + i * 40, 26, 22, 22, 11));
  if (sky) {
    box(sky, 0, 74, 860, 330);
    c.fillStyle = sun;
    c.beginPath();
    c.arc(620, 404, 190, Math.PI, 0);
    c.fill();
    c.fillStyle = dark;
    c.font = typeface.replace('100px', '104px');
    title.split(' ').forEach((word, i) => c.fillText(word, 56, 210 + i * 98));
    box(dark, 60, 456, 420, 26);
    [[508, 720], [540, 690], [572, 560]].forEach(([y, w]) => box('#cfc6ba', 60, y, w, 16));
    box(dark, 60, 620, 200, 56, 14);
  } else {
    // The message WordPress shows when a site has crashed.
    box('#f1f1f1', 0, 74, 860, 646);
    box('#ccd0d4', 67, 187, 726, 206);
    box('#fff', 70, 190, 720, 200);
    c.fillStyle = '#3c434a';
    c.font = '38px system-ui, sans-serif';
    title.split('|').forEach((line, i) => c.fillText(line, 110, 278 + i * 54));
  }
  return canvas;
}

/** The page as it is now, its earlier versions, and the error in its place. Each is painted when it is needed. */
export const pages = (font: string) => [
  () => page(font, 'Harbour Bakery', '#ffdf9a', '#ee5a08'),
  () => page(font, 'Summer Menu', '#ffc9a3', '#1b1005'),
  () => page(font, 'New Ovens', '#f3e6d3', '#ffb21a'),
  () => page(font, 'Opening Soon', '#1b1005', '#ffb21a', '#fff'),
  () => page(font, 'Hello world!', '#e9e9e9', '#bdbdbd'),
  () => page(font, 'There has been a critical error|on this website.', '', '')
];

/** The maker's mark for the side of a ring, white on black. */
export function stamp() {
  const [canvas, c] = sheet(512, 192);
  c.fillStyle = '#000';
  c.fillRect(0, 0, 512, 192);
  c.fillStyle = '#fff';
  for (const { path, x, y, scale } of [WEFIK.mark, WEFIK.word]) {
    // In the middle, with a little room around it.
    c.setTransform(1.7 * scale, 0, 0, 1.7 * scale, 20 + 1.7 * x, 11 + 1.7 * y);
    c.fill(new Path2D(path));
  }
  return canvas;
}
