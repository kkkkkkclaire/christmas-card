import * as THREE from './vendor/three.module.min.js';

export const SCENE_META = {
  'golden-tree': {
    name: '星光螺旋树',
    en: 'Golden Spiral Tree',
    badge: '爆款粒子',
  },
  'aurora-tree': {
    name: '粉蓝梦境树',
    en: 'Aurora Crystal Tree',
    badge: '梦幻极光',
  },
  'reindeer-sleigh': {
    name: '麋鹿拉雪橇',
    en: 'Reindeer & Sleigh',
    badge: '飞跃雪夜',
  },
  'winter-cabin': {
    name: '雪夜童话屋',
    en: 'Winter Cabin',
    badge: '暖灯初雪',
  },
};

/**
 * Custom luminous additive particle shader with per-particle twinkle & gentle drift.
 */
export function createGlowParticleMaterial(pixelRatio) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aDrift;

      uniform float uTime;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vColor = color;
        vec3 pos = position;

        // Subtle organic shimmer & breath
        float wave = sin(uTime * aSpeed + aPhase);
        pos.y += wave * aDrift;
        pos.x += cos(uTime * aSpeed * 0.7 + aPhase) * aDrift * 0.55;

        vTwinkle = 0.62 + 0.38 * sin(uTime * (aSpeed * 1.45) + aPhase * 1.7);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aSize * uPixelRatio * (7.2 / max(-mvPosition.z, 1.5));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;

        // Crisp pinpoint diamond core + silky colored bloom without whiteout
        float core = smoothstep(0.18, 0.0, d);
        float halo = pow(clamp(1.0 - d * 2.0, 0.0, 1.0), 2.8);
        float alpha = (halo * 0.44 + core * 0.62) * vTwinkle * uOpacity;

        // Preserve vivid gold, aurora pink/cyan, crimson & emerald hues
        vec3 finalColor = mix(vColor, vec3(1.0, 0.99, 0.95), core * 0.42);
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  });
}

function buildParticlePoints(particles, material) {
  const count = particles.length;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);
  const drifts = new Float32Array(count);

  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const p = particles[i];
    positions[i * 3] = p.x;
    positions[i * 3 + 1] = p.y;
    positions[i * 3 + 2] = p.z;

    c.set(p.color);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;

    sizes[i] = p.size;
    phases[i] = p.phase ?? Math.random() * Math.PI * 2;
    speeds[i] = p.speed ?? (1.1 + Math.random() * 1.9);
    drifts[i] = p.drift ?? 0.014;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute('aDrift', new THREE.BufferAttribute(drifts, 1));

  return new THREE.Points(geometry, material);
}

function addStarTopper(particles, cx, cy, cz, scale, mainColor, haloColor) {
  // 3D 5-pointed star composed of dense shimmering light particles
  const outerR = 0.25 * scale;
  const innerR = 0.1 * scale;
  const verts = [];
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    verts.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }
  for (let i = 0; i < 10; i++) {
    const [x1, y1] = verts[i];
    const [x2, y2] = verts[(i + 1) % 10];
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      particles.push({
        x: cx + px,
        y: cy + py,
        z: cz + (Math.random() - 0.5) * 0.04 * scale,
        color: mainColor,
        size: 6.5 + Math.random() * 4.5,
        speed: 2.2 + Math.random() * 1.8,
        drift: 0.008,
      });
      // Crossed perpendicular plane so star looks full 3D from every angle
      particles.push({
        x: cx + (Math.random() - 0.5) * 0.04 * scale,
        y: cy + py,
        z: cz + px,
        color: mainColor,
        size: 5.5 + Math.random() * 4,
        speed: 2.2 + Math.random() * 1.8,
        drift: 0.008,
      });
    }
  }
  // Radiant core burst
  for (let i = 0; i < 36; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = Math.random() * 0.2 * scale;
    particles.push({
      x: cx + r * Math.sin(phi) * Math.cos(theta),
      y: cy + r * Math.cos(phi),
      z: cz + r * Math.sin(phi) * Math.sin(theta),
      color: i < 14 ? '#ffffff' : haloColor,
      size: i < 8 ? 16 : 8 + Math.random() * 6,
      speed: 2.5,
      drift: 0.006,
    });
  }
}

function addMiniTree(particles, cx, baseY, cz, height, maxR, palette) {
  const count = Math.floor(height * 260);
  for (let i = 0; i < count; i++) {
    const t = Math.pow(Math.random(), 0.78);
    const y = baseY + t * height;
    const tierWave = 1 + 0.14 * Math.sin(t * Math.PI * 8);
    const r = (1 - t) * maxR * tierWave * (0.45 + 0.55 * Math.sqrt(Math.random()));
    const angle = Math.random() * Math.PI * 2;
    const col = palette[Math.floor(Math.random() * palette.length)];
    particles.push({
      x: cx + Math.cos(angle) * r,
      y,
      z: cz + Math.sin(angle) * r,
      color: col,
      size: 4.0 + Math.random() * 4.5,
      drift: 0.009,
    });
  }
}

function addGiftBox(particles, cx, baseY, cz, w, h, d, boxColor, ribbonColor) {
  const density = 90;
  for (let i = 0; i < density; i++) {
    const face = Math.floor(Math.random() * 5);
    let x = (Math.random() - 0.5) * w;
    let y = Math.random() * h;
    let z = (Math.random() - 0.5) * d;
    if (face === 0) x = w / 2;
    else if (face === 1) x = -w / 2;
    else if (face === 2) z = d / 2;
    else if (face === 3) z = -d / 2;
    else y = h;

    const isRibbon = Math.abs(x) < w * 0.14 || Math.abs(z) < d * 0.14;
    particles.push({
      x: cx + x,
      y: baseY + y,
      z: cz + z,
      color: isRibbon ? ribbonColor : boxColor,
      size: isRibbon ? 5.6 : 4.2,
      drift: 0.004,
    });
  }
}

/* ==========================================================================
   Scene 1: Viral Golden Spiral Christmas Tree (星光螺旋树)
   ========================================================================== */
function buildGoldenSpiralTree(material) {
  const group = new THREE.Group();
  const particles = [];

  const baseY = -1.32;
  const height = 2.68;
  const maxR = 1.18;

  // 1. Lush emerald-gold conical pine needle cloud
  for (let i = 0; i < 1650; i++) {
    const t = Math.pow(Math.random(), 0.72); // denser toward lower boughs
    const y = baseY + t * height;
    const tierBounce = 1 + 0.12 * Math.sin(t * Math.PI * 11);
    const outerR = (1 - t) * maxR * tierBounce;
    const r = outerR * (0.35 + 0.65 * Math.pow(Math.random(), 0.45));
    const angle = Math.random() * Math.PI * 2;

    const pick = Math.random();
    let color = '#f6c86e';
    if (pick < 0.28) color = '#2fa874'; // glowing pine emerald undertone
    else if (pick < 0.58) color = '#ffd984'; // warm champagne gold
    else if (pick < 0.85) color = '#fff2cb'; // incandescent starlight
    else color = '#f29f4b'; // amber warmth

    particles.push({
      x: Math.cos(angle) * r,
      y,
      z: Math.sin(angle) * r,
      color,
      size: 4.2 + Math.random() * 5.2,
      drift: 0.012,
    });
  }

  // 2. Signature viral double-helix glowing stardust ribbons spiraling up the tree
  for (let ribbon = 0; ribbon < 3; ribbon++) {
    const offsetAngle = (ribbon * Math.PI * 2) / 3;
    const turns = 5.2;
    const steps = 420;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const y = baseY + t * height;
      const r = (1 - t * 0.96) * (maxR * 1.07);
      const angle = offsetAngle + t * Math.PI * 2 * turns;

      const spread = (Math.random() - 0.5) * 0.07;
      particles.push({
        x: Math.cos(angle) * (r + spread),
        y: y + (Math.random() - 0.5) * 0.04,
        z: Math.sin(angle) * (r + spread),
        color: ribbon === 0 ? '#fff6d6' : ribbon === 1 ? '#ffd06b' : '#ffb85c',
        size: ribbon === 0 ? 7.8 + Math.random() * 4.5 : 6.0 + Math.random() * 4.2,
        speed: 1.8 + Math.random() * 1.4,
        drift: 0.015,
      });
    }
  }

  // 3. Jewel-like glowing Christmas ornaments (ruby red, pearl gold, icy diamond)
  const ornamentColors = ['#ff4d5a', '#ffda79', '#ff6b6b', '#fff8e7', '#ffb347'];
  for (let i = 0; i < 120; i++) {
    const t = 0.06 + Math.random() * 0.82;
    const y = baseY + t * height;
    const r = (1 - t) * maxR * (0.92 + Math.random() * 0.14);
    const angle = Math.random() * Math.PI * 2;
    particles.push({
      x: Math.cos(angle) * r,
      y,
      z: Math.sin(angle) * r,
      color: ornamentColors[i % ornamentColors.length],
      size: 11.5 + Math.random() * 6.5,
      speed: 1.6 + Math.random() * 1.6,
      drift: 0.008,
    });
  }

  // 4. Glowing stardust floor vortex rings
  for (let i = 0; i < 360; i++) {
    const ring = i % 3;
    const r = 0.65 + ring * 0.42 + (Math.random() - 0.5) * 0.12;
    const angle = Math.random() * Math.PI * 2;
    particles.push({
      x: Math.cos(angle) * r,
      y: baseY - 0.06 + Math.sin(angle * 3) * 0.02,
      z: Math.sin(angle) * r,
      color: ring === 0 ? '#ffe59c' : '#ffd275',
      size: 4.5 + Math.random() * 4.2,
      drift: 0.016,
    });
  }

  // 5. Miniature glowing gift boxes under tree
  addGiftBox(particles, -0.62, baseY - 0.04, 0.55, 0.28, 0.24, 0.28, '#e84855', '#ffe28a');
  addGiftBox(particles, 0.58, baseY - 0.04, 0.48, 0.24, 0.2, 0.24, '#3ab782', '#ffe28a');
  addGiftBox(particles, 0.12, baseY - 0.04, -0.68, 0.26, 0.22, 0.26, '#e69f45', '#fff4d4');

  // 6. Radiant 3D Particle Star Topper
  addStarTopper(particles, 0, baseY + height + 0.16, 0, 1.08, '#fff7d6', '#ffcb5c');

  const points = buildParticlePoints(particles, material);
  group.add(points);

  return {
    group,
    update(time) {
      points.rotation.y = time * 0.18;
    },
  };
}

/* ==========================================================================
   Scene 2: Dreamy Pink & Ice-Blue Aurora Tree (粉蓝梦境树)
   ========================================================================== */
function buildAuroraCrystalTree(material) {
  const group = new THREE.Group();
  const particles = [];

  const baseY = -1.32;
  const height = 2.66;
  const maxR = 1.22;

  // 1. Cascading crystalline pink-blue-silver willow tree tiers
  for (let i = 0; i < 1900; i++) {
    const t = Math.pow(Math.random(), 0.74);
    const y = baseY + t * height;
    const petalWave = 1 + 0.16 * Math.sin(t * Math.PI * 9);
    const outerR = (1 - t) * maxR * petalWave;
    const r = outerR * (0.28 + 0.72 * Math.pow(Math.random(), 0.42));
    const angle = Math.random() * Math.PI * 2;

    // Color gradient from icy turquoise-lavender bottom to dreamy rose-gold-white top
    const pick = Math.random();
    let color;
    if (pick < 0.32) color = '#7be6ff'; // crystal ice blue
    else if (pick < 0.62) color = '#ff9ec9'; // sakura rose pink
    else if (pick < 0.84) color = '#c9a6ff'; // aurora violet
    else color = '#ffffff'; // diamond shimmer

    particles.push({
      x: Math.cos(angle) * r,
      y,
      z: Math.sin(angle) * r,
      color,
      size: 4.5 + Math.random() * 5.2,
      drift: 0.018,
    });
  }

  // 2. Flowing Aurora Orbiting Light Ribbons
  for (let ribbon = 0; ribbon < 2; ribbon++) {
    const phaseOff = ribbon * Math.PI;
    for (let s = 0; s < 480; s++) {
      const t = s / 480;
      const y = baseY + 0.08 + t * (height - 0.1);
      const r = (1 - t * 0.9) * (maxR * 1.15) + Math.sin(t * 10) * 0.06;
      const angle = phaseOff + t * Math.PI * 2 * 4.2;
      particles.push({
        x: Math.cos(angle) * r,
        y: y + (Math.random() - 0.5) * 0.05,
        z: Math.sin(angle) * r,
        color: ribbon === 0 ? '#9ef0ff' : '#ffb8db',
        size: 7.4 + Math.random() * 5.0,
        speed: 1.9 + Math.random() * 1.3,
        drift: 0.022,
      });
    }
  }

  // 3. Crystalline pearl & diamond hanging droplets
  for (let i = 0; i < 110; i++) {
    const t = 0.08 + Math.random() * 0.8;
    const y = baseY + t * height;
    const r = (1 - t) * maxR * (0.96 + Math.random() * 0.1);
    const angle = Math.random() * Math.PI * 2;
    particles.push({
      x: Math.cos(angle) * r,
      y,
      z: Math.sin(angle) * r,
      color: i % 2 === 0 ? '#ffffff' : '#ffbadc',
      size: 11 + Math.random() * 6,
      drift: 0.012,
    });
  }

  // 4. Glowing ice-crystal floor halo
  for (let i = 0; i < 340; i++) {
    const r = 0.4 + Math.random() * 1.25;
    const angle = Math.random() * Math.PI * 2;
    particles.push({
      x: Math.cos(angle) * r,
      y: baseY - 0.05,
      z: Math.sin(angle) * r,
      color: i % 3 === 0 ? '#ffadd4' : '#8ce8ff',
      size: 4.5 + Math.random() * 4,
      drift: 0.014,
    });
  }

  // 5. Diamond Crystal Star Crown
  addStarTopper(particles, 0, baseY + height + 0.16, 0, 1.05, '#ffffff', '#9ee8ff');

  const points = buildParticlePoints(particles, material);
  group.add(points);

  return {
    group,
    update(time) {
      points.rotation.y = time * 0.22;
    },
  };
}

/* ==========================================================================
   Scene 3: Glowing Particle Reindeer & Santa Sleigh (麋鹿拉雪橇)
   ========================================================================== */
function addParticleSegment(particles, p0, p1, count, radius, color, sizeBase = 5.0) {
  for (let i = 0; i < count; i++) {
    const t = Math.random();
    const ox = (Math.random() - 0.5) * radius;
    const oy = (Math.random() - 0.5) * radius;
    const oz = (Math.random() - 0.5) * radius;
    particles.push({
      x: p0[0] + (p1[0] - p0[0]) * t + ox,
      y: p0[1] + (p1[1] - p0[1]) * t + oy,
      z: p0[2] + (p1[2] - p0[2]) * t + oz,
      color,
      size: sizeBase + Math.random() * 3.2,
      drift: 0.006,
    });
  }
}

function addSculptedReindeer(particles, origin, scale, yaw, isRudolph = false) {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const xform = ([lx, ly, lz]) => [
    origin[0] + (lx * cosY - lz * sinY) * scale,
    origin[1] + ly * scale,
    origin[2] + (lx * sinY + lz * cosY) * scale,
  ];

  const goldBody = '#ffd478';
  const warmAmber = '#ffaa4c';
  const antlerCol = '#fff1c9';

  // Ellipsoidal glowing torso (aligned along +X forward)
  for (let i = 0; i < 190; i++) {
    const u = Math.random() * Math.PI * 2;
    const v = Math.acos(2 * Math.random() - 1);
    const rx = 0.42 * (0.65 + 0.35 * Math.random());
    const ry = 0.17 * (0.65 + 0.35 * Math.random());
    const rz = 0.15 * (0.65 + 0.35 * Math.random());
    const pt = xform([rx * Math.sin(v) * Math.cos(u), ry * Math.cos(v), rz * Math.sin(v) * Math.sin(u)]);
    particles.push({
      x: pt[0], y: pt[1], z: pt[2],
      color: i % 3 === 0 ? warmAmber : goldBody,
      size: 5.0 + Math.random() * 3.0,
      drift: 0.005,
    });
  }

  // Graceful arched neck & sculpted head
  const chest = xform([0.3, 0.08, 0]);
  const neckTop = xform([0.48, 0.42, 0]);
  const snout = xform([0.7, 0.38, 0]);
  addParticleSegment(particles, chest, neckTop, 65, 0.09 * scale, goldBody, 5.2);
  addParticleSegment(particles, neckTop, snout, 55, 0.08 * scale, '#ffe39f', 5.0);

  // Branching antlers (left & right)
  for (const side of [-1, 1]) {
    const base = xform([0.46, 0.47, side * 0.05]);
    const mid = xform([0.38, 0.72, side * 0.16]);
    const tip1 = xform([0.28, 0.88, side * 0.24]);
    const tine1 = xform([0.52, 0.78, side * 0.18]);
    const tine2 = xform([0.46, 0.64, side * 0.22]);
    addParticleSegment(particles, base, mid, 26, 0.025 * scale, antlerCol, 4.4);
    addParticleSegment(particles, mid, tip1, 18, 0.02 * scale, antlerCol, 4.2);
    addParticleSegment(particles, mid, tine1, 14, 0.02 * scale, antlerCol, 4.0);
    addParticleSegment(particles, base, tine2, 12, 0.02 * scale, antlerCol, 3.8);
  }

  // Prancing galloping legs (front reaching forward, back kicking)
  for (const side of [-1, 1]) {
    const fShoulder = xform([0.26, -0.06, side * 0.09]);
    const fKnee = xform([0.46, -0.26, side * 0.09]);
    const fHoof = xform([0.56, -0.44, side * 0.08]);
    addParticleSegment(particles, fShoulder, fKnee, 22, 0.035 * scale, warmAmber, 4.4);
    addParticleSegment(particles, fKnee, fHoof, 20, 0.03 * scale, '#fff0c4', 4.2);

    const bHip = xform([-0.3, -0.04, side * 0.09]);
    const bKnee = xform([-0.46, -0.26, side * 0.09]);
    const bHoof = xform([-0.64, -0.42, side * 0.08]);
    addParticleSegment(particles, bHip, bKnee, 22, 0.035 * scale, warmAmber, 4.4);
    addParticleSegment(particles, bKnee, bHoof, 20, 0.03 * scale, '#fff0c4', 4.2);
  }

  // Fluffy tail
  addParticleSegment(particles, xform([-0.38, 0.06, 0]), xform([-0.48, 0.14, 0]), 16, 0.04 * scale, '#fff7e0', 4.8);

  // Rudolph's glowing ruby nose!
  if (isRudolph) {
    const nose = xform([0.74, 0.39, 0]);
    for (let i = 0; i < 18; i++) {
      particles.push({
        x: nose[0] + (Math.random() - 0.5) * 0.04,
        y: nose[1] + (Math.random() - 0.5) * 0.04,
        z: nose[2] + (Math.random() - 0.5) * 0.04,
        color: '#ff2e44',
        size: i < 5 ? 15.0 : 8.5,
        speed: 3.2,
        drift: 0.004,
      });
    }
  }
}

function addSculptedSleigh(particles, origin, scale, yaw) {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const xform = ([lx, ly, lz]) => [
    origin[0] + (lx * cosY - lz * sinY) * scale,
    origin[1] + ly * scale,
    origin[2] + (lx * sinY + lz * cosY) * scale,
  ];

  // Twin curved gold runners
  for (const side of [-1, 1]) {
    const z = side * 0.24;
    for (let s = 0; s < 55; s++) {
      const t = s / 54;
      const lx = -0.52 + t * 1.15;
      const ly = -0.34 + (t > 0.78 ? Math.pow((t - 0.78) * 4.5, 2) * 0.26 : 0);
      const pt = xform([lx, ly, z]);
      particles.push({
        x: pt[0], y: pt[1], z: pt[2],
        color: '#ffe08a',
        size: 5.5,
        drift: 0.004,
      });
    }
    // Runner struts
    addParticleSegment(particles, xform([-0.32, -0.34, z]), xform([-0.32, -0.1, z]), 12, 0.02 * scale, '#ffd270', 4.2);
    addParticleSegment(particles, xform([0.22, -0.34, z]), xform([0.22, -0.1, z]), 12, 0.02 * scale, '#ffd270', 4.2);
  }

  // Ornate crimson & gold sleigh hull
  for (let i = 0; i < 320; i++) {
    const t = Math.random();
    const lx = -0.48 + t * 0.96;
    const isSide = Math.random() < 0.72;
    const lz = isSide ? (Math.random() < 0.5 ? -0.24 : 0.24) : (Math.random() - 0.5) * 0.48;
    // Curved high backrest at -X, dipping seat in middle, curled prow at +X
    const wallH = 0.22 + (lx < -0.1 ? Math.pow((-lx - 0.1) * 2.1, 1.5) * 0.34 : lx > 0.2 ? (lx - 0.2) * 0.5 : 0);
    const ly = isSide ? -0.12 + Math.random() * wallH : -0.12;
    const isTrim = ly > -0.12 + wallH - 0.04;
    const pt = xform([lx, ly, lz]);
    particles.push({
      x: pt[0], y: pt[1], z: pt[2],
      color: isTrim ? '#ffe89e' : '#e83f4c',
      size: isTrim ? 6.4 : 5.0,
      drift: 0.004,
    });
  }

  // Overflowing glowing gift sack & presents in the sleigh!
  const giftPalette = ['#ffd972', '#5ce1b8', '#ff7597', '#8ce6ff', '#ffffff'];
  for (let i = 0; i < 160; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = Math.sqrt(Math.random()) * 0.26;
    const ly = 0.06 + Math.random() * 0.36 * (1 - rad / 0.34);
    const pt = xform([-0.14 + Math.cos(a) * rad * 1.15, ly, Math.sin(a) * rad * 0.78]);
    particles.push({
      x: pt[0], y: pt[1], z: pt[2],
      color: giftPalette[i % giftPalette.length],
      size: 6.2 + Math.random() * 4.5,
      speed: 2.0,
      drift: 0.008,
    });
  }
}

function buildReindeerSleighScene(material) {
  const group = new THREE.Group();
  const staticParticles = [];
  const flyingParticles = [];

  const baseY = -1.36;

  // 1. Snow-covered miniature particle pine forest below on the snow floor
  const forestPalette = ['#42b883', '#9be7c4', '#fff5d6', '#ffd98a'];
  addMiniTree(staticParticles, -0.95, baseY, -0.45, 0.85, 0.34, forestPalette);
  addMiniTree(staticParticles, -0.45, baseY, -0.82, 1.05, 0.4, forestPalette);
  addMiniTree(staticParticles, 0.58, baseY, -0.78, 0.92, 0.36, forestPalette);
  addMiniTree(staticParticles, 1.02, baseY, -0.22, 0.76, 0.3, forestPalette);
  addMiniTree(staticParticles, -0.82, baseY, 0.58, 0.68, 0.28, forestPalette);
  addMiniTree(staticParticles, 0.72, baseY, 0.68, 0.72, 0.29, forestPalette);

  // Shimmering snow valley floor sparkles
  for (let i = 0; i < 240; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 1.55;
    staticParticles.push({
      x: Math.cos(a) * r,
      y: baseY - 0.04 + Math.sin(r * 2) * 0.03,
      z: Math.sin(a) * r,
      color: i % 4 === 0 ? '#ffe59c' : '#d8f0ff',
      size: 4.0 + Math.random() * 3.5,
      drift: 0.008,
    });
  }

  // 2. Sculpted Glowing Particle Sleigh + Twin Prancing Reindeer flying across the sky!
  addSculptedSleigh(flyingParticles, [-0.62, 0.14, 0.04], 0.95, -0.14);
  addSculptedReindeer(flyingParticles, [0.34, 0.36, -0.16], 0.68, -0.12, false);
  addSculptedReindeer(flyingParticles, [0.92, 0.52, 0.12], 0.72, -0.1, true); // Lead Rudolph!

  // Glowing golden reins connecting sleigh to both reindeer
  addParticleSegment(flyingParticles, [-0.15, 0.22, -0.12], [0.58, 0.54, -0.16], 45, 0.02, '#ffe89c', 3.8);
  addParticleSegment(flyingParticles, [-0.15, 0.22, 0.18], [1.14, 0.72, 0.12], 55, 0.02, '#ffe89c', 3.8);

  // 3. Sweeping magical golden stardust spiral flight trail behind the sleigh!
  for (let i = 0; i < 650; i++) {
    const t = i / 650; // 0 = right behind sleigh, 1 = sweeping down around globe
    const angle = Math.PI * 0.95 + t * Math.PI * 1.75;
    const radius = 0.68 + t * 0.95;
    const y = 0.12 - t * 1.32 + Math.sin(t * Math.PI * 4) * 0.14;
    const spread = 0.06 + t * 0.18;
    flyingParticles.push({
      x: Math.cos(angle) * radius + (Math.random() - 0.5) * spread,
      y: y + (Math.random() - 0.5) * spread,
      z: Math.sin(angle) * radius + (Math.random() - 0.5) * spread,
      color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffd873' : '#ffab5e',
      size: (1 - t * 0.45) * (5.2 + Math.random() * 5.0),
      speed: 2.0 + Math.random() * 1.5,
      drift: 0.024,
    });
  }

  // Radiant North Star high above the sleigh
  addStarTopper(staticParticles, 0.88, 1.24, -0.45, 0.68, '#fff7d4', '#ffd06b');

  const staticPoints = buildParticlePoints(staticParticles, material);
  const flyingPoints = buildParticlePoints(flyingParticles, material);
  group.add(staticPoints, flyingPoints);

  return {
    group,
    update(time) {
      flyingPoints.position.y = Math.sin(time * 1.35) * 0.09;
      flyingPoints.rotation.z = Math.sin(time * 1.1) * 0.035;
      group.rotation.y = Math.sin(time * 0.25) * 0.28;
    },
  };
}

/* ==========================================================================
   Scene 4: Cozy Glowing Particle Winter Cabin Village (雪夜童话屋)
   ========================================================================== */
function buildWinterCabinScene(material) {
  const group = new THREE.Group();
  const particles = [];
  const smokeParticles = [];

  const baseY = -1.34;

  // 1. Cozy Timber Cabin Walls (centered slightly forward)
  const cw = 1.05;
  const ch = 0.68;
  const cd = 0.88;
  for (let i = 0; i < 650; i++) {
    const face = Math.floor(Math.random() * 4);
    let x = (Math.random() - 0.5) * cw;
    let y = Math.random() * ch;
    let z = (Math.random() - 0.5) * cd;
    if (face === 0) z = cd / 2; // front wall
    else if (face === 1) z = -cd / 2;
    else if (face === 2) x = cw / 2;
    else x = -cw / 2;

    // Warm lit windows & glowing arched doorway
    let color = '#c98849';
    let size = 4.6;
    const isFrontDoor = face === 0 && Math.abs(x) < 0.14 && y < 0.42;
    const isFrontWin = face === 0 && (Math.abs(x - 0.3) < 0.11 || Math.abs(x + 0.3) < 0.11) && y > 0.24 && y < 0.5;
    const isSideWin = (face === 2 || face === 3) && Math.abs(z) < 0.16 && y > 0.24 && y < 0.5;

    if (isFrontDoor || isFrontWin || isSideWin) {
      color = '#ffdf78';
      size = 7.4;
    } else if (y < 0.08) {
      color = '#e3f1ff'; // snow drifted against base
    }

    particles.push({ x, y: baseY + y, z, color, size, drift: 0.004 });
  }

  // 2. Steep Snow-Blanketed Pitched Roof + Golden Fairy Eave Lights
  const roofH = 0.62;
  const roofOverhang = 0.14;
  for (let i = 0; i < 680; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const t = Math.random(); // 0 = ridge, 1 = eave
    const x = side * t * (cw / 2 + roofOverhang);
    const y = baseY + ch + (1 - t) * roofH;
    const z = (Math.random() - 0.5) * (cd + roofOverhang * 1.8);
    const isEaveLight = t > 0.92 && Math.random() < 0.45;
    particles.push({
      x, y, z,
      color: isEaveLight ? '#ffd466' : '#f4faff',
      size: isEaveLight ? 7.8 : 5.0 + Math.random() * 2.5,
      drift: 0.005,
    });
  }

  // 3. Stone Chimney + Rising Curling Warm Smoke Particles
  const chimX = 0.32;
  const chimZ = -0.12;
  addGiftBox(particles, chimX, baseY + ch + 0.24, chimZ, 0.18, 0.42, 0.18, '#b87654', '#eef6ff');

  for (let i = 0; i < 140; i++) {
    const t = i / 140;
    const spiral = t * Math.PI * 2.2;
    smokeParticles.push({
      x: chimX + Math.sin(spiral) * (0.04 + t * 0.22) + t * 0.18,
      y: baseY + ch + 0.68 + t * 1.15,
      z: chimZ + Math.cos(spiral) * (0.04 + t * 0.16),
      color: t < 0.4 ? '#ffe4b5' : '#dceeff',
      size: 5.5 + t * 6.5,
      speed: 1.5,
      drift: 0.025,
    });
  }

  // 4. Twin Illuminated Pine Trees flanking the cabin
  const pinePal = ['#35b57c', '#ffd97d', '#fff6dd', '#70d6a3'];
  addMiniTree(particles, -1.04, baseY, -0.18, 1.38, 0.48, pinePal);
  addMiniTree(particles, 1.05, baseY, -0.15, 1.24, 0.44, pinePal);
  addMiniTree(particles, -0.68, baseY, -0.82, 1.05, 0.38, pinePal);
  addMiniTree(particles, 0.74, baseY, -0.76, 0.96, 0.35, pinePal);

  // 5. Winding glowing lantern pathway in front of doorway
  for (let i = 0; i < 120; i++) {
    const t = i / 120;
    const px = Math.sin(t * Math.PI * 1.2) * 0.24 + (Math.random() - 0.5) * 0.22;
    const pz = cd / 2 + 0.08 + t * 0.92;
    particles.push({
      x: px,
      y: baseY - 0.02,
      z: pz,
      color: i % 5 === 0 ? '#ffd872' : '#d8ebff',
      size: i % 5 === 0 ? 6.8 : 4.2,
      drift: 0.005,
    });
  }

  // 6. Luminous Crescent Moon hanging in upper winter sky
  const moonCx = -0.68;
  const moonCy = 1.12;
  const moonCz = -0.52;
  for (let i = 0; i < 150; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 0.32;
    const mx = Math.cos(a) * r;
    const my = Math.sin(a) * r;
    // Carve crescent cutout
    if (Math.hypot(mx - 0.13, my - 0.07) < 0.26) continue;
    particles.push({
      x: moonCx + mx,
      y: moonCy + my,
      z: moonCz + (Math.random() - 0.5) * 0.04,
      color: '#fff2be',
      size: 6.2 + Math.random() * 3.8,
      drift: 0.007,
    });
  }

  const mainPoints = buildParticlePoints(particles, material);
  const smokePoints = buildParticlePoints(smokeParticles, material);
  group.add(mainPoints, smokePoints);

  return {
    group,
    update(time) {
      smokePoints.position.y = ((time * 0.14) % 0.28);
      smokePoints.rotation.y = Math.sin(time * 0.9) * 0.08;
      group.rotation.y = Math.sin(time * 0.22) * 0.32;
    },
  };
}

export function createParticleScene(sceneId, material) {
  switch (sceneId) {
    case 'aurora-tree':
      return buildAuroraCrystalTree(material);
    case 'reindeer-sleigh':
      return buildReindeerSleighScene(material);
    case 'winter-cabin':
      return buildWinterCabinScene(material);
    case 'golden-tree':
    default:
      return buildGoldenSpiralTree(material);
  }
}
