import * as THREE from './vendor/three.module.min.js';

export const SCENE_META = {
  'golden-tree': { name: '星光螺旋树', en: 'Golden Spiral Tree', badge: '爆款粒子' },
  'aurora-tree': { name: '粉蓝光环树', en: 'Aurora Ring Tree', badge: '梦幻极光' },
  'reindeer-sleigh': { name: '麋鹿拉雪橇', en: 'Reindeer & Sleigh', badge: '飞跃雪夜' },
  'winter-cabin': { name: '厚雪小屋', en: 'Snowy Cottage', badge: '暖灯初雪' },
};

/* ==========================================================================
   Fine Stardust Particle Shader
   - tiny soft dots (CSS-px sized), depth fade so back particles recede,
     gentle twinkle — reads like the viral "particle Christmas tree" look.
   ========================================================================== */
export function createGlowParticleMaterial(pixelRatio) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uCenterZ: { value: -9.2 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aDrift;
      attribute float aTwinkle;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uCenterZ;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = color;
        vec3 pos = position;
        pos.y += sin(uTime * aSpeed + aPhase) * aDrift;

        float tw = 1.0 - aTwinkle * 0.5 * (1.0 + sin(uTime * aSpeed * 1.7 + aPhase * 2.3));

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        float depth = clamp((mv.z - (uCenterZ - 2.0)) / 4.0, 0.0, 1.0);
        vAlpha = tw * mix(0.26, 1.0, depth);

        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * (9.2 / max(-mv.z, 1.0)) * mix(0.82, 1.12, depth);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.06, d);
        a = a * a;
        gl_FragColor = vec4(vColor, a * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  });
}

/* ==========================================================================
   Helpers
   ========================================================================== */
const hexRGB = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const rand = (a, b) => a + Math.random() * (b - a);
const pickWeighted = (list) => {
  let r = Math.random();
  for (const [v, w] of list) {
    if ((r -= w) <= 0) return v;
  }
  return list[list.length - 1][0];
};

function P(arr, x, y, z, color, size = 2, o = {}) {
  arr.push({
    x, y, z,
    rgb: Array.isArray(color) ? color : hexRGB(color),
    k: o.k ?? 1,
    size,
    tw: o.tw ?? 0.22,
    sp: o.sp ?? rand(1.0, 2.6),
    dr: o.dr ?? 0,
  });
}

function buildPoints(arr, material) {
  const n = arr.length;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const phase = new Float32Array(n);
  const speed = new Float32Array(n);
  const drift = new Float32Array(n);
  const tw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = arr[i];
    pos[i * 3] = p.x;
    pos[i * 3 + 1] = p.y;
    pos[i * 3 + 2] = p.z;
    col[i * 3] = Math.min(1, p.rgb[0] * p.k);
    col[i * 3 + 1] = Math.min(1, p.rgb[1] * p.k);
    col[i * 3 + 2] = Math.min(1, p.rgb[2] * p.k);
    size[i] = p.size;
    phase[i] = Math.random() * Math.PI * 2;
    speed[i] = p.sp;
    drift[i] = p.dr;
    tw[i] = p.tw;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  g.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
  g.setAttribute('aDrift', new THREE.BufferAttribute(drift, 1));
  g.setAttribute('aTwinkle', new THREE.BufferAttribute(tw, 1));
  return new THREE.Points(g, material);
}

/** Height of the snow floor mesh inside the globe (matches globe.js) */
export function floorY(x, z) {
  const R = 1.79;
  const rr = Math.min(1, (x * x + z * z) / (R * R));
  return -1.42 + (1 - rr) * 0.16 + Math.sin(x * 2.4) * Math.cos(z * 2.2) * 0.04;
}

function addGroundSparkles(arr, n = 420) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 1.7;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    P(arr, x, floorY(x, z) + 0.012, z, Math.random() < 0.2 ? '#ffe9b0' : '#dff0ff', rand(1.2, 2.2), { k: rand(0.45, 0.9), tw: 0.75 });
  }
}

function addSkyStars(arr, n = 46) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const y = rand(0.55, 1.75);
    const rr = Math.sqrt(Math.max(0, 2.0 * 2.0 - y * y)) * rand(0.7, 0.98);
    P(arr, Math.cos(a) * rr, y, Math.sin(a) * rr, Math.random() < 0.3 ? '#ffe7a8' : '#ffffff', rand(1.2, 2.4), { k: rand(0.5, 1), tw: 0.85 });
  }
}

function addStar(arr, cx, cy, cz, R, fillHex, edgeHex, opts = {}) {
  const inner = R * 0.42;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const ang = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 === 0 ? R : inner;
    pts.push([Math.cos(ang) * r, Math.sin(ang) * r]);
  }
  const inside = (x, y) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const fillN = opts.fillN ?? 420;
  let made = 0;
  while (made < fillN) {
    const x = rand(-R, R);
    const y = rand(-R, R);
    if (!inside(x, y)) continue;
    made++;
    const centerBoost = 1 - Math.hypot(x, y) / R;
    P(arr, cx + x, cy + y, cz + rand(-0.015, 0.015), fillHex, rand(1.6, 2.4), { k: 0.55 + centerBoost * 0.6, tw: 0.2 });
  }
  for (let i = 0; i < 10; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % 10];
    for (let s = 0; s < 16; s++) {
      const t = s / 16;
      P(arr, cx + x1 + (x2 - x1) * t, cy + y1 + (y2 - y1) * t, cz, edgeHex, 2.2, { k: 1.0, tw: 0.3 });
    }
  }
  // glint rays + soft halo
  const rayLen = R * 2.1;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let s = 1; s <= 14; s++) {
      const t = s / 14;
      P(arr, cx + dx * (R * 0.4 + t * rayLen), cy + dy * (R * 0.4 + t * rayLen), cz, edgeHex, 1.8 - t * 0.6, { k: 0.9 * (1 - t), tw: 0.5 });
    }
  }
  for (let i = 0; i < 6; i++) {
    P(arr, cx, cy, cz, edgeHex, 16 + i * 6, { k: 0.06, tw: 0.15 });
  }
}

function addSphere(arr, cx, cy, cz, r, n, colorFn, size = 1.8, opts = {}) {
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1;
    const th = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const nx = s * Math.cos(th);
    const ny = u;
    const nz = s * Math.sin(th);
    const res = colorFn(nx, ny, nz);
    if (!res) continue;
    const [hex, k] = res;
    P(arr, cx + nx * r, cy + ny * r, cz + nz * r, hex, size, { k, tw: opts.tw ?? 0.2 });
  }
}

function addLine(arr, a, b, n, hex, size = 1.8, k = 1, tw = 0.2) {
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    P(arr, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, hex, size, { k, tw });
  }
}

function addBezier(arr, a, c, b, n, hex, size = 1.6, k = 1) {
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const it = 1 - t;
    P(
      arr,
      it * it * a[0] + 2 * it * t * c[0] + t * t * b[0],
      it * it * a[1] + 2 * it * t * c[1] + t * t * b[1],
      it * it * a[2] + 2 * it * t * c[2] + t * t * b[2],
      hex, size, { k, tw: 0.35 }
    );
  }
}

/** Particle gift box with ribbon cross and bow */
function addGift(arr, cx, y0, cz, w, h, d, boxHex, ribHex, rotY = 0) {
  const cs = Math.cos(rotY);
  const sn = Math.sin(rotY);
  const put = (lx, ly, lz, hex, size, k) => {
    P(arr, cx + lx * cs - lz * sn, y0 + ly, cz + lx * sn + lz * cs, hex, size, { k, tw: 0.15 });
  };
  const area = 2 * (w * h + d * h) + w * d;
  const n = Math.floor(area * 5200);
  for (let i = 0; i < n; i++) {
    const f = Math.random() * area;
    let lx; let ly; let lz;
    if (f < w * h) { lx = rand(-w / 2, w / 2); ly = rand(0, h); lz = d / 2; }
    else if (f < 2 * w * h) { lx = rand(-w / 2, w / 2); ly = rand(0, h); lz = -d / 2; }
    else if (f < 2 * w * h + d * h) { lx = w / 2; ly = rand(0, h); lz = rand(-d / 2, d / 2); }
    else if (f < 2 * (w * h + d * h)) { lx = -w / 2; ly = rand(0, h); lz = rand(-d / 2, d / 2); }
    else { lx = rand(-w / 2, w / 2); ly = h; lz = rand(-d / 2, d / 2); }
    const rib = Math.abs(lx) < w * 0.09 || Math.abs(lz) < d * 0.09;
    put(lx, ly, lz, rib ? ribHex : boxHex, rib ? 1.9 : 1.6, rib ? 1.0 : 0.72);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      put(side * (0.035 + Math.cos(a) * 0.03), h + 0.03 + Math.sin(a) * 0.022, 0, ribHex, 1.8, 1.0);
    }
  }
}

/** Snowy particle pine with snow-laden boughs and tiny lights */
function addPine(arr, x, z, h, r, opts = {}) {
  const y0 = floorY(x, z) - 0.02;
  const tiers = 4;
  const green = opts.green ?? ['#1f8a55', '#2fae6a', '#3cc77d'];
  // trunk
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2;
    P(arr, x + Math.cos(a) * r * 0.08, y0 + rand(0, h * 0.12), z + Math.sin(a) * r * 0.08, '#7b4a26', 1.5, { k: 0.7 });
  }
  const area = Math.PI * r * h;
  const n = Math.floor(area * (opts.density ?? 3600));
  for (let i = 0; i < n; i++) {
    const tg = 1 - Math.sqrt(Math.random());
    const j = Math.min(tiers - 1, Math.floor(tg * tiers));
    const local = tg * tiers - j;
    const env = r * (1 - tg);
    const rad = env * (0.72 + 0.28 * (1 - local)) * rand(0.95, 1.03);
    const a = Math.random() * Math.PI * 2;
    const y = y0 + h * 0.1 + tg * h * 0.9;
    // snow sits on the upper side of each bough tier and on the rim
    const snowy = local > 0.62 || (local < 0.12 && Math.random() < 0.55) || Math.random() < 0.12;
    if (snowy) {
      P(arr, x + Math.cos(a) * rad, y + 0.008, z + Math.sin(a) * rad, Math.random() < 0.3 ? '#cfe6ff' : '#f2f8ff', rand(1.5, 2.1), { k: rand(0.62, 0.9), tw: 0.25 });
    } else {
      P(arr, x + Math.cos(a) * rad, y, z + Math.sin(a) * rad, green[i % green.length], rand(1.4, 1.9), { k: rand(0.55, 0.85), tw: 0.15 });
    }
  }
  if (opts.lights !== false) {
    const lights = ['#ff5468', '#ffd25c', '#5cc8ff', '#7cf0a0'];
    const ln = Math.floor(h * 22);
    for (let i = 0; i < ln; i++) {
      const tg = rand(0.06, 0.85);
      const rad = r * (1 - tg) * 0.92;
      const a = Math.random() * Math.PI * 2;
      P(arr, x + Math.cos(a) * rad, y0 + h * 0.1 + tg * h * 0.9, z + Math.sin(a) * rad, lights[i % lights.length], 2.4, { k: 1, tw: 0.75 });
    }
  }
  if (opts.star) {
    addStar(arr, x, y0 + h + 0.05, z, 0.06, '#fff1c0', '#ffd25c', { fillN: 60 });
  }
}

/* ==========================================================================
   Scene 1 · 星光螺旋树 — viral golden particle tree
   ========================================================================== */
function buildGoldenSpiralTree(material) {
  const group = new THREE.Group();
  const arr = [];

  const baseY = floorY(0, 0) - 0.01;
  const H = 2.5;
  const R = 1.02;
  const tiers = 6;
  const yAt = (t) => baseY + 0.16 + t * H;
  const env = (t) => R * Math.pow(1 - t, 1.02);
  const surf = (t) => {
    const local = (t * tiers) % 1;
    return env(t) * (0.74 + 0.26 * (1 - local));
  };

  // trunk
  for (let i = 0; i < 120; i++) {
    const a = Math.random() * Math.PI * 2;
    P(arr, Math.cos(a) * 0.07, rand(baseY, baseY + 0.2), Math.sin(a) * 0.07, '#8a5528', 1.5, { k: 0.7 });
  }

  // foliage surface — dense fine stardust
  const palette = [
    ['#f6c04f', 0.34],
    ['#ffd98a', 0.18],
    ['#1fb36f', 0.2],
    ['#3fd690', 0.1],
    ['#fff3d6', 0.13],
    ['#ff5a62', 0.05],
  ];
  for (let i = 0; i < 9200; i++) {
    const t = 1 - Math.sqrt(Math.random());
    const r = surf(t) * rand(0.965, 1.03);
    const a = Math.random() * Math.PI * 2;
    P(arr, Math.cos(a) * r, yAt(t), Math.sin(a) * r, pickWeighted(palette), rand(1.3, 2.1), { k: rand(0.6, 0.95), tw: 0.3 });
  }
  // dim inner body for volume
  for (let i = 0; i < 1400; i++) {
    const t = 1 - Math.sqrt(Math.random());
    const r = surf(t) * Math.sqrt(Math.random()) * 0.85;
    const a = Math.random() * Math.PI * 2;
    P(arr, Math.cos(a) * r, yAt(t), Math.sin(a) * r, '#2fbf7a', 1.4, { k: 0.28, tw: 0.1 });
  }
  // bright tier rims
  for (let j = 0; j < tiers; j++) {
    const t = j / tiers + 0.002;
    const r = env(t);
    const n = Math.floor(320 * (1 - t) + 50);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.01, 0.01);
      P(arr, Math.cos(a) * r, yAt(t) - 0.012 + Math.sin(a * 9) * 0.008, Math.sin(a) * r, i % 3 === 0 ? '#fff5dc' : '#ffcc5c', 1.9, { k: 0.95, tw: 0.4 });
    }
  }
  // double-helix light garlands
  for (let s = 0; s < 2; s++) {
    const n = 1300;
    for (let i = 0; i < n; i++) {
      const t = 0.015 + (i / n) * 0.95;
      const r = env(t) * 0.9 + 0.045;
      const a = s * Math.PI + t * Math.PI * 2 * 5.2;
      P(arr, Math.cos(a) * r, yAt(t) + rand(-0.006, 0.006), Math.sin(a) * r, s === 0 ? '#fff6dc' : '#ffc657', s === 0 ? 2.2 : 2.0, { k: 1, tw: 0.55 });
    }
  }
  // jewel baubles
  const baubleCols = ['#ff3b4e', '#ffcc4a', '#ffffff', '#ff6f7d'];
  for (let i = 0; i < 30; i++) {
    const t = 0.05 + (i / 30) * 0.8;
    const r = surf(t) + 0.03;
    const a = i * 2.39996;
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const cy = yAt(t);
    const col = baubleCols[i % baubleCols.length];
    addSphere(arr, cx, cy, cz, 0.045, 46, (nx, ny) => [col, 0.6 + Math.max(0, ny) * 0.5], 1.5);
    P(arr, cx, cy, cz, col, 3.2, { k: 1, tw: 0.4 });
    P(arr, cx, cy, cz, col, 11, { k: 0.12, tw: 0.2 });
  }
  // star topper
  addStar(arr, 0, yAt(1) + 0.08, 0, 0.19, '#fff3c4', '#ffd25c');

  // gifts
  addGift(arr, -0.62, baseY, 0.5, 0.28, 0.22, 0.28, '#e2404c', '#ffe08a', 0.4);
  addGift(arr, 0.58, baseY, 0.45, 0.24, 0.2, 0.24, '#2fae6a', '#ffe08a', -0.5);
  addGift(arr, 0.12, baseY, -0.68, 0.26, 0.2, 0.26, '#e89b3c', '#fff1cc', 0.2);
  addGift(arr, -0.3, baseY, 0.78, 0.18, 0.15, 0.18, '#5cb8ff', '#ffffff', -0.2);

  // halo rings on the floor
  for (const [r, hex] of [[1.18, '#ffe3a0'], [1.36, '#ffc95c']]) {
    for (let i = 0; i < 260; i++) {
      const a = (i / 260) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      P(arr, x, floorY(x, z) + 0.015, z, hex, 1.6, { k: 0.7, tw: 0.5 });
    }
  }
  addGroundSparkles(arr);
  addSkyStars(arr);

  const pts = buildPoints(arr, material);
  group.add(pts);
  return {
    group,
    update(time) {
      pts.rotation.y = time * 0.25;
    },
  };
}

/* ==========================================================================
   Scene 2 · 粉蓝光环树 — stacked luminous rings (a different tree style)
   ========================================================================== */
function buildAuroraRingTree(material) {
  const group = new THREE.Group();
  const arr = [];

  const baseY = floorY(0, 0) - 0.01;
  const H = 2.5;
  const R = 1.05;
  const rings = 20;
  const cBottom = new THREE.Color('#6fe3ff');
  const cMid = new THREE.Color('#c7a4ff');
  const cTop = new THREE.Color('#ff9fd0');
  const tmp = new THREE.Color();
  const grad = (t) => {
    if (t < 0.5) tmp.copy(cBottom).lerp(cMid, t * 2);
    else tmp.copy(cMid).lerp(cTop, (t - 0.5) * 2);
    return [tmp.r, tmp.g, tmp.b];
  };

  // stacked rings, each a dense ribbon of light
  for (let j = 0; j < rings; j++) {
    const t = j / (rings - 1);
    const y = baseY + 0.12 + t * (H - 0.22);
    const r = R * Math.pow(1 - t, 1.0) * 0.96 + 0.05;
    const n = Math.floor(90 + r * 520);
    const col = grad(t);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const wob = Math.sin(a * 6 + j) * 0.012;
      for (let k = 0; k < 2; k++) {
        const rr = r + wob + rand(-0.012, 0.012);
        P(arr, Math.cos(a) * rr, y + rand(-0.01, 0.01), Math.sin(a) * rr, col, rand(1.4, 2.0), { k: rand(0.6, 0.95), tw: 0.35 });
      }
      if (i % 9 === 0) {
        P(arr, Math.cos(a) * r, y, Math.sin(a) * r, '#ffffff', 2.4, { k: 0.9, tw: 0.8 });
      }
    }
  }
  // light curtains dripping between rings
  for (let i = 0; i < 1600; i++) {
    const t = Math.random() * 0.95;
    const r = R * (1 - t) * 0.96 + 0.05;
    const a = Math.random() * Math.PI * 2;
    P(arr, Math.cos(a) * r, baseY + 0.12 + t * (H - 0.22), Math.sin(a) * r, grad(t), 1.3, { k: 0.35, tw: 0.2 });
  }
  // glowing core column
  for (let i = 0; i < 500; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.05;
    P(arr, Math.cos(a) * r, rand(baseY, baseY + H - 0.1), Math.sin(a) * r, '#d8f4ff', 1.5, { k: 0.45, tw: 0.3 });
  }
  // spiral ribbon wrapping the rings
  for (let i = 0; i < 1400; i++) {
    const t = i / 1400;
    const r = R * (1 - t) * 0.96 + 0.1;
    const a = t * Math.PI * 2 * 4.2;
    P(arr, Math.cos(a) * r, baseY + 0.12 + t * (H - 0.22), Math.sin(a) * r, i % 2 ? '#ffffff' : '#ffd6ec', 2.0, { k: 0.95, tw: 0.6 });
  }
  // pearl ornaments
  for (let i = 0; i < 24; i++) {
    const t = 0.06 + (i / 24) * 0.8;
    const r = R * (1 - t) * 0.96 + 0.07;
    const a = i * 2.39996;
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const cy = baseY + 0.12 + t * (H - 0.22);
    const col = i % 2 ? '#ffffff' : '#ffb6dc';
    addSphere(arr, cx, cy, cz, 0.04, 36, (nx, ny) => [col, 0.6 + Math.max(0, ny) * 0.4], 1.4);
    P(arr, cx, cy, cz, col, 10, { k: 0.1 });
  }
  addStar(arr, 0, baseY + H + 0.06, 0, 0.18, '#f2fdff', '#9ff0ff');

  // crystal floor ring
  for (let i = 0; i < 300; i++) {
    const a = (i / 300) * Math.PI * 2;
    const r = 1.22 + (i % 2) * 0.14;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    P(arr, x, floorY(x, z) + 0.015, z, i % 2 ? '#ffb8dc' : '#99ecff', 1.6, { k: 0.7, tw: 0.5 });
  }
  addGift(arr, -0.6, baseY, 0.48, 0.24, 0.2, 0.24, '#8fd8ff', '#ffffff', 0.3);
  addGift(arr, 0.56, baseY, 0.5, 0.26, 0.2, 0.26, '#ff9fd0', '#ffffff', -0.4);
  addGroundSparkles(arr);
  addSkyStars(arr);

  const pts = buildPoints(arr, material);
  group.add(pts);
  return {
    group,
    update(time) {
      pts.rotation.y = -time * 0.22;
    },
  };
}

/* ==========================================================================
   Scene 3 · 麋鹿拉雪橇 — crisp silhouettes sampled from hand-drawn shapes
   ========================================================================== */
function sampleSilhouette(arr, draw, { w, h, scale, ox, oy, oz = 0, fillStep = 5, edgeStep = 2, thick = 0.05 }) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  draw(ctx);
  const data = ctx.getImageData(0, 0, w, h).data;
  const A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : data[(y * w + x) * 4 + 3]);
  const isEdge = (x, y) => A(x - 3, y) < 110 || A(x + 3, y) < 110 || A(x, y - 3) < 110 || A(x, y + 3) < 110;
  const emit = (fx, fy, edge) => {
    const ix = Math.min(w - 1, fx | 0);
    const iy = Math.min(h - 1, fy | 0);
    const idx = (iy * w + ix) * 4;
    const rgb = [data[idx] / 255, data[idx + 1] / 255, data[idx + 2] / 255];
    P(arr, ox + (fx - w / 2) * scale, oy + (h / 2 - fy) * scale, oz + rand(-thick, thick) * (edge ? 0.4 : 1), rgb,
      edge ? rand(1.6, 2.1) : rand(1.4, 1.8), { k: edge ? 1.05 : 0.6, tw: edge ? 0.3 : 0.15 });
  };
  for (let y = 0; y < h; y += fillStep) {
    for (let x = 0; x < w; x += fillStep) {
      const fx = x + Math.random() * fillStep;
      const fy = y + Math.random() * fillStep;
      if (A(fx | 0, fy | 0) < 110) continue;
      if (!isEdge(fx | 0, fy | 0)) emit(fx, fy, false);
    }
  }
  for (let y = 0; y < h; y += edgeStep) {
    for (let x = 0; x < w; x += edgeStep) {
      const fx = x + Math.random() * edgeStep;
      const fy = y + Math.random() * edgeStep;
      if (A(fx | 0, fy | 0) < 110) continue;
      if (isEdge(fx | 0, fy | 0)) emit(fx, fy, true);
    }
  }
}

function drawReindeer(ctx, rudolph) {
  const body = '#d9944c';
  const light = '#f5c98a';
  const antler = '#fff0c8';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // legs (behind body)
  const leg = (pts, w1, w2, col) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w1;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.stroke();
    ctx.lineWidth = w2;
    ctx.beginPath();
    ctx.moveTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.stroke();
    ctx.fillStyle = '#fbe2b0';
    ctx.beginPath();
    ctx.arc(pts[2][0], pts[2][1], w2 * 0.6, 0, Math.PI * 2);
    ctx.fill();
  };
  leg([[300, 212], [322, 252], [340, 286]], 14, 9, '#b87838');
  leg([[186, 214], [172, 256], [158, 288]], 14, 9, '#b87838');
  leg([[318, 206], [352, 236], [386, 246]], 15, 10, body);
  leg([[170, 208], [140, 238], [106, 248]], 15, 10, body);

  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(240, 192, 92, 40, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(312, 180, 40, 36, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(166, 190, 42, 37, 0, 0, Math.PI * 2); ctx.fill();
  // belly highlight
  ctx.fillStyle = light;
  ctx.beginPath(); ctx.ellipse(250, 214, 62, 13, -0.06, 0, Math.PI * 2); ctx.fill();
  // neck
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(296, 168); ctx.lineTo(332, 96); ctx.lineTo(362, 104); ctx.lineTo(340, 188);
  ctx.closePath(); ctx.fill();
  // head + snout
  ctx.beginPath(); ctx.ellipse(372, 94, 34, 19, 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(398, 107, 17, 12, 0.35, 0, Math.PI * 2); ctx.fill();
  // ear
  ctx.beginPath(); ctx.ellipse(348, 80, 15, 6, -0.6, 0, Math.PI * 2); ctx.fill();
  // tail
  ctx.fillStyle = '#fff2dc';
  ctx.beginPath(); ctx.ellipse(126, 172, 15, 8, -0.5, 0, Math.PI * 2); ctx.fill();

  // antlers
  ctx.strokeStyle = antler;
  ctx.lineWidth = 6;
  const branch = (pts) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 3) ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    else ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.stroke();
  };
  branch([[356, 78], [340, 42], [316, 22]]);
  ctx.lineWidth = 5;
  branch([[346, 54], [364, 30]]);
  branch([[334, 38], [340, 12]]);
  branch([[324, 28], [300, 30]]);
  ctx.lineWidth = 6;
  branch([[368, 76], [366, 40], [352, 12]]);
  ctx.lineWidth = 5;
  branch([[366, 48], [388, 32]]);
  branch([[360, 30], [378, 14]]);

  // harness band + collar
  ctx.strokeStyle = '#e2323f';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(282, 156); ctx.quadraticCurveTo(268, 192, 284, 228); ctx.stroke();
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(306, 148); ctx.lineTo(344, 160); ctx.stroke();
  ctx.fillStyle = '#ffd45a';
  for (const [bx, by] of [[278, 172], [276, 196], [280, 218]]) {
    ctx.beginPath(); ctx.arc(bx, by, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(326, 170, 7, 0, Math.PI * 2); ctx.fill();

  // nose
  ctx.fillStyle = rudolph ? '#ff2a3a' : '#9a6a3c';
  ctx.beginPath(); ctx.arc(412, 110, rudolph ? 9 : 6, 0, Math.PI * 2); ctx.fill();

  // eye (punched out)
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath(); ctx.arc(372, 88, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}

function drawSleigh(ctx) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // gift sack
  ctx.fillStyle = '#c08048';
  ctx.beginPath(); ctx.ellipse(186, 112, 66, 60, -0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(170, 58); ctx.lineTo(200, 58); ctx.lineTo(214, 34); ctx.lineTo(158, 36); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(166, 58); ctx.lineTo(204, 58); ctx.stroke();
  // presents peeking out
  const box = (x, y, w, h, col, rib) => {
    ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = rib; ctx.fillRect(x + w / 2 - 4, y, 8, h); ctx.fillRect(x, y + h / 2 - 4, w, 8);
  };
  box(236, 86, 56, 50, '#2fae6a', '#ffd36a');
  box(268, 112, 40, 36, '#ff9f2e', '#e2323f');
  box(120, 92, 40, 36, '#5cb8ff', '#ffffff');

  // Santa
  ctx.fillStyle = '#e3343c';
  ctx.beginPath(); ctx.ellipse(350, 136, 38, 44, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd36a'; ctx.fillRect(314, 146, 72, 9);
  ctx.fillStyle = '#ffd7b8';
  ctx.beginPath(); ctx.arc(356, 80, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(362, 100, 20, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e3343c';
  ctx.beginPath(); ctx.moveTo(336, 70); ctx.lineTo(376, 66); ctx.lineTo(400, 34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(334, 64, 44, 9);
  ctx.beginPath(); ctx.arc(402, 32, 8, 0, Math.PI * 2); ctx.fill();
  // arm holding reins
  ctx.strokeStyle = '#e3343c'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(366, 124); ctx.lineTo(398, 140); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(402, 142, 7, 0, Math.PI * 2); ctx.fill();

  // sleigh body
  ctx.fillStyle = '#d0222f';
  ctx.beginPath();
  ctx.moveTo(72, 250);
  ctx.lineTo(70, 150);
  ctx.quadraticCurveTo(62, 90, 94, 78);
  ctx.quadraticCurveTo(122, 72, 124, 112);
  ctx.lineTo(128, 160);
  ctx.lineTo(380, 170);
  ctx.quadraticCurveTo(430, 172, 446, 140);
  ctx.quadraticCurveTo(462, 108, 494, 118);
  ctx.quadraticCurveTo(516, 130, 498, 154);
  ctx.quadraticCurveTo(470, 242, 400, 252);
  ctx.closePath();
  ctx.fill();
  // gold trim & scrolls
  ctx.strokeStyle = '#ffd36a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(70, 150);
  ctx.quadraticCurveTo(62, 90, 94, 78);
  ctx.quadraticCurveTo(122, 72, 124, 112);
  ctx.lineTo(128, 160);
  ctx.lineTo(380, 170);
  ctx.quadraticCurveTo(430, 172, 446, 140);
  ctx.quadraticCurveTo(462, 108, 494, 118);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(160, 210, 20, 0.3, Math.PI * 1.7); ctx.stroke();
  ctx.beginPath(); ctx.arc(400, 210, 16, Math.PI * 1.3, Math.PI * 2.7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(190, 228); ctx.quadraticCurveTo(280, 200, 370, 228); ctx.stroke();
  // runners & struts
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(40, 302);
  ctx.lineTo(440, 302);
  ctx.quadraticCurveTo(510, 302, 520, 264);
  ctx.quadraticCurveTo(526, 234, 500, 238);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(120, 250); ctx.lineTo(120, 302); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(360, 250); ctx.lineTo(360, 302); ctx.stroke();
}

function buildReindeerSleighScene(material) {
  const group = new THREE.Group();
  const ground = [];
  const flying = [];

  // snowy pine forest + village glow on the ground
  addPine(ground, -1.05, -0.35, 0.95, 0.34, { star: true });
  addPine(ground, -0.45, -0.82, 1.15, 0.4);
  addPine(ground, 0.55, -0.85, 1.0, 0.36, { star: true });
  addPine(ground, 1.08, -0.25, 0.85, 0.3);
  addPine(ground, -0.78, 0.62, 0.62, 0.24, { lights: false });
  addPine(ground, 0.8, 0.6, 0.66, 0.25, { lights: false });
  addPine(ground, 0.05, -0.25, 0.7, 0.26, { lights: false });
  addGroundSparkles(ground, 520);
  addSkyStars(ground, 60);

  // crescent moon
  for (let i = 0; i < 520; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 0.22;
    const mx = Math.cos(a) * r;
    const my = Math.sin(a) * r;
    if (Math.hypot(mx - 0.09, my - 0.05) < 0.18) continue;
    const edge = r > 0.19;
    P(ground, -1.0 + mx, 1.22 + my, -0.6, '#fff0c0', edge ? 2 : 1.6, { k: edge ? 1 : 0.7, tw: 0.15 });
  }
  for (let i = 0; i < 5; i++) P(ground, -1.0, 1.22, -0.6, '#ffe2a0', 22 + i * 8, { k: 0.05 });

  // sleigh + Rudolph silhouettes (always face the viewer)
  const flyGroup = new THREE.Group();
  sampleSilhouette(flying, drawSleigh, { w: 560, h: 340, scale: 0.0027, ox: -0.62, oy: 0.02, fillStep: 5, edgeStep: 2 });
  sampleSilhouette(flying, (c) => drawReindeer(c, true), { w: 520, h: 320, scale: 0.0028, ox: 0.86, oy: 0.4, fillStep: 5, edgeStep: 2 });

  // golden reins from Santa's hand to the harness & collar
  addBezier(flying, [-0.29, 0.1, 0.02], [0.32, 0.12, 0.02], [0.92, 0.32, 0.02], 150, '#ffe08a', 1.6, 0.95);
  addBezier(flying, [-0.29, 0.1, 0.02], [0.4, 0.2, 0.02], [1.04, 0.39, 0.02], 150, '#ffe08a', 1.4, 0.75);

  // magic stardust trail sweeping down behind the sleigh
  const a0 = [-1.18, -0.08];
  const c0 = [-1.8, -0.4];
  const b0 = [-1.05, -1.0];
  for (let i = 0; i < 900; i++) {
    const t = Math.pow(i / 900, 0.8);
    const it = 1 - t;
    const spread = 0.012 + t * 0.11;
    const x = it * it * a0[0] + 2 * it * t * c0[0] + t * t * b0[0] + rand(-spread, spread);
    const y = it * it * a0[1] + 2 * it * t * c0[1] + t * t * b0[1] + rand(-spread, spread);
    P(flying, x, y, rand(-0.06, 0.06), i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffd86e' : '#ffb85c', rand(1.2, 2.2) * (1 - t * 0.4), { k: 1 - t * 0.55, tw: 0.75 });
  }
  const flyPts = buildPoints(flying, material);
  flyGroup.add(flyPts);
  flyGroup.position.y = 0.05;

  const groundPts = buildPoints(ground, material);
  group.add(groundPts, flyGroup);

  return {
    group,
    faceCamera: true,
    update(time) {
      flyGroup.position.y = 0.05 + Math.sin(time * 1.3) * 0.07;
      flyGroup.rotation.z = 0.06 + Math.sin(time * 1.1) * 0.025;
    },
  };
}

/* ==========================================================================
   Scene 4 · 厚雪小屋 — cottage buried under a thick pillowy snow roof
   ========================================================================== */
function buildSnowCottageScene(material) {
  const group = new THREE.Group();
  const arr = [];

  const y0 = floorY(0, 0) - 0.02;
  const HW = 0.5; // half width (x)
  const HD = 0.38; // half depth (z)
  const WH = 0.56; // wall height
  const ye = y0 + WH - 0.02; // eave height
  const yr = y0 + WH + 0.4; // ridge height
  const EZ = HD + 0.15; // eave overhang z
  const EX = 0.62; // roof half length x

  const wood = (y) => {
    const fr = ((y - y0) / 0.07) % 1;
    return fr < 0.2 ? ['#6a3a1c', 0.5] : ['#c98446', rand(0.72, 0.95)];
  };

  // --- front wall with windows & door ---
  const win = [
    { cx: -0.29, cy: y0 + 0.3 },
    { cx: 0.29, cy: y0 + 0.3 },
  ];
  const inWin = (x, y) => win.some((w) => Math.abs(x - w.cx) < 0.095 && Math.abs(y - w.cy) < 0.09);
  const inDoor = (x, y) => Math.abs(x) < 0.095 && y < y0 + 0.3 + 0.06 * Math.sqrt(Math.max(0, 1 - (x / 0.095) ** 2));

  const wallFace = (n, fn) => {
    for (let i = 0; i < n; i++) fn();
  };
  wallFace(1700, () => {
    const x = rand(-HW, HW);
    const y = rand(y0, y0 + WH);
    if (inWin(x, y) || inDoor(x, y)) return;
    const [c, k] = wood(y);
    P(arr, x, y, HD, c, rand(1.5, 1.9), { k, tw: 0.1 });
  });
  wallFace(1100, () => {
    const x = rand(-HW, HW);
    const y = rand(y0, y0 + WH);
    const [c, k] = wood(y);
    P(arr, x, y, -HD, c, 1.6, { k: k * 0.9, tw: 0.1 });
  });
  for (const sx of [-1, 1]) {
    wallFace(1000, () => {
      const z = rand(-HD, HD);
      const y = rand(y0, y0 + WH);
      if (sx === 1 && Math.abs(z) < 0.09 && Math.abs(y - (y0 + 0.3)) < 0.085) return;
      const [c, k] = wood(y);
      P(arr, sx * HW, y, z, c, 1.6, { k, tw: 0.1 });
    });
    // gable triangle
    wallFace(420, () => {
      const z = rand(-HD, HD);
      const top = (WH - 0.02) + 0.4 * (1 - Math.abs(z) / EZ);
      const y = y0 + rand(WH - 0.02, top);
      const [c, k] = wood(y);
      P(arr, sx * HW, y, z, c, 1.6, { k: k * 0.9, tw: 0.1 });
    });
    // corner log ends
    for (const sz of [-1, 1]) {
      for (let y = y0 + 0.035; y < y0 + WH; y += 0.07) {
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          P(arr, sx * (HW + 0.02) + Math.cos(a) * 0.026, y + Math.sin(a) * 0.026, sz * (HD + 0.02), '#e3a868', 1.5, { k: 0.85 });
        }
      }
    }
  }

  // glowing windows (crossbar gaps) + sills of snow + light spill
  const glowWin = (cx, cy, cz, axis) => {
    for (let i = 0; i < 260; i++) {
      const u = rand(-0.09, 0.09);
      const v = rand(-0.085, 0.085);
      if (Math.abs(u) < 0.012 || Math.abs(v) < 0.012) continue;
      const warm = 1 - Math.hypot(u, v) / 0.13;
      const [x, z] = axis === 'z' ? [cx + u, cz] : [cx, cz + u];
      P(arr, x, cy + v, z, Math.random() < 0.6 ? '#ffd56b' : '#ffb347', rand(1.7, 2.3), { k: 0.7 + warm * 0.4, tw: 0.12 });
    }
    // frame
    for (let i = 0; i < 80; i++) {
      const t = i / 80;
      const per = t * 4;
      let u; let v;
      if (per < 1) { u = -0.1 + per * 0.2; v = 0.095; }
      else if (per < 2) { u = 0.1; v = 0.095 - (per - 1) * 0.19; }
      else if (per < 3) { u = 0.1 - (per - 2) * 0.2; v = -0.095; }
      else { u = -0.1; v = -0.095 + (per - 3) * 0.19; }
      const [x, z] = axis === 'z' ? [cx + u, cz + 0.004] : [cx + 0.004, cz + u];
      P(arr, x, cy + v, z, '#f3dcb4', 1.5, { k: 0.75 });
    }
    // snow on the sill
    for (let i = 0; i < 120; i++) {
      const u = rand(-0.12, 0.12);
      const hgt = 0.028 * Math.sqrt(Math.max(0, 1 - (u / 0.12) ** 2));
      const v = rand(0, hgt);
      const out = rand(0, 0.04);
      const [x, z] = axis === 'z' ? [cx + u, cz + out] : [cx + out, cz + u];
      P(arr, x, cy - 0.1 + v, z, '#f4f9ff', 1.7, { k: 0.85 });
    }
    // warm light spill halos
    for (let i = 0; i < 3; i++) {
      const [x, z] = axis === 'z' ? [cx, cz + 0.06] : [cx + 0.06, cz];
      P(arr, x, cy, z, '#ffb347', 18 + i * 10, { k: 0.07 });
    }
  };
  for (const w of win) glowWin(w.cx, w.cy, HD + 0.005, 'z');
  glowWin(HW + 0.005, y0 + 0.3, 0, 'x');

  // red door with round window & golden knob
  for (let i = 0; i < 420; i++) {
    const x = rand(-0.095, 0.095);
    const y = rand(y0, y0 + 0.36);
    if (!inDoor(x, y)) continue;
    const seam = Math.abs(((x + 0.095) % 0.0475) - 0.0237) > 0.02;
    const inPort = Math.hypot(x, y - (y0 + 0.26)) < 0.034;
    if (inPort) P(arr, x, y, HD + 0.006, '#ffd56b', 2, { k: 1, tw: 0.1 });
    else P(arr, x, y, HD + 0.006, seam ? '#7a1c22' : '#d23a42', 1.7, { k: seam ? 0.6 : 0.85 });
  }
  P(arr, 0.06, y0 + 0.15, HD + 0.012, '#ffd36a', 3, { k: 1 });
  // wreath above the door
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const r = 0.052 + rand(-0.008, 0.008);
    P(arr, Math.cos(a) * r, y0 + 0.44 + Math.sin(a) * r, HD + 0.01, i % 7 === 0 ? '#ff4d5e' : '#2fb36a', 1.8, { k: 0.9, tw: i % 7 === 0 ? 0.6 : 0.1 });
  }
  for (let i = 0; i < 16; i++) P(arr, rand(-0.02, 0.02), y0 + 0.39 + rand(-0.01, 0.01), HD + 0.014, '#ff3b4e', 1.8);
  // porch lantern
  P(arr, 0.15, y0 + 0.36, HD + 0.03, '#ffe08a', 4, { k: 1, tw: 0.3 });
  for (let i = 0; i < 3; i++) P(arr, 0.15, y0 + 0.36, HD + 0.03, '#ffc35c', 14 + i * 8, { k: 0.08 });

  // fascia board under the snow
  for (const s of [-1, 1]) {
    for (let i = 0; i < 160; i++) {
      P(arr, rand(-EX, EX), ye + rand(-0.03, 0), s * EZ, '#7a4423', 1.6, { k: 0.65 });
    }
  }

  // --- THICK SNOW ROOF ---
  const slopeLen = Math.hypot(EZ, yr - ye);
  for (const s of [-1, 1]) {
    const nz = (s * (yr - ye)) / slopeLen;
    const ny = EZ / slopeLen;
    const thickAt = (u, v) => {
      let T = 0.14 + 0.035 * Math.sin(u * 11 + v * 4) * Math.cos(u * 5 - v * 3);
      const edge = Math.abs(u) - (EX - 0.08);
      if (edge > 0) T *= Math.sqrt(Math.max(0, 1 - (edge / 0.1) ** 2));
      return T;
    };
    // pillowy top surface + volume
    for (let i = 0; i < 2600; i++) {
      const u = rand(-EX - 0.02, EX + 0.02);
      const v = Math.random();
      const bx = u;
      const by = ye + (yr - ye) * v;
      const bz = s * EZ * (1 - v);
      const T = thickAt(u, v);
      if (T <= 0.005) continue;
      const surface = Math.random() < 0.78;
      const d = surface ? T * rand(0.92, 1.0) : T * Math.random();
      const sparkle = Math.random() < 0.05;
      P(arr, bx, by + ny * d, bz + nz * d, sparkle ? '#ffffff' : Math.random() < 0.25 ? '#d4e8ff' : '#f4f9ff',
        sparkle ? 2.4 : rand(1.5, 2.0), { k: sparkle ? 1.1 : surface ? rand(0.62, 0.82) : 0.32, tw: sparkle ? 0.8 : 0.12 });
    }
    // rolled overhanging eave edge
    const ec = { y: ye + ny * 0.07 - 0.015, z: s * (EZ + 0.03) + nz * 0.07 };
    for (let i = 0; i < 1300; i++) {
      const u = rand(-EX, EX);
      const taper = Math.sqrt(Math.max(0, 1 - Math.max(0, Math.abs(u) - (EX - 0.07)) / 0.07));
      const rad = (0.08 + 0.018 * Math.sin(u * 13)) * taper;
      const th = Math.random() * Math.PI * 2;
      const dy = Math.cos(th) * rad;
      const dz = Math.sin(th) * rad * s;
      const under = dy < -rad * 0.3;
      P(arr, u, ec.y + dy, ec.z + dz, under ? '#bcd8f5' : '#f4f9ff', rand(1.5, 2.0), { k: under ? 0.55 : rand(0.65, 0.85), tw: 0.12 });
    }
    // hanging snow blobs and icicles
    for (let i = 0; i < 9; i++) {
      const u = rand(-EX + 0.08, EX - 0.08);
      addSphere(arr, u, ec.y - 0.075, ec.z, rand(0.028, 0.04), 40, () => ['#eef6ff', 0.7], 1.5);
    }
    for (let i = 0; i < 16; i++) {
      const u = rand(-EX + 0.05, EX - 0.05);
      const len = rand(0.05, 0.14);
      for (let j = 0; j < 12; j++) {
        const t = j / 12;
        P(arr, u, ec.y - 0.08 - t * len, ec.z + rand(-0.005, 0.005), '#cdeeff', 1.6 - t * 0.6, { k: 0.85 - t * 0.3, tw: 0.4 });
      }
      P(arr, u, ec.y - 0.08 - len, ec.z, '#ffffff', 1.8, { k: 1, tw: 0.9 });
    }
    // gable edge rolls (from eave up to ridge)
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 380; i++) {
        const v = Math.random();
        const cx = sx * (EX - 0.03);
        const cy = ye + (yr - ye) * v + ny * 0.07;
        const cz = s * EZ * (1 - v) + nz * 0.07;
        const th = Math.random() * Math.PI * 2;
        const rad = 0.065;
        P(arr, cx + Math.cos(th) * rad * sx * 0.9, cy + Math.sin(th) * rad, cz, '#f2f8ff', 1.7, { k: 0.72, tw: 0.12 });
      }
    }
  }
  // fluffy ridge crest
  for (let i = 0; i < 900; i++) {
    const u = rand(-EX + 0.02, EX - 0.02);
    const th = rand(-0.1, Math.PI + 0.1);
    const rad = 0.095 + 0.015 * Math.sin(u * 9);
    P(arr, u, yr + 0.08 + Math.sin(th) * rad, Math.cos(th) * rad, '#f6faff', rand(1.5, 2.0), { k: rand(0.68, 0.88), tw: 0.12 });
  }

  // chimney with snow cap
  const chx = 0.26;
  const chz = -0.15;
  const chBase = yr - ((yr - ye) * Math.abs(chz)) / EZ;
  const chTop = yr + 0.2;
  for (let i = 0; i < 520; i++) {
    const f = Math.floor(Math.random() * 4);
    const u = rand(-0.065, 0.065);
    const y = rand(chBase, chTop);
    const brick = (((y - chBase) / 0.04) | 0) % 2;
    const seam = ((y - chBase) % 0.04) < 0.007 || Math.abs(((u + 0.065 + brick * 0.03) % 0.06) - 0.03) < 0.004;
    const [x, z] = f === 0 ? [chx + u, chz + 0.065] : f === 1 ? [chx + u, chz - 0.065] : f === 2 ? [chx + 0.065, chz + u] : [chx - 0.065, chz + u];
    P(arr, x, y, z, seam ? '#5a3326' : '#b4705a', 1.6, { k: seam ? 0.45 : 0.8 });
  }
  addSphere(arr, chx, chTop + 0.02, chz, 0.09, 260, (nx, ny) => (ny < -0.2 ? null : ['#f4f9ff', 0.6 + ny * 0.3]), 1.7);

  // fairy lights strung under the front eave
  const bulbs = ['#ff4d5e', '#ffd35c', '#4fe08a', '#5cc8ff'];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const x = -EX + 0.05 + t * (EX * 2 - 0.1);
    const seg = (t * 3) % 1;
    const sag = Math.sin(seg * Math.PI) * 0.035;
    P(arr, x, ye - 0.1 - sag, EZ + 0.02, bulbs[i % 4], 2.8, { k: 1, tw: 0.75 });
    P(arr, x, ye - 0.1 - sag, EZ + 0.02, bulbs[i % 4], 9, { k: 0.1, tw: 0.4 });
  }

  // snow drifts banked against the walls
  for (let i = 0; i < 700; i++) {
    const side = Math.floor(Math.random() * 4);
    const out = Math.pow(Math.random(), 0.7) * 0.14;
    const hgt = 0.09 * (1 - out / 0.14) * rand(0.6, 1);
    let x; let z;
    if (side === 0) { x = rand(-HW - 0.05, HW + 0.05); z = HD + out; if (Math.abs(x) < 0.11) continue; }
    else if (side === 1) { x = rand(-HW, HW); z = -HD - out; }
    else { x = (side === 2 ? 1 : -1) * (HW + out); z = rand(-HD, HD); }
    P(arr, x, y0 + hgt, z, '#eef6ff', rand(1.5, 1.9), { k: rand(0.55, 0.8), tw: 0.2 });
  }

  // snowman (with punched-out coal eyes & buttons)
  const smx = 0.84;
  const smz = 0.36;
  const sy = floorY(smx, smz) - 0.02;
  const holes = [
    [smx - 0.025, sy + 0.43, smz + 0.065],
    [smx + 0.025, sy + 0.43, smz + 0.065],
    [smx, sy + 0.29, smz + 0.105],
    [smx, sy + 0.24, smz + 0.11],
  ];
  const snowCol = (cx, cy, cz, r) => (nx, ny, nz) => {
    const px = cx + nx * r;
    const py = cy + ny * r;
    const pz = cz + nz * r;
    if (holes.some(([hx, hy, hz]) => Math.hypot(px - hx, py - hy, pz - hz) < 0.013)) return null;
    return [ny < -0.3 ? '#c4dcf5' : '#f2f8ff', 0.55 + Math.max(0, ny) * 0.3 + Math.max(0, nz) * 0.15];
  };
  addSphere(arr, smx, sy + 0.12, smz, 0.15, 900, snowCol(smx, sy + 0.12, smz, 0.15), 1.6);
  addSphere(arr, smx, sy + 0.29, smz, 0.11, 600, snowCol(smx, sy + 0.29, smz, 0.11), 1.6);
  addSphere(arr, smx, sy + 0.42, smz, 0.075, 420, snowCol(smx, sy + 0.42, smz, 0.075), 1.5);
  addLine(arr, [smx, sy + 0.415, smz + 0.075], [smx + 0.012, sy + 0.405, smz + 0.15], 14, '#ff8a2a', 1.9, 1);
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2;
    P(arr, smx + Math.cos(a) * 0.08, sy + 0.35 + rand(-0.01, 0.01), smz + Math.sin(a) * 0.08, '#e5363f', 1.8, { k: 0.95 });
  }
  addLine(arr, [smx + 0.06, sy + 0.35, smz + 0.08], [smx + 0.09, sy + 0.27, smz + 0.11], 10, '#e5363f', 1.9, 0.95);
  addSphere(arr, smx, sy + 0.47, smz, 0.07, 220, (nx, ny) => (ny < 0.2 ? null : ['#e5363f', 0.85]), 1.6);
  addSphere(arr, smx, sy + 0.55, smz, 0.022, 40, () => ['#ffffff', 0.9], 1.5);
  addLine(arr, [smx - 0.1, sy + 0.3, smz], [smx - 0.24, sy + 0.4, smz], 16, '#9a6a3c', 1.5, 0.75);
  addLine(arr, [smx - 0.2, sy + 0.37, smz], [smx - 0.24, sy + 0.34, smz], 6, '#9a6a3c', 1.4, 0.7);
  addLine(arr, [smx + 0.1, sy + 0.3, smz], [smx + 0.22, sy + 0.42, smz], 16, '#9a6a3c', 1.5, 0.75);

  // pines around the cottage
  addPine(arr, -0.95, -0.25, 1.15, 0.36, { star: true });
  addPine(arr, 1.0, -0.42, 0.95, 0.32);
  addPine(arr, -0.6, -0.82, 0.82, 0.28, { lights: false });
  addPine(arr, -0.98, 0.5, 0.55, 0.2, { lights: false });

  // lantern-lit path
  for (let i = 0; i < 140; i++) {
    const t = Math.random();
    const x = Math.sin(t * Math.PI) * 0.12 + rand(-0.07, 0.07);
    const z = HD + 0.15 + t * 0.95;
    P(arr, x, floorY(x, z) + 0.012, z, '#cfe2f5', 1.4, { k: 0.4 });
  }
  for (const lx of [-0.2, 0.2]) {
    const lz = HD + 0.75;
    const ly = floorY(lx, lz);
    addLine(arr, [lx, ly, lz], [lx, ly + 0.2, lz], 14, '#3b2a1c', 1.4, 0.8);
    P(arr, lx, ly + 0.22, lz, '#ffe08a', 3.4, { k: 1, tw: 0.25 });
    P(arr, lx, ly + 0.22, lz, '#ffc35c', 14, { k: 0.1 });
  }

  addGroundSparkles(arr, 520);
  addSkyStars(arr, 60);

  const pts = buildPoints(arr, material);
  group.add(pts);

  // animated chimney smoke
  const smokeN = 70;
  const smokeData = Array.from({ length: smokeN }, (_, i) => ({ off: i / smokeN, sway: Math.random() * Math.PI * 2 }));
  const smokeArr = smokeData.map(() => ({ x: 0, y: 0, z: 0, rgb: hexRGB('#dfe8f5'), k: 0.3, size: 5, tw: 0, sp: 1, dr: 0 }));
  const smokePts = buildPoints(smokeArr, material);
  const sPos = smokePts.geometry.attributes.position;
  const sCol = smokePts.geometry.attributes.color;
  const sSize = smokePts.geometry.attributes.aSize;
  group.add(smokePts);

  const updateSmoke = (time) => {
    for (let i = 0; i < smokeN; i++) {
      const d = smokeData[i];
      const age = (time * 0.18 + d.off) % 1;
      sPos.setXYZ(
        i,
        chx + age * 0.32 + Math.sin(age * 7 + d.sway) * 0.05 * age,
        chTop + 0.08 + age * 0.85,
        chz + Math.cos(age * 6 + d.sway) * 0.04 * age
      );
      const fade = Math.sin(Math.min(1, age * 1.2) * Math.PI) * 0.32;
      sCol.setXYZ(i, 0.87 * fade, 0.91 * fade, 0.96 * fade);
      sSize.setX(i, 3 + age * 9);
    }
    sPos.needsUpdate = true;
    sCol.needsUpdate = true;
    sSize.needsUpdate = true;
  };
  updateSmoke(0);

  return {
    group,
    faceCamera: true,
    swing: 0.45,
    update(time) {
      updateSmoke(time);
    },
  };
}

export function createParticleScene(sceneId, material) {
  switch (sceneId) {
    case 'aurora-tree':
      return buildAuroraRingTree(material);
    case 'reindeer-sleigh':
      return buildReindeerSleighScene(material);
    case 'winter-cabin':
      return buildSnowCottageScene(material);
    case 'golden-tree':
    default:
      return buildGoldenSpiralTree(material);
  }
}
