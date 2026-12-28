/**
 * The logo as a real object: three gold rings around a glass cube that holds a small web page.
 * Drawn with WebGL 2 and nothing else. Everything on screen follows from the numbers in Pose, so any moment can be
 * drawn again, forwards or backwards.
 */
import { drawing } from './drawing';
import { lerp, smooth } from './motion';
import { watch, type Film } from './physics';
import { CARD, CUBE, Mesh, SPLINTERS, card, cube, letter, ring, splinter } from './shapes';
import { FLOOR, LANDING, around, both, camera, matrix, unit, type Camera, type Shot, type Target, type Turn, type Vec } from './space';

/** Height of the glass cube, which sits in the top ring like a stone. */
export const SEAT = 0.9;
/** Distance between the rings when a film begins. */
export const GAP = 0.72;
/** How far the grey of the crash has to spread to cover every window. */
export const WAVE = 16;
/** WordPress's own grey, behind its error message. */
export const CRASH: Vec = [241 / 255, 241 / 255, 241 / 255];
const SUN = unit([3.2, 9, 3.5]);
const METALS = [1, 0.4, 0.035, 1, 0.25, 0.012, 0.93, 0.14, 0.006];
/** Bodies: rings 0 to 2, the cube, the page and its earlier versions 4 to 8, the floor, then splinters, letters and slabs. */
const [GLASS, PAGE, GROUND, PIECES, LETTERS, SLABS, BODIES] = [3, 4, 9, 10, 128, 184, 192];

/** What falls: the rings, the page with the splinters, the letters of a headline, and slabs of HTML, of which the scene draws the shadow. */
export interface Films {
  rings: Film;
  loose: Film;
  letters: Film | null;
  /** Which bodies of a film are slabs. */
  slabs?: { film: Film; bodies: number[] };
}

export interface Pose extends Shot {
  /** Distance between the rings. */
  gap: number;
  /** 1 = rings turned against each other, like an open combination lock. */
  twist: number;
  /** 1 = rings closed around the cube. */
  close: number;
  /** 1 = earlier versions of the page stand behind it. */
  copies: number;
  /** 1 = the page lies on the floor. */
  drop: number;
  /** Seconds since the break. 0 = whole. */
  time: number;
  /** Radius of the grey circle that spreads from the glass. */
  wave: number;
  /** Colour of the room. */
  ground: Vec;
  /** Moves the lamps. */
  drift: [number, number];
  /** An extra turn for each ring. */
  sway: Vec;
  /** A light on its way through the glass, from -1 to 1. */
  gleam: number;
  /** How far the letters of the headline have moved up with the page. */
  slip: number;
}

const f = (v: number) => v.toFixed(4);

const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float body;
uniform highp sampler2D bodies;
uniform mat4 view;
uniform vec3 stretch;
uniform vec4 thrown;
out vec3 at, n, own, ownN;
flat out int id;
vec3 turn(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  id = int(body + .5);
  vec4 p = texelFetch(bodies, ivec2(0, id), 0), q = texelFetch(bodies, ivec2(1, id), 0);
  own = position * stretch;
  ownN = normal;
  at = turn(q, own * p.w) + p.xyz;
  n = turn(q, normal);
  vec3 to = at;
  /* A shadow is the same shape, pushed along the light onto the floor. */
  if (thrown.w > 0.) to = vec3(at.x - thrown.x * (at.y - (${f(FLOOR)})) / thrown.y, ${f(FLOOR + 0.002)}, at.z - thrown.z * (at.y - (${f(FLOOR)})) / thrown.y);
  gl_Position = view * vec4(to, 1.);
}`;

const LIGHT = `#version 300 es
precision highp float;
precision highp int;
in vec3 at, n, own, ownN;
flat in int id;
out vec4 color;
uniform mat4 seen[4];
uniform sampler2D page;
uniform vec3 eye, ground;
uniform vec2 drift, card;
uniform float wave;
const vec3 SUN = vec3(${SUN.map(f)}), CRASH = vec3(${CRASH.map(f)});
vec3 linear(vec3 c) { return pow(c, vec3(2.2)); }
/* As on film: when light grows, orange runs through amber into cream. */
vec3 encode(vec3 c) {
  float peak = max(c.r, max(c.g, c.b));
  c = mix(1. - exp(-1.35 * c), vec3(1., .93, .74), .8 * smoothstep(.9, 5.5, peak));
  return pow(c, vec3(.4545));
}
float square(vec2 q, float side, float r) { vec2 d = abs(q) - side + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
/* How much of a ring lies over a point of its plane, with edges as soft as w. */
float ring(vec2 q, float w) { return (1. - smoothstep(-w, w, square(q, 1.035, .235))) * smoothstep(-w, w, square(q, .655, .105)); }
float sheet(vec2 q, float w) { vec2 e = 1. - smoothstep(-w, w, abs(q) - card); return e.x * e.y; }
/* Shade from everything between a point and the sun: three rings and the page. */
float shade(vec3 o, int self) {
  float light = 1.;
  for (int i = 0; i < 3; i++) {
    if (i == self) continue;
    vec3 a = (seen[i] * vec4(o, 1.)).xyz, d = mat3(seen[i]) * SUN;
    float t = -a.y / d.y;
    if (t > 0.) light *= 1. - ring(a.xz + d.xz * t, .012 + t * .075);
  }
  vec3 a = (seen[3] * vec4(o, 1.)).xyz, d = mat3(seen[3]) * SUN;
  float t = -a.z / d.z;
  if (t > 0.) light *= 1. - .85 * sheet(a.xy + d.xy * t, .01 + t * .06);
  return 1. - light;
}
/* Where the grey of the crash has arrived. */
float drained(vec3 o) { return wave <= 0. ? 0. : 1. - smoothstep(wave * .8, wave, length(o.xz)); }
/* Shadows on amber are orange, on grey they are grey. */
vec3 tint(float grey, float dark) { return mix(vec3(1.), mix(vec3(.845, .74, .56), vec3(.79, .8, .815), grey), dark); }
/* A soft rectangular lamp far away in direction c. */
float lamp(vec3 d, vec3 c, vec3 u, vec2 size, float soft) {
  float z = dot(d, c);
  if (z < .1) return 0.;
  vec2 s = 1. - smoothstep(-soft, soft, abs(vec2(dot(d, u), dot(d, cross(c, u)))) / z - size);
  return s.x * s.y;
}
/* The lamps of the studio. They follow the pointer a little, so the metal answers. */
float lamps(vec3 d, float soft) {
  vec3 e = normalize(d + vec3(drift.x, 0., drift.y));
  float high = d.y > .1 ? 4.6 * lamp(e, normalize(vec3(-.42, .86, -.3)), normalize(vec3(.86, .42, 0.)), vec2(.1, 1.2), .13 + soft)
    + 1.5 * lamp(e, normalize(vec3(-.1, .93, .1)), normalize(vec3(.93, .1, 0.)), vec2(.05, 1.), .07 + soft) : 0.;
  return high + 3.2 * lamp(e, normalize(vec3(.88, .2, .43)), normalize(vec3(.43, 0., -.88)), vec2(.13, .8), .04 + soft)
    + 3.4 * lamp(e, normalize(vec3(-.6, .12, .79)), normalize(vec3(.79, 0., .6)), vec2(.1, .8), .04 + soft);
}
`;

const SHADERS = {
  metal: `${LIGHT}
uniform vec3 metals[3];
uniform mat4 owner[3];
uniform sampler2D stamp;
void main() {
  vec3 v = normalize(eye - at), m = normalize(ownN), metal = metals[id];
  float level = smoothstep(.8, 1., abs(m.y)), struck = 0.;
  /* Polished metal is never quite flat. */
  m = normalize(m + vec3(own.x, 0., own.z) * .2 * level);
  /* The maker's mark, struck into the side of the middle ring. */
  vec2 q = vec2(own.x - .6, -own.y) / vec2(.24, .09) + .5, qx = dFdx(q), qy = dFdy(q);
  if (id == 1 && ownN.z > .9 && own.z > .8 && abs(q.x - .5) < .5 && abs(q.y - .5) < .5) {
    struck = textureGrad(stamp, q, qx, qy).r;
    m = normalize(m + vec3(textureGrad(stamp, q + vec2(.004, 0.), qx, qy).r - struck, struck - textureGrad(stamp, q + vec2(0., .02), qx, qy).r, 0.) * .8);
  }
  vec3 N = mat3(owner[id]) * m, r = reflect(-v, N);
  vec3 room = linear(mix(ground, CRASH, drained(vec3(0.))));
  vec3 light = mix(room * .5, vec3(.115, .046, .009), smoothstep(0., .75, r.y));
  light = mix(light, room * .8, smoothstep(.06, -.3, r.y));
  light += lamps(r, .06) * vec3(1., .965, .9);
  /* What the ring mirrors: the other rings, and the page. */
  for (int i = 0; i < 3; i++) {
    if (i == id) continue;
    vec3 o = (seen[i] * vec4(at, 1.)).xyz, d = mat3(seen[i]) * r;
    float t = -o.y / d.y;
    if (t > 0.) light = mix(light, metals[i] * (d.y > 0. ? .1 : .62), ring(o.xz + d.xz * t, .02 + t * .09) * .94);
  }
  if (level > .5) {
    vec3 o = (seen[3] * vec4(at, 1.)).xyz, d = mat3(seen[3]) * r;
    float t = -o.z / d.z;
    if (t > 0.) {
      vec2 p = o.xy + d.xy * t;
      vec3 there = d.z < 0. ? linear(textureLod(page, .5 + p / card * vec2(.5, -.5), 2. + t * 1.5).rgb) : vec3(.012, .006, .002);
      light = mix(light, there, sheet(p, .01 + t * .05) * .9);
    }
  }
  float nv = clamp(dot(N, v), 0., 1.), lit = max(dot(N, SUN), 0.);
  float dark = lit > 0. ? shade(at + N * .004, id) : 0.;
  vec3 c = light * (metal + (1. - metal) * pow(1. - nv, 5.)) * mix(1., .45, dark * smoothstep(0., .25, lit));
  c += metal * (.05 + .2 * lit * (1. - dark));
  c += vec3(1., .93, .8) * pow(max(dot(N, normalize(v + SUN)), 0.), 220.) * 2.2 * (1. - dark);
  color = vec4(encode(c * (1. - .45 * struck)), 1.);
}`,
  ground: `${LIGHT}
uniform float strength;
void main() {
  float grey = drained(at);
  /* No shadow reaches further than this. */
  float dark = dot(at.xz, at.xz) < 20. ? shade(at, -1) : 0.;
  color = vec4(mix(ground, CRASH, grey) * tint(grey, strength * dark), 1.);
}`,
  /* The outline of a letter or a splinter on the floor. The higher it hangs, the fainter it is. */
  thrown: `${LIGHT}
uniform float strength;
void main() { color = vec4(tint(drained(at), strength / (1. + 5. * max(at.y - (${f(FLOOR)}), 0.))), 1.); }`,
  card: `${LIGHT}
uniform vec4 crop;
void main() {
  vec2 q = own.xy / card;
  color = ownN.z > .5 ? vec4(texture(page, crop.xy + (.5 + q * vec2(.5, -.5)) * crop.zw).rgb, 1.) : vec4(.106, .063, .02, 1.);
}`,
  ink: `${LIGHT}
uniform float shine;
void main() {
  vec3 v = normalize(eye - at), N = normalize(n), r = reflect(-v, N);
  float nv = clamp(dot(N, v), 0., 1.), glance = .045 + .955 * pow(1. - nv, 5.);
  vec3 room = linear(mix(ground, CRASH, drained(at)));
  vec3 light = (lamps(r, .02) * vec3(1., .96, .9) + room * smoothstep(.2, -.5, r.y) * .7 + .03) * glance;
  color = vec4(mix(vec3(${[27, 16, 5].map((c) => (c / 255).toFixed(5))}), encode(vec3(.0112, .0052, .0014) + light), shine), 1.);
}`,
  glass: `${LIGHT}
uniform float inside, pane, gleam, weight;
void main() {
  vec3 v = normalize(eye - at), N = normalize(n), o = abs(normalize(ownN));
  if (!gl_FrontFacing) N = -N;
  float rim = pow(1. - clamp(dot(N, v), 0., 1.), 3.), glint = min(lamps(reflect(-v, N), .1), 1.6);
  /* Light gathers in edges, and cracks are edges as well. */
  float edge = pane > .5 ? step(length(ownN), .75) : smoothstep(.02, .22, 1. - max(o.x, max(o.y, o.z)));
  float veil = .05 + .1 * max(N.y, 0.) + .3 * rim + .13 * glint + edge * (.1 + .5 * smoothstep(.2, .9, dot(N, SUN)));
  /* The window of the studio, mirrored: slanted streaks that slide when the pointer moves. */
  float slant = own.y * .8 + (own.x - own.z) * .5 + drift.x * 2.4 - drift.y;
  veil += (1. - pane) * (1. - edge) * (.075 * (smoothstep(.02, .06, slant) - smoothstep(.2, .24, slant)) + .05 * (smoothstep(.29, .31, slant) - smoothstep(.34, .36, slant)));
  veil += .5 * exp(-60. * pow((own.x + own.y * .6 - own.z) / 1.2 - gleam, 2.));
  /* On a pale floor, glass shows by its dark edges. */
  float pale = pane * smoothstep(.3, .9, mix(ground, CRASH, drained(at)).b);
  vec3 c = mix(vec3(1., .985, .95), mix(vec3(.62, .66, .68), vec3(1.), min(glint, 1.)), pale);
  veil = clamp(veil + pale * (.05 + .3 * edge), 0., .92) * (inside > .5 ? .5 : 1.) * weight;
  color = vec4(c * veil, veil);
}`
};
type Shader = keyof typeof SHADERS;

/** Lets the browser handle clicks and scrolling between two steps of the setup. */
const breathe = () => new Promise<void>((done) => setTimeout(done));

/**
 * Builds the scene in small steps, so that the page never freezes.
 *
 * @param canvas Where to draw.
 * @param pages  The small page, its earlier versions, and the error in its place.
 * @param stamp  The maker's mark, white on black.
 * @param screen The plugin's own screen, shown when the camera lands.
 */
export async function createScene(canvas: HTMLCanvasElement, pages: (() => TexImageSource)[], stamp: TexImageSource, screen: ImageBitmap | null) {
  const gl = drawing(canvas);
  if (!gl) throw new Error('There is no graphics card.');
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const finer = gl.getExtension('EXT_texture_filter_anisotropic');
  /** Lets the graphics card finish everything so far. Asking it something earlier would hold up the whole page. */
  const settled = async () => {
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    while (fence && !gl.isContextLost() && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) await breathe();
    gl.deleteSync(fence);
  };
  const programs = Object.fromEntries(
    Object.entries(SHADERS).map(([name, fragment]) => {
      const id = gl.createProgram();
      const shaders = [VERTEX, fragment].map((source, i) => {
        const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(id, shader);
        return shader;
      });
      gl.linkProgram(id);
      return [name, { id, shaders, at: {} as Record<string, WebGLUniformLocation> }];
    })
  ) as Record<Shader, { id: WebGLProgram; shaders: WebGLShader[]; at: Record<string, WebGLUniformLocation> }>;
  await breathe();

  const vaos: WebGLVertexArrayObject[] = [];
  /** Sends a mesh to the graphics card and returns how to draw it. */
  const upload = (...shapes: [body: number, shape: (mesh: Mesh) => void][]) => {
    const mesh = new Mesh();
    for (const [body, shape] of shapes) {
      mesh.body = body;
      shape(mesh);
    }
    const [vao, corners, triangles] = [gl.createVertexArray(), gl.createBuffer(), gl.createBuffer()];
    vaos.push(vao);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.corners), gl.STATIC_DRAW);
    [[3, 0], [3, 12], [1, 24]].forEach(([size, offset], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, 28, offset);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangles);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.triangles), gl.STATIC_DRAW);
    const count = mesh.triangles.length;
    const draw = () => {
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    };
    draw.free = () => {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(corners);
      gl.deleteBuffer(triangles);
    };
    return draw;
  };
  const rings = upload([0, ring], [1, ring], [2, ring]);
  await breathe();
  const glass = upload([GLASS, cube]);
  const cards = [0, 1, 2, 3, 4].map((i) => upload([PAGE + i, card]));
  // As large as the shadows reach. For the spreading grey it is stretched.
  const floor = upload([GROUND, (mesh) => {
    for (const [x, z] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) mesh.corner([x, 0, z], [0, 1, 0]);
    mesh.quad(0, 1, 2, 3);
  }]);
  await breathe();
  const splinters = upload(...SPLINTERS.map((piece, i): [number, (mesh: Mesh) => void] => [PIECES + i, (mesh) => splinter(mesh, piece)]));
  let letters: ReturnType<typeof upload> | null = null;
  let slabs: ReturnType<typeof upload> | null = null;
  await breathe();

  const texture = (slot: number, filter: number) => {
    const made = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? filter : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return made;
  };
  // Position, size and rotation of every body.
  const bodies = new Float32Array(BODIES * 8);
  texture(0, gl.NEAREST);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 2, BODIES);
  const picture = async (source: TexImageSource, slot = 1) => {
    const made = texture(slot, gl.LINEAR_MIPMAP_LINEAR);
    if (finer) gl.texParameterf(gl.TEXTURE_2D, finer.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    await breathe();
    return made;
  };
  const pictures: WebGLTexture[] = [];
  for (const page of pages) pictures.push(await picture(page()));
  await picture(stamp, 2);
  const real = screen && (await picture(screen));

  if (parallel) while (!gl.isContextLost() && !Object.values(programs).every(({ id }) => gl.getProgramParameter(id, parallel.COMPLETION_STATUS_KHR))) await new Promise((done) => setTimeout(done, 10));
  await settled();
  for (const { id, shaders, at } of Object.values(programs)) {
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(shaders.map((shader) => gl.getShaderInfoLog(shader)).join('') || 'The graphics driver refused a shader.');
    for (let i = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const { name } = gl.getActiveUniform(id, i)!;
      at[name.replace('[0]', '')] = gl.getUniformLocation(id, name)!;
    }
  }

  let [width, height] = [1, 1];
  const place = (i: number, [x, y, z]: ArrayLike<number> & Iterable<number>, turn: ArrayLike<number> = [0, 0, 0, 1], size = 1) => bodies.set([x, y, z, size, turn[0], turn[1], turn[2], turn[3]], i * 8);
  /** A body as x, y, z and rotation. */
  const body = (i: number) => [0, 1, 2, 4, 5, 6, 7].map((k) => bodies[i * 8 + k]);
  const seven = [0, 0, 0, 0, 0, 0, 1];
  const turnOf = () => seven.slice(3) as unknown as Turn;

  const draw = (pose: Pose, target: Target | null, films: Films | null) => {
    const from = camera(pose, target, width, height);
    const { dive, close, wave } = pose;
    const t = films ? pose.time : 0;
    const loose = 1 - smooth(0, 0.35, t);
    for (let i = 0; i < 3; i++) {
      const nudge = pose.sway[i] + pose.twist * [-0.62, 0.35, 1.1][i];
      const rest = lerp((1 - i) * pose.gap, 0.1 + (1 - i) * 0.3, close);
      if (t > 0) {
        // A film begins with evenly spread rings. Wherever they really are fades into it.
        watch(films!.rings, i, t, seven);
        place(i, [seven[0], seven[1] + (rest - (1 - i) * GAP) * loose, seven[2]], both(around([0, 1, 0], nudge * loose), turnOf()));
      } else place(i, [0, rest, 0], around([0, 1, 0], nudge));
    }
    const seat = lerp(SEAT, 0.1, close);
    place(GLASS, [0, seat + smooth(0, 0.6, dive) * 9, 0]);
    // The page: stands in the cube, falls through the rings, or lands under the camera.
    const down = smooth(0, 0.45, dive);
    const fallen = dive > 0 ? smooth(0, 0.4, dive) : pose.drop;
    const stretch = [1, 1];
    if (t > 0) {
      watch(films!.loose, 0, t, seven);
      place(PAGE, seven, turnOf());
    } else {
      place(PAGE, [0, lerp(seat, FLOOR + 0.02, dive > 0 ? fallen : fallen * fallen), 0], both(around([0, 1, 0], lerp(Math.PI / 4, 0, down)), around([1, 0, 0], (-Math.PI / 2) * smooth(0.1, 1, fallen))));
      if (target) {
        const k = smooth(0.12, 1, dive);
        const perPixel = (LANDING - 0.012) / from.focal;
        stretch[0] = lerp(1, (target.width * perPixel) / CARD.width, k);
        stretch[1] = lerp(1, (target.height * perPixel) / CARD.height, k);
      }
    }
    for (let i = 1; i < 5; i++) {
      // The oldest version rises first.
      const risen = smooth((4 - i) * 0.12, (4 - i) * 0.12 + 0.6, pose.copies) * i;
      place(PAGE + i, [risen * -0.255, seat + risen * 0.265, risen * -0.255], around([0, 1, 0], Math.PI / 4), pose.copies > 0.01 ? 1 : 0);
    }
    place(GROUND, [0, FLOOR, 0]);
    if (t > 0) {
      SPLINTERS.forEach((_, i) => {
        watch(films!.loose, i + 1, t, seven);
        place(PIECES + i, seven, seven.slice(3));
      });
      if (films!.letters) {
        const slip = pose.slip * loose;
        for (let i = 0; i < films!.letters.count; i++) {
          watch(films!.letters, i, t, seven);
          place(LETTERS + i, from.up.map((v, k) => seven[k] + v * slip), seven.slice(3));
        }
      }
      films!.slabs?.bodies.forEach((one, i) => {
        watch(films!.slabs!.film, one, t, seven);
        place(SLABS + i, seven, seven.slice(3));
      });
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2, BODIES, gl.RGBA, gl.FLOAT, bodies);

    const seen = [0, 1, 2, PAGE].flatMap((i) => matrix(body(i), true));
    const use = (name: Shader) => {
      const { id, at } = programs[name];
      gl.useProgram(id);
      gl.uniform1i(at.bodies, 0);
      gl.uniform1i(at.page ?? null, 1);
      gl.uniform1i(at.stamp ?? null, 2);
      gl.uniformMatrix4fv(at.view, false, from.view);
      gl.uniformMatrix4fv(at.seen ?? null, false, seen);
      gl.uniform3f(at.stretch, 1, 1, 1);
      gl.uniform4f(at.thrown, 0, 0, 0, 0);
      gl.uniform3f(at.eye ?? null, ...from.eye);
      gl.uniform3f(at.ground ?? null, ...pose.ground);
      gl.uniform2f(at.drift ?? null, ...pose.drift);
      gl.uniform2f(at.card ?? null, (CARD.width / 2) * stretch[0], (CARD.height / 2) * stretch[1]);
      gl.uniform1f(at.wave ?? null, wave);
      return at;
    };
    const show = (map: WebGLTexture) => {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, map);
    };
    const front = dive > 0.2 && real ? real : pictures[t > 0.06 ? 5 : 0];

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(...(wave >= WAVE ? CRASH : pose.ground), 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    show(front);
    const metal = use('metal');
    gl.uniform3fv(metal.metals, METALS);
    gl.uniformMatrix4fv(metal.owner, false, [0, 1, 2].flatMap((i) => matrix(body(i))));
    rings();

    const sheet = use('card');
    gl.uniform3f(sheet.stretch, stretch[0], stretch[1], 1);
    // The same crop as object-fit: cover.
    const shown = front === real && target ? Math.min(1, target.width / target.height / (screen!.width / screen!.height)) : 1;
    gl.uniform4f(sheet.crop, target ? (1 - shown) * target.crop : 0, 0, shown, 1);
    cards[0]();
    if (pose.copies > 0.01) {
      gl.uniform3f(sheet.stretch, 1, 1, 1);
      gl.uniform4f(sheet.crop, 0, 0, 1, 1);
      for (let i = 1; i < 5; i++) {
        show(pictures[i]);
        cards[i]();
      }
    }
    // Letters are flat as long as they stand where the headline was.
    const solid = letters && films?.letters && t > 0;
    if (solid) {
      const ink = use('ink');
      gl.uniform1f(ink.shine, smooth(0, 0.12, t));
      gl.uniform3f(ink.stretch, 1, 1, smooth(0, 0.16, t));
      letters!();
    }

    const ground = use('ground');
    const spreading = wave > 0 && wave < WAVE;
    const size = spreading ? WAVE * 1.5 : t > 0 ? 3.6 : 2.4;
    gl.uniform1f(ground.strength, 1 - smooth(0.5, 0.95, dive));
    gl.uniform3f(ground.stretch, size, 1, size);
    floor();
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    if (t > 0) {
      // Shadows of small things multiply what is on the floor.
      gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
      const thrown = use('thrown');
      gl.uniform1f(thrown.strength, 0.12);
      gl.uniform4f(thrown.thrown, ...SUN, 1);
      splinters();
      // Three lights close together make a soft edge.
      gl.uniform1f(thrown.strength, 0.45);
      gl.uniform3f(thrown.stretch, 1, 1, smooth(0, 0.16, t));
      for (const [a, b] of [[-0.05, 0.03], [0.05, -0.03], [0.02, 0.06]]) {
        gl.uniform4f(thrown.thrown, SUN[0] + a, SUN[1], SUN[2] + b, 1);
        if (solid) letters!();
        if (films!.slabs) slabs?.();
      }
    }

    if (dive < 0.6 || t > 0) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const shine = use('glass');
      gl.uniform1f(shine.gleam, pose.gleam * 1.8);
      // Cracks grow into the glass, they do not appear at once.
      const broken = smooth(0, 0.016, t);
      for (const [weight, shape] of [[1 - broken, glass], [broken, splinters]] as const) {
        if (!weight) continue;
        gl.uniform1f(shine.weight, weight);
        gl.uniform1f(shine.pane, shape === splinters ? 1 : 0);
        // First the far sides, seen through the near ones.
        for (const inside of [1, 0]) {
          gl.uniform1f(shine.inside, inside);
          gl.cullFace(inside ? gl.FRONT : gl.BACK);
          shape();
        }
      }
    }
    gl.depthMask(true);
    return from;
  };

  const resize = (w: number, h: number, ratio: number) => {
    [width, height] = [w, h];
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  };
  /** The letters of a headline that is about to fall, in the order of its film. */
  const setLetters = (list: { char: string; size: number }[]) => {
    letters?.free();
    letters = upload(...list.map(({ char, size }, i): [number, (mesh: Mesh) => void] => [LETTERS + i, (mesh) => letter(mesh, char, size)]));
  };
  /** The sizes of the slabs of HTML that are about to fall. */
  const setSlabs = (list: { width: number; height: number }[]) => {
    slabs?.free();
    slabs = upload(...list.map(({ width: w, height: h }, i): [number, (mesh: Mesh) => void] => [SLABS + i, (mesh) => {
        const first = mesh.next;
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) mesh.corner([(x * w) / 2, (y * h) / 2, 0], [0, 0, 1]);
        // Seen from both sides.
        mesh.quad(first, first + 1, first + 2, first + 3);
        mesh.quad(first + 3, first + 2, first + 1, first);
      }]));
  };

  // Draws everything once, very small and still invisible, so that the graphics driver has no work left when it matters.
  const nothing = (count: number): Film => ({ count, data: new Float32Array(count * 14).map((_, i) => (i % 7 === 6 ? 1 : 0)) });
  resize(8, 8, 1);
  setLetters([{ char: 'u', size: 0.1 }]);
  setSlabs([{ width: 0.1, height: 0.1 }]);
  const trial: Pose = { x: 0.5, y: 0.5, scale: 2, yaw: 45, pitch: 30, dive: 0, gap: GAP, twist: 0, close: 0, copies: 1, drop: 0, time: 0, wave: 0, ground: CRASH, drift: [0, 0], sway: [0, 0, 0], gleam: 0, slip: 0 };
  draw(trial, null, null);
  await breathe();
  draw({ ...trial, time: 0.01, wave: 1 }, null, { rings: nothing(3), loose: nothing(SPLINTERS.length + 1), letters: nothing(1), slabs: { film: nothing(1), bodies: [0] } });
  await settled();

  return {
    resize,
    setLetters,
    setSlabs,
    /** Draws one moment and returns the camera it was seen with, for the HTML that falls along. */
    draw,
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}

export type StageScene = Awaited<ReturnType<typeof createScene>>;
export type { Camera };
