// The falling and melting flake in WebGL 2. It knows nothing of the page but the canvas it draws on. What happens when, and
// the way down, is in `fall.js`.
import { AWAY, TIMES, UP, clamp, layOut, pose, smooth } from './fall.js';
import { creases, facets } from './view.js';

const SHARP = { size: 1536, half: 106, strips: 8 }; // the picture of the flake: pixels, and mm from its middle to its side
const FIELD = { size: 512, half: 160, strips: 4, blurs: [4, 12, 30] }; // its soft copies, from which it melts
const GRID = 48; // squares along the sheet, so that it can bend
const SPECKS = 90;
const WISPS = 26;
const MOST_DPR = 2.5;
const LONGEST = 0.05; // seconds one frame moves on by at most. So it waits while the tab is hidden

// ---- The shaders. Lengths on the sheet are parts of the flake's radius. ----

const vec3 = (v) => `vec3(${v.map((n) => n.toFixed(6))})`;
const HEAD = '#version 300 es\nprecision highp float; precision highp sampler2D;\n';
const SPACE = `uniform vec2 uHalf; uniform float uFar, uShift, uRadius, uDpr; uniform vec3 uLand;
  const vec3 UP = ${vec3(UP)}, AWAY = ${vec3(AWAY)}, SUN = normalize(vec3(-.25, .62, .74));
  vec4 seen(vec3 p) { float w = uFar - p.z; return vec4(p.x * uFar / uHalf.x, p.y * uFar / uHalf.y + uShift * w, 0., w); }`;
const LOOKUPS = `uniform sampler2D uSharp, uField;
  vec4 sharpAt(vec2 p) { return texture(uSharp, vec2(p.x, -p.y) / ${((2 * SHARP.half) / 100).toFixed(2)} + .5); }
  vec4 fieldAt(vec2 p) { return texture(uField, vec2(p.x, -p.y) / ${((2 * FIELD.half) / 100).toFixed(2)} + .5); }`;

/** The flake as a sheet that can bend, its shadow on the ground, or the pool. Once the ground holds it, it never goes below. */
const SHEET = `${HEAD}${SPACE}
  layout(location=0) in vec2 at; uniform vec3 uAt, uRight, uTop, uOut; uniform vec4 uBend; uniform float uTurn, uSize, uShadow, uHeld;
  out vec2 vP; out vec3 vOut; out float vUp;
  void main() {
    vP = at * uSize;
    float c = cos(uTurn), s = sin(uTurn);
    vec2 p = vec2(vP.x * c - vP.y * s, vP.x * s + vP.y * c);
    float wave = p.x * 3.1 + p.y * 1.7;
    float bent = uBend.x * p.x * p.x + uBend.y * p.y * p.y + uBend.z * p.x * p.y + uBend.w * sin(wave);
    vec2 slope = vec2(2. * uBend.x * p.x + uBend.z * p.y, 2. * uBend.y * p.y + uBend.z * p.x) + vec2(3.1, 1.7) * uBend.w * cos(wave);
    vOut = normalize(uOut - uRight * slope.x - uTop * slope.y);
    vec3 q = uAt + uRadius * (uRight * p.x + uTop * p.y + uOut * bent);
    float up = dot(q - uLand, UP);
    vUp = max(up, 0.) / uRadius;
    if (up < 0.) q -= UP * up * uHeld;
    if (uShadow > .5) q += -UP * max(up, 0.) + (vec3(.16, 0., 0.) + AWAY * .1) * max(up, 0.);
    gl_Position = seen(q);
  }`;
const PAPER = `${HEAD}${LOOKUPS}
  in vec2 vP; in vec3 vOut; out vec4 color;
  void main() {
    vec4 t = sharpAt(vP);
    float light = 1. - .62 * max(0., .74 - abs(dot(normalize(vOut), normalize(vec3(-.25, .62, .74)))));
    color = vec4(t.rgb * mix(vec3(.62, .77, .9), vec3(1.), light), t.a);
  }`;
// The higher the flake, the softer and fainter its shadow.
const SHADOW = `${HEAD}${LOOKUPS}
  uniform float uDeep; in vec2 vP; in float vUp; out vec4 color;
  void main() {
    vec4 f = fieldAt(vP);
    float k = clamp(vUp * 1.1, 0., 2.);
    float a = uDeep * (k < 1. ? mix(f.g, f.b, k) : mix(f.b, f.a, k - 1.)) / (1. + k * .9);
    color = vec4(vec3(.07, .2, .32) * a, a);
  }`;
// Melting: the flake's outline softens and closes over, from the points inward, until it is a pool. Drying shrinks the pool.
const MELTING = `${HEAD}${SPACE}${LOOKUPS}
  uniform float uMelt, uDry, uTurn; in vec2 vP; out vec4 color;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float pool(vec2 p) { return .5 + (.8 + .26 * (noise(p * 1.9 + 3.) - .5) + .1 * (noise(p * 5. + 9.) - .5) - length(p)) * .95; }
  // How far it has melted here, from 0 to 1.
  float stage(vec2 p) {
    return clamp(uMelt * 1.75 - .75 * (1. - smoothstep(0., 1., length(p))) + (noise(p * 4.) - .5) * .16 * smoothstep(0., .1, uMelt), 0., 1.);
  }
  float dried(vec2 p) { return uDry * (.95 + .3 * (noise(p * 3.3 + 1.) - .5)); }
  // How thick the water or paper is here: 0 at its edge.
  float thick(vec2 p, float s) {
    vec4 f = fieldAt(p);
    float v = mix(f.r, f.g, smoothstep(0., .22, s));
    v = mix(v, f.b * 1.12, smoothstep(.15, .5, s));
    v = mix(v, max(f.a * 1.1, pool(p)), smoothstep(.4, 1., s));
    return v - .5 - dried(p);
  }
  void main() {
    float s = stage(vP), h = thick(vP, s), w = max(fwidth(h), .004), wet = smoothstep(-w, w, h);
    vec4 flake = sharpAt(vP);
    float whole = 1. - smoothstep(0., .06, s);
    // The dark mark that the pool leaves as it dries.
    float mark = .13 * smoothstep(0., .12, h + dried(vP)) * smoothstep(.35, .9, s) * (1. - smoothstep(.45, 1., uDry));
    vec4 over = flake * whole;
    if (wet > 0.) {
      vec2 e = vec2(.02, 0.);
      vec2 slope = vec2(thick(vP + e.xy, s) - thick(vP - e.xy, s), thick(vP + e.yx, s) - thick(vP - e.yx, s)) / (2. * e.x);
      float c = cos(uTurn), n = sin(uTurn);
      slope = vec2(slope.x * c - slope.y * n, slope.x * n + slope.y * c);
      float rim = 1. - smoothstep(0., .2, h);
      vec3 bounce = reflect(vec3(0., 0., -1.), normalize(UP - (vec3(slope.x, 0., 0.) + AWAY * slope.y) * rim * .75));
      float shine = pow(max(dot(bounce, SUN), 0.), 38.);
      float a = mix(.42, .66, rim);
      vec4 water = vec4(mix(vec3(.24, .45, .6), vec3(.86, .94, 1.), smoothstep(-.2, 1., bounce.y) * .75) * a, a);
      water = min(water + vec4(shine * .95 * (1. - a * .3)), vec4(1.));
      // Paper that soaks through.
      float dry = 1. - smoothstep(.02, .3, s);
      vec4 pulp = vec4(min(mix(vec3(.85, .92, .97), vec3(1.), dry) + shine * .3 * (1. - dry), vec3(1.)), 1.) * mix(.8, 1., dry);
      over = mix(mix(pulp, water, smoothstep(.22, .78, s)) * wet, flake, whole);
    }
    color = over + vec4(vec3(.1, .27, .4) * mark, mark) * (1. - over.a);
  }`;
const SNOW = `${HEAD}${SPACE}
  layout(location=0) in vec4 at;
  void main() { gl_Position = seen(at.xyz); gl_PointSize = uDpr * at.w * uFar / (uFar - at.z); }`;
const FLECK = `${HEAD}uniform float uShow; out vec4 color;
  void main() { color = vec4(uShow * (1. - smoothstep(.35, 1., length(gl_PointCoord - .5) * 2.))); }`;
const MIST = `${HEAD}${SPACE}
  layout(location=0) in vec4 at; layout(location=1) in float strength; out float vA;
  void main() { gl_Position = seen(at.xyz); gl_PointSize = min(uDpr * at.w, 500.); vA = strength; }`;
const WISP = `${HEAD}in float vA; out vec4 color;
  void main() { float d = length(gl_PointCoord - .5) * 2.; color = vec4(vA * pow(max(0., 1. - d * d), 2.)); }`;
const SHADERS = { paper: [SHEET, PAPER], shadow: [SHEET, SHADOW], melting: [SHEET, MELTING], snow: [SNOW, FLECK], mist: [MIST, WISP] };

// ---- The pictures of the flake ----

/** A canvas to draw a flake on, `half` mm from its middle to its side. With `rows`, only so many pixels of it at a time. */
function drawingOf({ size, half }, rows = size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = rows;
  const ctx = canvas.getContext('2d', { willReadFrequently: rows === size });
  /** Clear it and draw. `from` is the row of the whole picture that is at the top. */
  return (draw, from = 0) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, rows);
    ctx.translate(size / 2, size / 2 - from);
    ctx.scale(size / 2 / half, size / 2 / half);
    ctx.rotate(-Math.PI / 2); // a point of the flake at the top, as on the page
    ctx.save();
    draw(ctx);
    ctx.restore();
    return ctx;
  };
}

/** Draw the flake as the page does. There, lines are so many points wide, and `scale` is points for each mm. */
function drawFlake(ctx, shape, { scale, grain }) {
  ctx.fillStyle = '#fff';
  ctx.fill(shape, 'evenodd');
  ctx.save();
  ctx.clip(shape, 'evenodd');
  if (grain?.naturalWidth) {
    ctx.fillStyle = ctx.createPattern(grain, 'repeat');
    ctx.fillStyle.setTransform(new DOMMatrix().scale(48 / grain.naturalWidth)); // as #texture
    ctx.fillRect(-101, -101, 202, 202);
  }
  ctx.fillStyle = 'rgb(27 90 135 / .045)';
  ctx.fill(new Path2D(facets));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#5a7286';
  ctx.lineWidth = 1.4 / scale;
  ctx.setLineDash([4 / scale, 5 / scale]);
  ctx.stroke(new Path2D(creases));
  ctx.restore();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#3d5c74';
  ctx.lineWidth = 1.6 / scale;
  ctx.stroke(shape);
}

/** Three passes of a running mean, each way, are close to a smooth blur. It stops after each of the six. */
function* blur(from, radius) {
  const { size } = FIELD;
  const spare = [new Float32Array(size * size), new Float32Array(size * size)];
  let a = from;
  for (let pass = 0; pass < 6; pass++) {
    const b = spare[pass % 2];
    const [step, line] = pass % 2 ? [size, 1] : [1, size];
    for (let start = 0; start < size * line; start += line) {
      let sum = 0;
      for (let i = -radius; i < size; i++) {
        if (i + radius < size) sum += a[start + (i + radius) * step];
        if (i > radius) sum -= a[start + (i - radius - 1) * step];
        if (i >= 0) b[start + i * step] = sum / (2 * radius + 1);
      }
    }
    a = b;
    yield;
  }
  return a;
}

// ---- The scene ----

const { random } = Math;
/** Light snow. It falls all over the scene, and some of it in front of the flake. */
const makeSpecks = ({ width, height, radius, high }) => Array.from({ length: SPECKS }, () => {
  const front = random() < 0.35;
  const top = high + height * 0.75;
  return {
    front, top, x: (random() - 0.5) * width * 1.7, deep: front ? -radius * (0.4 + random() * 1.3) : radius * (0.2 + random() * 3),
    from: random() * top, speed: 45 + random() * 45, rate: 0.6 + random(), phase: random() * 6, size: 3 + random() * 5,
  };
});
/** What rises from the pool as it dries. */
const makeWisps = () => Array.from({ length: WISPS }, () => ({
  born: random() * (TIMES.dried - TIMES.dries) * 0.5, life: 0.8 + random() * 0.4, lift: 0.6 + random() * 0.6, angle: random() * 2 * Math.PI, out: Math.sqrt(random()) * 0.7,
}));

/**
 * The scene on this canvas. Nothing is made until `wake`. `lost` is called when the browser takes the graphics away, and
 * `restored` when it gives them back, after which all has to be prepared again.
 */
export function createScene(canvas, { lost, restored }) {
  let gl = null;
  let kit = null; // the programs, buffers and textures, while there are graphics
  let ready = ''; // the path of the flake they hold
  let now = null; // the scene under way
  let frame = 0;

  /** Make the graphics, if they are not there. Says whether this device has them. */
  function wake() {
    if (!gl) {
      canvas.width = canvas.height = 1;
      gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
    }
    if (!gl || gl.isContextLost()) return false;
    kit ??= makeKit();
    return true;
  }

  function makeKit() {
    const [corners, squares] = [[], []];
    for (let y = 0; y <= GRID; y++) {
      for (let x = 0; x <= GRID; x++) {
        corners.push((x / GRID) * 2 - 1, (y / GRID) * 2 - 1);
        if (x === GRID || y === GRID) continue;
        const i = y * (GRID + 1) + x;
        const below = i + GRID + 1;
        squares.push(i, i + 1, below, i + 1, below + 1, below);
      }
    }
    const sheet = pointsOf([2]);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(squares), gl.STATIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return { programs: {}, sheet, corners: squares.length, flecks: pointsOf([4]), puffs: pointsOf([4, 1]) };
  }

  /** A buffer of points with so many numbers each, in groups of these sizes. */
  function pointsOf(groups) {
    const array = gl.createVertexArray();
    const buffer = gl.createBuffer();
    const each = groups.reduce((a, b) => a + b);
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    let from = 0;
    groups.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, each * 4, from * 4);
      from += size;
    });
    return { array, buffer, each };
  }

  function makeProgram(shaders) {
    const program = gl.createProgram();
    [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((type, i) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, shaders[i]);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader); // when the program goes
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'no program');
    const places = {};
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const { name } = gl.getActiveUniform(program, i);
      places[name] = gl.getUniformLocation(program, name);
    }
    return { program, places };
  }

  /** Room for a square picture, and `levels` of smaller copies. */
  function makeTexture(unit, format, size, levels) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texStorage2D(gl.TEXTURE_2D, levels, format, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  /**
   * Get ready for a flake, one small step for each `next`, so that whatever moves meanwhile does not stutter. `d` is its path,
   * `scale` its size on the page in points for each mm, and `grain` the picture of the paper's fibres. It throws if the
   * device cannot do it.
   */
  function* prepare(d, { scale, grain }) {
    if (ready === d) return;
    ready = '';
    for (const [name, shaders] of Object.entries(SHADERS)) {
      if (kit.programs[name]) continue;
      kit.programs[name] = makeProgram(shaders);
      yield;
    }
    if (!kit.textures) {
      makeTexture(0, gl.RGBA16F, FIELD.size, 1);
      makeTexture(1, gl.RGBA8, SHARP.size, Math.floor(Math.log2(SHARP.size)) + 1);
      const finer = gl.getExtension('EXT_texture_filter_anisotropic');
      if (finer) gl.texParameterf(gl.TEXTURE_2D, finer.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      kit.textures = true;
    }
    while (grain && !grain.complete) yield;
    const shape = new Path2D(d);

    const rows = SHARP.size / SHARP.strips;
    const strip = drawingOf(SHARP, rows);
    for (let from = 0; from < SHARP.size; from += rows) {
      const { canvas: picture } = strip((ctx) => drawFlake(ctx, shape, { scale, grain }), from);
      gl.activeTexture(gl.TEXTURE1);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, from, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      yield;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.generateMipmap(gl.TEXTURE_2D);
    yield;

    const { size } = FIELD;
    const { data } = drawingOf(FIELD)((ctx) => ctx.fill(shape, 'evenodd')).getImageData(0, 0, size, size);
    yield;
    const copies = [new Float32Array(size * size)];
    for (let i = 0; i < size * size; i++) copies[0][i] = data[i * 4 + 3] / 255;
    yield;
    for (const radius of FIELD.blurs) copies.push(yield* blur(copies[0], radius));
    const part = new Float32Array((size * size * 4) / FIELD.strips);
    for (let k = 0; k < FIELD.strips; k++) {
      const from = (k * part.length) / 4;
      copies.forEach((copy, c) => { for (let i = 0; i < part.length / 4; i++) part[i * 4 + c] = copy[from + i]; });
      gl.activeTexture(gl.TEXTURE0);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, from / size, size, size / FIELD.strips, gl.RGBA, gl.FLOAT, part);
      yield;
    }
    // Some devices finish a program only when it first draws. That would show as a stutter in the scene.
    const place = layOut({ x: 0, y: 0, radius: 1, width: 1, height: 1 });
    const first = { place, height: 1, dpr: 1 };
    for (const name of ['paper', 'shadow', 'melting']) {
      drawSheet(name, first, pose(0, place), 1);
      yield;
    }
    for (const [name, points] of [['snow', kit.flecks], ['mist', kit.puffs]]) {
      use(name, first);
      drawPoints(points, Array(points.each).fill(0));
      yield;
    }
    // Asking for errors waits until all this is done, which holds up the page. So let it be done first.
    const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    do yield; while (!gl.isContextLost() && gl.getSyncParameter(done, gl.SYNC_STATUS) !== gl.SIGNALED);
    gl.deleteSync(done);
    if (gl.getError() || gl.isContextLost()) throw new Error('no room for the flake');
    ready = d;
  }

  // ---- One picture ----

  /** Take a program, and tell it these numbers and lists of numbers. */
  function use(name, { place, height, dpr }, values = {}) {
    const { program, places } = kit.programs[name];
    gl.useProgram(program);
    const all = {
      // What has been laid out keeps its place from the top of the window, whatever height that has now.
      uHalf: [place.width / 2, height / 2], uShift: (height - place.height) / height,
      uFar: place.far, uRadius: place.radius, uDpr: dpr, uLand: place.land, ...values,
    };
    for (const [key, value] of Object.entries(all)) {
      if (!places[key]) continue;
      const list = [value].flat();
      gl[`uniform${list.length}fv`](places[key], list);
    }
    if (places.uField) gl.uniform1i(places.uField, 0);
    if (places.uSharp) gl.uniform1i(places.uSharp, 1);
  }

  function drawSheet(name, scene, { at, right, top, out, turn, bend, held }, size, values) {
    use(name, scene, { uAt: at, uRight: right, uTop: top, uOut: out, uTurn: turn, uBend: bend, uHeld: held, uSize: size, uShadow: Number(name === 'shadow'), ...values });
    gl.bindVertexArray(kit.sheet.array);
    gl.drawElements(gl.TRIANGLES, kit.corners, gl.UNSIGNED_SHORT, 0);
  }

  function drawPoints({ array, buffer, each }, numbers) {
    if (!numbers.length) return;
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(numbers), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.POINTS, 0, numbers.length / each);
  }

  /** A place `x` to the right of where the flake lands, `up` from the ground and `deep` along it. */
  const from = ({ land }, x, up, deep) => land.map((v, i) => v + (i ? 0 : x) + UP[i] * up + AWAY[i] * deep);

  function drawSnow(scene, front) {
    const { t, place, specks } = scene;
    const numbers = [];
    for (const speck of specks) {
      if (speck.front !== front) continue;
      const up = (((speck.from - speck.speed * t) % speck.top) + speck.top) % speck.top;
      numbers.push(...from(place, speck.x + Math.sin(t * speck.rate + speck.phase) * 14, up, speck.deep), speck.size * smooth(0, 26, up));
    }
    use('snow', scene, { uShow: 0.85 * smooth(0.3, 1.8, t) * (1 - smooth(TIMES.ends - 1.2, TIMES.ends, t)) });
    drawPoints(kit.flecks, numbers);
  }

  function drawMist(scene, dry) {
    const { t, place, wisps } = scene;
    const { radius } = place;
    const numbers = [];
    for (const { born, life, lift, angle, out } of wisps) {
      const age = (t - TIMES.dries - born) / life;
      if (age <= 0 || age >= 1) continue;
      const r = out * radius * (1 - 0.35 * dry);
      const x = Math.cos(angle) * r + Math.sin(age * 5 + angle * 3) * radius * 0.12 * age;
      numbers.push(...from(place, x, radius * 1.5 * age * lift, Math.sin(angle) * r), radius * (0.35 + 0.6 * age), 0.17 * Math.sin(Math.PI * age) ** 1.5);
    }
    use('mist', scene);
    drawPoints(kit.puffs, numbers);
  }

  function draw(scene) {
    const { t, place } = scene;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const lying = pose(t, place);
    const melt = clamp((t - TIMES.melts) / (TIMES.melted - TIMES.melts));
    const dry = clamp((t - TIMES.dries) / (TIMES.dried - TIMES.dries));
    drawSnow(scene, false);
    drawSheet('shadow', scene, lying, 1.6, { uDeep: 0.34 * smooth(0.5, 2, t) * (1 - smooth(0, 0.5, melt)) });
    if (melt) drawSheet('melting', scene, lying, 1.6, { uMelt: melt, uDry: dry });
    else drawSheet('paper', scene, lying, SHARP.half / 100);
    if (dry) drawMist(scene, dry);
    drawSnow(scene, true);
  }

  // ---- From start to end ----

  /** Give the canvas the size of the window. */
  function fit() {
    now.dpr = Math.min(MOST_DPR, devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * now.dpr);
    canvas.height = Math.round(canvas.clientHeight * now.dpr);
    now.height = canvas.clientHeight;
  }

  /**
   * Let the flake fall that is prepared, from where it is on the page: `x` and `y` of its middle and its `radius`. `calm`
   * starts where it lies on the ground, with no snow. `during` is told the time at each frame, and `done` is called at the end, but not
   * if `end` ends it. Returns how much of the window stays free above the flake.
   */
  function start({ x, y, radius, calm, during, done }) {
    const place = layOut({ x, y, radius, width: canvas.clientWidth, height: canvas.clientHeight });
    now = { t: calm ? TIMES.lands : 0, place, specks: calm ? [] : makeSpecks(place), wisps: makeWisps() };
    fit();
    draw(now);
    let last = performance.now();
    const step = (time) => {
      now.t += clamp((time - last) / 1000, 0, LONGEST);
      last = time;
      if (now.t >= TIMES.ends) {
        done();
        return;
      }
      draw(now);
      frame = requestAnimationFrame(step);
      during(now.t);
    };
    frame = requestAnimationFrame(step);
    return place.room;
  }

  /** Stop, and give the memory for the picture back. */
  function end() {
    cancelAnimationFrame(frame);
    now = null;
    canvas.width = canvas.height = 1;
  }

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault(); // or it never comes back
    kit = null;
    ready = '';
    lost();
  });
  canvas.addEventListener('webglcontextrestored', restored);

  return { wake, prepare, isReady: (d) => Boolean(kit) && ready === d, start, end, fit: () => { if (now) fit(); } };
}
