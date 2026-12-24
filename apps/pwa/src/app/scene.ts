/**
 * The logo as a real object: three gold frames around a glass cube that holds a small web page.
 * Everything on screen follows from the numbers in Pose, so any moment can be drawn again, forwards or backwards.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { lerp, smooth } from './motion';

export interface Pose {
  /** Where the stack stands, as a share of the canvas. */
  x: number;
  y: number;
  /** Pixels per unit. A frame is two units wide. */
  scale: number;
  /** Camera angles in degrees. */
  yaw: number;
  pitch: number;
  /** Distance between the frames. */
  gap: number;
  /** 1 = frames turned against each other, like an open combination lock. */
  twist: number;
  /** 1 = frames closed around the cube. */
  close: number;
  /** 1 = earlier versions of the page stand behind it. */
  copies: number;
  /** 1 = the page lies on the floor. */
  drop: number;
  /** Seconds since the break. */
  time: number;
  /** 0 to 1: the flight down through the frames, ending on `target`. */
  dive: number;
  /** 0 to 1: the frames fall into place. */
  build: number;
  /** Colour of the room. */
  ground: string;
}

/** Where the page has to land, in canvas pixels. */
export interface Target {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Which part of the picture shows when it is cropped at the sides: 0 left, 1 right. */
  crop: number;
}

const FLOOR = -1.3;
const CUBE = 0.52;
const CUBE_Y = 0.9;
const HOLE = 0.66;
const GRAVITY = 7;
/** Height of the camera above the page when it lands. */
const LANDING = 1.15;
const CARD = { width: 0.86, height: 0.72 };

/** The same pieces on every visit, so the still pictures match. */
let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const around = () => random() - 0.5;

function roundedSquare<T extends THREE.Path>(path: T, half: number, radius: number): T {
  path.moveTo(-half + radius, -half);
  for (const [x, y, turn] of [[1, -1, -0.5], [1, 1, 0], [-1, 1, 0.5], [-1, -1, 1]] as const) {
    path.absarc(x * (half - radius), y * (half - radius), radius, turn * Math.PI, (turn + 0.5) * Math.PI);
  }
  return path;
}

function frameGeometry() {
  const shape = roundedSquare(new THREE.Shape(), 1, 0.2);
  shape.holes.push(roundedSquare(new THREE.Path(), HOLE + 0.03, 0.1));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 5, curveSegments: 14 });
  geometry.translate(0, 0, -0.05).rotateX(-Math.PI / 2);
  // Bend the light on the flat sides a little, as on polished metal that is never quite flat.
  const { position, normal } = geometry.attributes;
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    n.fromBufferAttribute(normal, i);
    if (Math.abs(n.y) > 0.9) {
      n.x += 0.2 * position.getX(i);
      n.z += 0.2 * position.getZ(i);
      n.normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
    }
  }
  return geometry;
}

type Face = THREE.Vector3[];

/** Splits the cube into the regions nearest to random points. Each is convex, so it stays a list of flat faces. */
function splinters(count: number): Face[][] {
  const points = Array.from({ length: count }, () => new THREE.Vector3(around(), around(), around()).multiplyScalar(CUBE * 2));
  const box: Face[] = [];
  for (const axis of [0, 1, 2]) {
    for (const side of [-1, 1]) {
      const face = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
        const p = [0, 0, 0];
        p[axis] = side * CUBE;
        p[(axis + 1) % 3] = a * CUBE;
        p[(axis + 2) % 3] = b * CUBE;
        return new THREE.Vector3(...p);
      });
      box.push(side < 0 ? face.reverse() : face);
    }
  }
  return points.map((own) =>
    points.reduce<Face[]>((faces, other) => {
      if (other === own) return faces;
      const normal = other.clone().sub(own).normalize();
      const limit = normal.dot(own.clone().add(other)) / 2;
      const cut: Face = [];
      const kept: Face[] = [];
      for (const face of faces) {
        const rest: Face = [];
        face.forEach((a, i) => {
          const b = face[(i + 1) % face.length];
          const da = normal.dot(a) - limit;
          const db = normal.dot(b) - limit;
          if (da <= 0) rest.push(a);
          if (da * db < 0) {
            const c = a.clone().lerp(b, da / (da - db));
            rest.push(c);
            cut.push(c);
          }
        });
        if (rest.length > 2) kept.push(rest);
      }
      if (cut.length > 2) {
        const middle = cut.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(cut.length);
        const u = cut[0].clone().sub(middle).normalize();
        const v = normal.clone().cross(u);
        const angle = (p: THREE.Vector3) => {
          const q = p.clone().sub(middle);
          return Math.atan2(q.dot(v), q.dot(u));
        };
        kept.push(cut.sort((a, b) => angle(a) - angle(b)));
      }
      return kept;
    }, box)
  );
}

/** One mesh for all splinters. Each corner knows its splinter's flight, and the graphics card moves them. */
function shardGeometry(viewer: THREE.Vector3) {
  const data: Record<string, number[]> = { position: [], normal: [], home: [], speed: [], spin: [] };
  splinters(52).forEach((faces, index) => {
    const corners = faces.flat();
    if (!corners.length) return;
    const middle = corners.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(corners.length);
    const speed = middle.clone().normalize().multiplyScalar(1.4 + random() * 2.2).add(new THREE.Vector3(around(), 1.6 + random() * 2.2, around()));
    // Some fly past the viewer.
    if (index % 7 === 0) speed.copy(viewer).multiplyScalar(4 + random() * 4).add(new THREE.Vector3(around() * 4, around() * 2, around() * 4));
    const spin = new THREE.Vector3(around(), around(), around()).normalize().multiplyScalar(2 + random() * 6);
    const height = Math.max(0, CUBE_Y + middle.y - FLOOR - 0.04);
    const landing = (speed.y + Math.sqrt(speed.y ** 2 + 2 * GRAVITY * height)) / GRAVITY;
    for (const face of faces) {
      const n = face[1].clone().sub(face[0]).cross(face[2].clone().sub(face[0])).normalize();
      for (let i = 1; i < face.length - 1; i++) {
        for (const corner of [face[0], face[i], face[i + 1]]) {
          const p = corner.clone().sub(middle).multiplyScalar(0.99);
          data.position.push(p.x, p.y, p.z);
          data.normal.push(n.x, n.y, n.z);
          data.home.push(middle.x, middle.y, middle.z, landing);
          data.speed.push(speed.x, speed.y, speed.z);
          data.spin.push(spin.x, spin.y, spin.z);
        }
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries(data)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, name === 'home' ? 4 : 3));
  return geometry;
}

/** A room with lamps, turned into the reflections on metal and glass. */
function reflections(renderer: THREE.WebGLRenderer, room: number, lamps: [color: number, power: number, width: number, height: number, ...at: [number, number, number]][]) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(room);
  for (const [color, power, width, height, ...at] of lamps) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    lamp.position.set(...at);
    lamp.lookAt(0, 0, 0);
    scene.add(lamp);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const { texture } = generator.fromScene(scene, 0.03);
  generator.dispose();
  return texture;
}

/** Draws one version of the small page. */
function page(font: string, title: string, sky: string, sun: string, dark = '#1b1005') {
  const canvas = document.createElement('canvas');
  canvas.width = 860;
  canvas.height = 720;
  const c = canvas.getContext('2d')!;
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
    c.font = `850 104px ${font}`;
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
  return picture(canvas);
}

function picture(source: HTMLCanvasElement | HTMLImageElement) {
  const texture = source instanceof HTMLCanvasElement ? new THREE.CanvasTexture(source) : new THREE.Texture(source);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** Lets the browser handle clicks and scrolling between two steps of the setup. */
const breathe = () => new Promise<void>((done) => setTimeout(done));

/**
 * Builds the scene in small steps, so that the page never freezes.
 *
 * @param canvas     Where to draw.
 * @param font       CSS family for the title on the small page.
 * @param screenshot The plugin's own screen, shown when the camera lands.
 */
export async function createScene(canvas: HTMLCanvasElement, font: string, screenshot: HTMLImageElement | null) {
  seed = 11;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  // Asking for errors makes the page wait for the graphics driver.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV === 'development';
  // No tone mapping: bright gold then runs into yellow, as gold does, instead of pink.
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.transmissionResolutionScale = 0.75;

  const scene = new THREE.Scene();
  const ground = new THREE.Color();
  scene.background = ground;
  await breathe();
  scene.environment = reflections(renderer, 0xc97a1c, [
    [0xffffff, 2.5, 3.6, 10, -3.6, 9, -2.4],
    [0xffffff, 1.05, 2.2, 9, 3.8, 9, 1],
    [0xffffff, 2.6, 1.4, 9, 9, 2.4, 4],
    [0xffffff, 2.1, 1, 9, -8, 1.6, 7],
    [0x9a5210, 1, 16, 16, 0, -8, 0]
  ]);
  await breathe();
  const bright = reflections(renderer, 0xffe9c4, [
    [0xffffff, 7, 3, 9, -4, 9, -2],
    [0xffffff, 5, 1.2, 9, -8, 2, 6],
    [0xffffff, 4, 2, 9, 9, 3, 4]
  ]);

  await breathe();

  const camera = new THREE.PerspectiveCamera(16, 1, 0.05, 80);
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(3.2, 9, 3.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 9;
  sun.shadow.blurSamples = 14;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 3, far: 18 });
  const shade = new THREE.ShadowMaterial({ color: 0xa04400 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), shade);
  floor.position.y = FLOOR;
  floor.receiveShadow = true;
  scene.add(sun, floor);

  const shape = frameGeometry();
  const frames = [0xffb81c, 0xff9410, 0xf5700a].map((color) => {
    const frame = new THREE.Mesh(shape, new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: 0.27, clearcoat: 0.6, clearcoatRoughness: 0.1 }));
    frame.castShadow = frame.receiveShadow = true;
    scene.add(frame);
    return frame;
  });

  await breathe();

  const time = { value: 0 };
  const glass = (moving: boolean) => {
    const material = new THREE.MeshPhysicalMaterial({ roughness: 0.04, transmission: 1, thickness: 0.22, ior: 1.12, envMap: bright, envMapIntensity: 0.8 });
    material.onBeforeCompile = (shader) => {
      // Glass is easiest to see at its edges.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `outgoingLight += vec3(1., .96, .86) * pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.) * .55;
        #include <opaque_fragment>`
      );
      if (!moving) return;
      shader.uniforms.time = time;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float time; attribute vec4 home; attribute vec3 speed, spin;
          vec3 turned(vec3 v, float t) {
            float l = length(spin); vec3 k = spin / l; float s = sin(l * t), c = cos(l * t);
            return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c);
          }`
        )
        .replace('#include <beginnormal_vertex>', 'float flown = min(time, home.w); vec3 objectNormal = turned(normal, flown);')
        .replace('#include <begin_vertex>', `vec3 transformed = turned(position, flown) + home.xyz + speed * flown - vec3(0., ${(GRAVITY / 2).toFixed(2)}, 0.) * flown * flown;`);
    };
    material.customProgramCacheKey = () => (moving ? 'shards' : 'cube');
    return material;
  };
  const cube = new THREE.Mesh(new RoundedBoxGeometry(CUBE * 2, CUBE * 2, CUBE * 2, 5, 0.06), glass(false));
  const shards = new THREE.Mesh(shardGeometry(new THREE.Vector3(0.61, 0.5, 0.61)), glass(true));
  shards.frustumCulled = false;
  scene.add(cube, shards);
  await breathe();

  const now = page(font, 'Harbour Bakery', '#ffdf9a', '#ee5a08');
  const crashed = page(font, 'There has been a critical error|on this website.', '', '');
  const real = screenshot && picture(screenshot);
  const versions = [now, page(font, 'Summer Menu', '#ffc9a3', '#1b1005'), page(font, 'New Ovens', '#f3e6d3', '#ffb21a'), page(font, 'Opening Soon', '#1b1005', '#ffb21a', '#fff'), page(font, 'Hello world!', '#e9e9e9', '#bdbdbd')];
  const back = new THREE.MeshStandardMaterial({ color: 0x1b1005, roughness: 0.5 });
  const cards = versions.map((map) => {
    const card = new THREE.Group();
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(CARD.width, CARD.height, 0.02), back);
    sheet.castShadow = true;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(CARD.width - 0.02, CARD.height - 0.02), new THREE.MeshBasicMaterial({ map }));
    front.position.z = 0.012;
    card.add(sheet, front);
    scene.add(card);
    return { card, sheet, front };
  });
  const own = cards[0];
  await breathe();

  // Prepares the shaders in the background: once for what the glass sees behind it, once for the screen.
  camera.position.set(6, 6, 6);
  camera.lookAt(0, 0, 0);
  const behind = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  renderer.setRenderTarget(behind);
  await renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  behind.dispose();
  await renderer.compileAsync(scene, camera);

  let width = 1;
  let height = 1;

  return {
    resize(w: number, h: number, ratio: number) {
      width = w;
      height = h;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
    },

    draw(pose: Pose, target: Target | null) {
      const { time: t, dive, close, build } = pose;
      ground.set(pose.ground);
      shade.opacity = 0.38 * (1 - smooth(0.5, 0.95, dive));

      // Camera: circles the stack, then looks straight down and descends until the page fills its target.
      const down = smooth(0, 0.45, dive);
      const fall = smooth(0.12, 1, dive);
      const lens = lerp(16, 45, smooth(0.1, 0.8, dive));
      const focal = height / 2 / Math.tan((lens * Math.PI) / 360);
      const yaw = THREE.MathUtils.degToRad(lerp(pose.yaw, 0, down));
      const pitch = THREE.MathUtils.degToRad(lerp(pose.pitch, 89.99, down));
      const look = lerp(0.1, FLOOR + 0.02, fall);
      const far = Math.exp(lerp(Math.log(focal / pose.scale), Math.log(LANDING), fall));
      camera.fov = lens;
      camera.position.set(Math.sin(yaw) * Math.cos(pitch) * far, look + Math.sin(pitch) * far, Math.cos(yaw) * Math.cos(pitch) * far);
      camera.lookAt(0, look, 0);
      const x = lerp(pose.x, target ? (target.x + target.width / 2) / width : 0.5, fall);
      const y = lerp(pose.y, target ? (target.y + target.height / 2) / height : 0.5, fall);
      camera.setViewOffset(width, height, (0.5 - x) * width, (0.5 - y) * height, width, height);

      // Frames: knocked loose by the break, and settling askew.
      const knocked = 1 - Math.exp(-5 * t);
      const shaking = Math.exp(-2.2 * t) * Math.sin(9 * t);
      frames.forEach((frame, i) => {
        const arrived = smooth((2 - i) * 0.22, (2 - i) * 0.22 + 0.42, build);
        const hop = Math.max(0, [2.6, 1.2, 0.5][i] * t - 3.4 * t * t);
        frame.position.y = lerp((1 - i) * pose.gap, 0.1 + (1 - i) * 0.3, close) + hop + knocked * [0.12, 0.03, 0][i] + (1 - arrived) * 7;
        frame.rotation.set(
          knocked * [0.1, -0.05, 0][i] + shaking * 0.1,
          pose.twist * [-0.62, 0.35, 1.1][i] + knocked * [0.22, -0.12, 0.05][i] + (1 - arrived) * [1.2, -0.9, 0.7][i],
          knocked * [-0.13, 0.08, -0.02][i] + shaking * [0.12, -0.1, 0.03][i]
        );
      });

      const seat = lerp(CUBE_Y, 0.1, close) + (1 - smooth(0.7, 1, build)) * 6;
      cube.visible = t <= 0 && dive < 0.6;
      cube.position.y = seat + smooth(0, 0.6, dive) * 9;
      shards.visible = t > 0;
      shards.position.y = seat;
      time.value = t;

      // The page: stands in the cube, or falls to the floor face up.
      const fallen = dive > 0 ? smooth(0, 0.4, dive) : pose.drop;
      own.card.position.y = lerp(seat, FLOOR + 0.02, dive > 0 ? fallen : fallen * fallen);
      own.card.rotation.set((-Math.PI / 2) * smooth(0.1, 1, fallen), lerp(Math.PI / 4, 0, down), 0, 'YXZ');
      const w = target ? (target.width * LANDING) / focal : CARD.width;
      const h = target ? (target.height * LANDING) / focal : CARD.height;
      own.card.scale.set(lerp(1, w / (CARD.width - 0.02), fall), lerp(1, h / (CARD.height - 0.02), fall), 1);
      if (target && real) {
        // The same crop as object-fit: cover.
        const shown = Math.min(1, target.width / target.height / (screenshot!.naturalWidth / screenshot!.naturalHeight));
        real.repeat.x = shown;
        real.offset.x = (1 - shown) * target.crop;
      }
      own.sheet.visible = dive < 0.9;
      own.front.material.map = dive > 0.2 && real ? real : t > 0.06 ? crashed : now;
      cards.slice(1).forEach(({ card }, i) => {
        const step = pose.copies * (i + 1);
        card.visible = step > 0.02;
        card.rotation.y = Math.PI / 4;
        card.position.set(step * -0.255, seat + step * 0.265, step * -0.255);
      });

      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },

    dispose() {
      renderer.dispose();
    }
  };
}

export type StageScene = Awaited<ReturnType<typeof createScene>>;
