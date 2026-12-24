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
 * Crisp luminous particle shader — tight pinpoint stardust with vivid color & subtle twinkle.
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

        // Micro sparkle breath without breaking the sculpted silhouette
        float wave = sin(uTime * aSpeed + aPhase);
        pos.y += wave * aDrift;
        pos.x += cos(uTime * aSpeed * 0.75 + aPhase) * aDrift * 0.45;

        vTwinkle = 0.72 + 0.28 * sin(uTime * (aSpeed * 1.4) + aPhase * 1.6);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aSize * uPixelRatio * (6.2 / max(-mvPosition.z, 1.5));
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

        // Sharp jewel pinpoint + clean soft halo
        float core = smoothstep(0.2, 0.0, d);
        float halo = pow(clamp(1.0 - d * 2.0, 0.0, 1.0), 3.0);
        float alpha = (halo * 0.48 + core * 0.72) * vTwinkle * uOpacity;

        vec3 finalColor = mix(vColor, vec3(1.0, 0.99, 0.96), core * 0.48);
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
    speeds[i] = p.speed ?? (1.2 + Math.random() * 1.8);
    drifts[i] = p.drift ?? 0.004;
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

/**
 * 3D Extruded 5-Pointed Star Mesh + Radiant Edge Particles
 */
function createStarMesh(scale, colorHex, emissiveHex) {
  const shape = new THREE.Shape();
  const outer = 0.24 * scale;
  const inner = 0.1 * scale;
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.06 * scale,
    bevelEnabled: true,
    bevelThickness: 0.025 * scale,
    bevelSize: 0.02 * scale,
    bevelSegments: 2,
  });
  geo.center();

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.85,
  });
  return new THREE.Mesh(geo, mat);
}

function addStarParticles(particles, cx, cy, cz, scale, mainColor, haloColor) {
  const outerR = 0.26 * scale;
  const innerR = 0.11 * scale;
  const verts = [];
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    verts.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }
  for (let i = 0; i < 10; i++) {
    const [x1, y1] = verts[i];
    const [x2, y2] = verts[(i + 1) % 10];
    for (let s = 0; s <= 10; s++) {
      const t = s / 10;
      particles.push({
        x: cx + x1 + (x2 - x1) * t,
        y: cy + y1 + (y2 - y1) * t,
        z: cz + (Math.random() - 0.5) * 0.05 * scale,
        color: mainColor,
        size: 5.5 + Math.random() * 3.0,
        drift: 0.003,
      });
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.24 * scale;
    particles.push({
      x: cx + Math.cos(a) * r,
      y: cy + Math.sin(a) * r,
      z: cz + (Math.random() - 0.5) * 0.12 * scale,
      color: i < 10 ? '#ffffff' : haloColor,
      size: i < 6 ? 12 : 6.5,
      drift: 0.004,
    });
  }
}

function addSculptedGiftBox(parent, x, baseY, z, w, h, d, boxHex, ribbonHex, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, baseY + h / 2, z);
  g.rotation.y = rotY;

  const boxMat = new THREE.MeshStandardMaterial({
    color: boxHex,
    emissive: boxHex,
    emissiveIntensity: 0.22,
    roughness: 0.35,
    metalness: 0.25,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    color: ribbonHex,
    emissive: ribbonHex,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.85,
  });

  g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w * 1.03, h * 1.03, d * 0.18), ribMat));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w * 0.18, h * 1.03, d * 1.03), ribMat));
  parent.add(g);
}

function addSculptedMiniPine(parent, particles, x, baseY, z, scale, bodyColor, snowEdgeColor) {
  const g = new THREE.Group();
  g.position.set(x, baseY, z);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4d2e18, roughness: 0.8 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * scale, 0.06 * scale, 0.18 * scale, 8), trunkMat);
  trunk.position.y = 0.09 * scale;
  g.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    emissive: bodyColor,
    emissiveIntensity: 0.28,
    roughness: 0.6,
    metalness: 0.15,
  });

  const tiers = [
    { y: 0.34, r: 0.32, h: 0.44 },
    { y: 0.62, r: 0.25, h: 0.4 },
    { y: 0.87, r: 0.17, h: 0.34 },
  ];

  for (const tier of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r * scale, tier.h * scale, 16), foliageMat);
    cone.position.y = tier.y * scale;
    g.add(cone);

    // Crisp luminous snow/starlight rim particles right along each bough edge
    const edgeY = (tier.y - tier.h * 0.46) * scale;
    const edgeR = tier.r * scale * 1.02;
    const rimCount = 26;
    for (let i = 0; i < rimCount; i++) {
      const a = (i / rimCount) * Math.PI * 2;
      particles.push({
        x: x + Math.cos(a) * edgeR,
        y: baseY + edgeY,
        z: z + Math.sin(a) * edgeR,
        color: i % 3 === 0 ? '#ffe49e' : snowEdgeColor,
        size: 4.4,
        drift: 0.002,
      });
    }
  }

  parent.add(g);
}

/* ==========================================================================
   Scene 1: Viral Golden Spiral Christmas Tree (星光螺旋树)
   Sculpted luminous emerald-gold tiered core + 4,800 crisp tight spiral particles + metallic baubles
   ========================================================================== */
function buildGoldenSpiralTree(material) {
  const group = new THREE.Group();
  const particles = [];

  const baseY = -1.32;
  const totalH = 2.66;
  const maxR = 1.12;

  // 1. Sculpted translucent-emerald tiered Christmas Tree core (gives crystal-clear silhouette & depth!)
  const treeCoreGroup = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.19, 0.36, 16),
    new THREE.MeshStandardMaterial({ color: 0x523118, roughness: 0.7 })
  );
  trunk.position.y = baseY + 0.12;
  treeCoreGroup.add(trunk);

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x124734,
    emissive: 0x0b3625,
    emissiveIntensity: 0.55,
    roughness: 0.48,
    metalness: 0.2,
  });

  const tiers = [
    { y: baseY + 0.56, r: 1.08, h: 0.88 },
    { y: baseY + 1.06, r: 0.88, h: 0.82 },
    { y: baseY + 1.54, r: 0.67, h: 0.74 },
    { y: baseY + 1.98, r: 0.46, h: 0.66 },
    { y: baseY + 2.34, r: 0.26, h: 0.52 },
  ];

  for (const tier of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 32), coreMat);
    cone.position.y = tier.y;
    treeCoreGroup.add(cone);

    // Dense glistening golden frost particles tightly hugging each tier surface & lower bough rim
    const bottomY = tier.y - tier.h / 2;
    for (let i = 0; i < 160; i++) {
      const a = (i / 160) * Math.PI * 2 + Math.random() * 0.04;
      const r = tier.r * 1.015;
      particles.push({
        x: Math.cos(a) * r,
        y: bottomY + (Math.random() - 0.5) * 0.03,
        z: Math.sin(a) * r,
        color: i % 3 === 0 ? '#fff6d8' : '#ffd573',
        size: 4.5 + Math.random() * 2.5,
        drift: 0.002,
      });
    }

    // Surface pine shimmer tightly bound to cone wall (zero messy scatter)
    for (let i = 0; i < 240; i++) {
      const u = Math.random();
      const y = bottomY + u * tier.h;
      const r = (1 - u) * tier.r * 1.02;
      const a = Math.random() * Math.PI * 2;
      particles.push({
        x: Math.cos(a) * r,
        y,
        z: Math.sin(a) * r,
        color: i % 4 === 0 ? '#5ce09e' : i % 2 === 0 ? '#ffdf8c' : '#ffeec4',
        size: 3.6 + Math.random() * 2.8,
        drift: 0.003,
      });
    }
  }
  group.add(treeCoreGroup);

  // 2. Signature Viral Bright Double-Helix Golden Stardust Ribbons tightly wrapping the tree!
  for (let ribbon = 0; ribbon < 2; ribbon++) {
    const startAngle = ribbon * Math.PI;
    const turns = 4.6;
    const steps = 650;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const y = baseY + 0.16 + t * (totalH - 0.2);
      const r = (1 - t * 0.94) * (maxR * 1.05);
      const angle = startAngle + t * Math.PI * 2 * turns;

      // Dense tight core ribbon strand
      const jitter = (Math.random() - 0.5) * 0.022;
      particles.push({
        x: Math.cos(angle) * (r + jitter),
        y: y + (Math.random() - 0.5) * 0.018,
        z: Math.sin(angle) * (r + jitter),
        color: ribbon === 0 ? '#fff7d6' : '#ffc957',
        size: ribbon === 0 ? 6.8 + Math.random() * 3.0 : 5.6 + Math.random() * 2.8,
        speed: 1.8 + Math.random() * 1.2,
        drift: 0.003,
      });
    }
  }

  // 3. Sculpted Glossy Metallic Christmas Baubles (Ruby Red & Champagne Gold)
  const baubleGeo = new THREE.SphereGeometry(0.068, 16, 16);
  const redBaubleMat = new THREE.MeshStandardMaterial({
    color: 0xd92638,
    emissive: 0x6e0e18,
    emissiveIntensity: 0.55,
    roughness: 0.15,
    metalness: 0.72,
  });
  const goldBaubleMat = new THREE.MeshStandardMaterial({
    color: 0xffd875,
    emissive: 0x805514,
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.92,
  });

  for (let i = 0; i < 34; i++) {
    const t = 0.08 + (i / 34) * 0.78;
    const y = baseY + 0.24 + t * (totalH - 0.35);
    const r = (1 - t) * (maxR * 0.98) + 0.05;
    const angle = i * 2.39996; // Golden angle distribution!
    const bauble = new THREE.Mesh(baubleGeo, i % 2 === 0 ? redBaubleMat : goldBaubleMat);
    bauble.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    group.add(bauble);
  }

  // 4. Sculpted Gift Boxes around base
  addSculptedGiftBox(group, -0.58, baseY, 0.52, 0.3, 0.24, 0.3, 0xc82b39, 0xffe28a, 0.3);
  addSculptedGiftBox(group, 0.54, baseY, 0.46, 0.25, 0.22, 0.25, 0x247d58, 0xffe28a, -0.4);
  addSculptedGiftBox(group, 0.08, baseY, -0.66, 0.28, 0.22, 0.26, 0xd48e32, 0xfff2cc, 0.15);

  // 5. Crisp Golden Floor Light Ring
  for (let i = 0; i < 240; i++) {
    const ring = i % 2;
    const r = ring === 0 ? 1.15 : 1.42;
    const a = (i / 120) * Math.PI * 2;
    particles.push({
      x: Math.cos(a) * r,
      y: baseY - 0.01,
      z: Math.sin(a) * r,
      color: ring === 0 ? '#ffe8a8' : '#ffd06b',
      size: 4.5,
      drift: 0.002,
    });
  }

  // 6. Sculpted 3D Golden Star Topper + Sparkle Halo
  const starMesh = createStarMesh(1.05, 0xffe799, 0xffb833);
  starMesh.position.set(0, baseY + totalH + 0.16, 0);
  group.add(starMesh);
  addStarParticles(particles, 0, baseY + totalH + 0.16, 0, 1.05, '#fff8db', '#ffcb5c');

  const points = buildParticlePoints(particles, material);
  group.add(points);

  return {
    group,
    update(time) {
      group.rotation.y = time * 0.22;
      starMesh.rotation.y = time * 0.9;
    },
  };
}

/* ==========================================================================
   Scene 2: Dreamy Pink & Ice-Blue Aurora Tree (粉蓝梦境树)
   Sculpted frosted crystal core + tightly-wound pink/cyan luminous spiral particles + pearls
   ========================================================================== */
function buildAuroraCrystalTree(material) {
  const group = new THREE.Group();
  const particles = [];

  const baseY = -1.32;
  const totalH = 2.64;
  const maxR = 1.12;

  const crystalCoreMat = new THREE.MeshStandardMaterial({
    color: 0x3b6ca8,
    emissive: 0x263f78,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.45,
  });

  const tiers = [
    { y: baseY + 0.56, r: 1.08, h: 0.88 },
    { y: baseY + 1.06, r: 0.88, h: 0.82 },
    { y: baseY + 1.54, r: 0.67, h: 0.74 },
    { y: baseY + 1.98, r: 0.46, h: 0.66 },
    { y: baseY + 2.34, r: 0.26, h: 0.52 },
  ];

  for (let ti = 0; ti < tiers.length; ti++) {
    const tier = tiers[ti];
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 32), crystalCoreMat);
    cone.position.y = tier.y;
    group.add(cone);

    const bottomY = tier.y - tier.h / 2;
    // Luminous rose-pink & icy-cyan scalloped bough rims
    for (let i = 0; i < 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      const r = tier.r * 1.02;
      particles.push({
        x: Math.cos(a) * r,
        y: bottomY + Math.sin(a * 8) * 0.025,
        z: Math.sin(a) * r,
        color: ti % 2 === 0 ? '#8be8ff' : '#ffa6d0',
        size: 4.8 + Math.random() * 2.2,
        drift: 0.002,
      });
    }

    // Tight surface aurora shimmer
    for (let i = 0; i < 240; i++) {
      const u = Math.random();
      const y = bottomY + u * tier.h;
      const r = (1 - u) * tier.r * 1.02;
      const a = Math.random() * Math.PI * 2;
      const pick = Math.random();
      const col = pick < 0.38 ? '#7be6ff' : pick < 0.74 ? '#ff9ec9' : '#d5b8ff';
      particles.push({
        x: Math.cos(a) * r,
        y,
        z: Math.sin(a) * r,
        color: col,
        size: 3.8 + Math.random() * 2.5,
        drift: 0.003,
      });
    }
  }

  // Twin Flowing Aurora Ribbons (Ice Cyan + Sakura Pink)
  for (let ribbon = 0; ribbon < 2; ribbon++) {
    const offset = ribbon * Math.PI;
    for (let s = 0; s < 640; s++) {
      const t = s / 640;
      const y = baseY + 0.16 + t * (totalH - 0.18);
      const r = (1 - t * 0.92) * (maxR * 1.07);
      const angle = offset + t * Math.PI * 2 * 4.4;
      particles.push({
        x: Math.cos(angle) * r,
        y,
        z: Math.sin(angle) * r,
        color: ribbon === 0 ? '#9cf0ff' : '#ffb3da',
        size: 6.5 + Math.random() * 2.6,
        speed: 1.9,
        drift: 0.004,
      });
    }
  }

  // Pearl & Rose-Crystal Baubles
  const baubleGeo = new THREE.SphereGeometry(0.064, 16, 16);
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xff8ec4, emissive: 0x7a2452, emissiveIntensity: 0.55, roughness: 0.16, metalness: 0.6 });
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xbef4ff, emissive: 0x2a6c8c, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.75 });
  for (let i = 0; i < 32; i++) {
    const t = 0.09 + (i / 32) * 0.76;
    const y = baseY + 0.24 + t * (totalH - 0.35);
    const r = (1 - t) * (maxR * 0.98) + 0.05;
    const angle = i * 2.39996;
    const b = new THREE.Mesh(baubleGeo, i % 2 === 0 ? pinkMat : iceMat);
    b.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    group.add(b);
  }

  // Sculpted Crystal Star Crown
  const starMesh = createStarMesh(1.02, 0xe8f9ff, 0x80dcff);
  starMesh.position.set(0, baseY + totalH + 0.16, 0);
  group.add(starMesh);
  addStarParticles(particles, 0, baseY + totalH + 0.16, 0, 1.02, '#ffffff', '#94ecff');

  // Glowing floor crystal ring
  for (let i = 0; i < 220; i++) {
    const a = (i / 220) * Math.PI * 2;
    const r = 1.18 + (i % 2) * 0.22;
    particles.push({
      x: Math.cos(a) * r,
      y: baseY - 0.01,
      z: Math.sin(a) * r,
      color: i % 2 === 0 ? '#99ecff' : '#ffb8dc',
      size: 4.4,
      drift: 0.002,
    });
  }

  const points = buildParticlePoints(particles, material);
  group.add(points);

  return {
    group,
    update(time) {
      group.rotation.y = time * 0.24;
      starMesh.rotation.y = -time * 0.95;
    },
  };
}

/* ==========================================================================
   Scene 3: Sculpted Luminous Reindeer & Santa Sleigh (麋鹿拉雪橇)
   Instantly recognizable 3D sculpted reindeer + antlers + Rudolph + red-gold sleigh + stardust trail
   ========================================================================== */
function createCylinderLimb(p0, p1, rTop, rBot, mat) {
  const v0 = new THREE.Vector3(...p0);
  const v1 = new THREE.Vector3(...p1);
  const dir = new THREE.Vector3().subVectors(v1, v0);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, 10);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(v0).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function createSculptedReindeerMesh(isRudolph, particles, worldOffset, scale) {
  const deer = new THREE.Group();
  deer.position.set(...worldOffset);
  deer.scale.setScalar(scale);

  const coatMat = new THREE.MeshStandardMaterial({
    color: 0xd99b4e,
    emissive: 0x5c3610,
    emissiveIntensity: 0.42,
    roughness: 0.32,
    metalness: 0.45,
  });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: 0xffebb8,
    emissive: 0x9c742c,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.75,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xd62839,
    emissive: 0x6b0d17,
    emissiveIntensity: 0.5,
    roughness: 0.3,
  });

  // Sculpted torso
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.48, 8, 16), coatMat);
  body.rotation.z = Math.PI / 2;
  deer.add(body);

  // Graceful neck & head facing +X
  deer.add(createCylinderLimb([0.24, 0.06, 0], [0.44, 0.38, 0], 0.075, 0.11, coatMat));

  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.16, 8, 12), coatMat);
  head.rotation.z = Math.PI / 2 - 0.18;
  head.position.set(0.55, 0.41, 0);
  deer.add(head);

  // Festive red collar + gold bell
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 10, 20), collarMat);
  collar.position.set(0.32, 0.18, 0);
  collar.rotation.set(0.4, Math.PI / 2, 0);
  deer.add(collar);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), antlerMat);
  bell.position.set(0.39, 0.11, 0);
  deer.add(bell);

  // Crisp branching antlers (left & right)
  for (const side of [-1, 1]) {
    const base = [0.46, 0.48, side * 0.05];
    const mid = [0.38, 0.74, side * 0.18];
    const tip = [0.27, 0.92, side * 0.25];
    const tine1 = [0.54, 0.8, side * 0.2];
    const tine2 = [0.47, 0.65, side * 0.22];
    deer.add(createCylinderLimb(base, mid, 0.018, 0.025, antlerMat));
    deer.add(createCylinderLimb(mid, tip, 0.012, 0.018, antlerMat));
    deer.add(createCylinderLimb(mid, tine1, 0.011, 0.016, antlerMat));
    deer.add(createCylinderLimb(base, tine2, 0.011, 0.016, antlerMat));

    // Prancing galloping legs
    deer.add(createCylinderLimb([0.24, -0.05, side * 0.09], [0.42, -0.26, side * 0.09], 0.032, 0.044, coatMat));
    deer.add(createCylinderLimb([0.42, -0.26, side * 0.09], [0.54, -0.45, side * 0.08], 0.024, 0.032, antlerMat));
    deer.add(createCylinderLimb([-0.26, -0.04, side * 0.09], [-0.42, -0.26, side * 0.09], 0.032, 0.046, coatMat));
    deer.add(createCylinderLimb([-0.42, -0.26, side * 0.09], [-0.58, -0.43, side * 0.08], 0.024, 0.032, antlerMat));
  }

  // Fluffy white tail
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0x554422, emissiveIntensity: 0.3 }));
  tail.position.set(-0.39, 0.08, 0);
  deer.add(tail);

  // Rudolph's bright glowing ruby nose!
  if (isRudolph) {
    const noseMat = new THREE.MeshStandardMaterial({
      color: 0xff2b3d,
      emissive: 0xff1e33,
      emissiveIntensity: 1.8,
      roughness: 0.15,
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 14), noseMat);
    nose.position.set(0.69, 0.39, 0);
    deer.add(nose);

    for (let i = 0; i < 12; i++) {
      particles.push({
        x: worldOffset[0] + 0.69 * scale + (Math.random() - 0.5) * 0.05,
        y: worldOffset[1] + 0.39 * scale + (Math.random() - 0.5) * 0.05,
        z: worldOffset[2] + (Math.random() - 0.5) * 0.05,
        color: '#ff384c',
        size: 7.5,
        drift: 0.002,
      });
    }
  }

  // Subtle gold stardust outline clinging tightly to deer contour
  for (let i = 0; i < 80; i++) {
    const a = Math.random() * Math.PI * 2;
    const lx = (Math.random() - 0.5) * 0.8;
    const ly = Math.sin(a) * 0.17;
    const lz = Math.cos(a) * 0.16;
    particles.push({
      x: worldOffset[0] + lx * scale,
      y: worldOffset[1] + ly * scale,
      z: worldOffset[2] + lz * scale,
      color: '#ffe399',
      size: 3.6,
      drift: 0.003,
    });
  }

  return deer;
}

function createSculptedSleighMesh(worldOffset, scale) {
  const sleigh = new THREE.Group();
  sleigh.position.set(...worldOffset);
  sleigh.scale.setScalar(scale);

  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xb81d2b,
    emissive: 0x570a12,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.35,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf5d078,
    emissive: 0x7d5614,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.9,
  });

  // Curved Sleigh Side Panels via ExtrudeGeometry (unmistakable classic Santa Sleigh silhouette!)
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-0.55, -0.1);
  sideShape.lineTo(0.45, -0.1);
  sideShape.quadraticCurveTo(0.62, -0.05, 0.56, 0.2);
  sideShape.quadraticCurveTo(0.44, 0.24, 0.36, 0.1);
  sideShape.lineTo(-0.08, 0.1);
  sideShape.quadraticCurveTo(-0.34, 0.12, -0.5, 0.44);
  sideShape.quadraticCurveTo(-0.66, 0.42, -0.55, -0.1);

  const sideGeo = new THREE.ExtrudeGeometry(sideShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012 });
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(sideGeo, crimsonMat);
    panel.position.z = side * 0.24 - 0.025;
    sleigh.add(panel);

    // Classic curved gold runner
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.62, -0.32, side * 0.24),
      new THREE.Vector3(0.42, -0.32, side * 0.24),
      new THREE.Vector3(0.64, -0.22, side * 0.24),
      new THREE.Vector3(0.7, -0.04, side * 0.24),
      new THREE.Vector3(0.6, 0.03, side * 0.24),
    ]);
    sleigh.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.024, 8, false), goldMat));

    // Runner struts
    sleigh.add(createCylinderLimb([-0.34, -0.32, side * 0.24], [-0.34, -0.1, side * 0.24], 0.02, 0.02, goldMat));
    sleigh.add(createCylinderLimb([0.24, -0.32, side * 0.24], [0.24, -0.1, side * 0.24], 0.02, 0.02, goldMat));
  }

  // Sleigh floor, backrest & gold front rail
  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.06, 0.48), crimsonMat);
  floor.position.set(-0.04, -0.08, 0);
  sleigh.add(floor);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.48), crimsonMat);
  backrest.position.set(-0.48, 0.18, 0);
  backrest.rotation.z = 0.25;
  sleigh.add(backrest);

  const goldTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.52, 10), goldMat);
  goldTrim.rotation.x = Math.PI / 2;
  goldTrim.position.set(-0.54, 0.42, 0);
  sleigh.add(goldTrim);

  // Overflowing colorful Christmas Gift Boxes inside the sleigh!
  addSculptedGiftBox(sleigh, -0.22, -0.05, 0.06, 0.26, 0.26, 0.24, 0x268c60, 0xffe28a, 0.2);
  addSculptedGiftBox(sleigh, 0.06, -0.05, -0.06, 0.22, 0.24, 0.22, 0xf0a830, 0xfff5d6, -0.3);
  addSculptedGiftBox(sleigh, -0.08, 0.16, 0.0, 0.2, 0.18, 0.2, 0x4ca8e0, 0xffdf80, 0.45);

  return sleigh;
}

function buildReindeerSleighScene(material) {
  const group = new THREE.Group();
  const staticParticles = [];
  const flyingGroup = new THREE.Group();
  const flyingParticles = [];

  const baseY = -1.36;

  // 1. Sculpted snowy pine forest nestled below on the snow floor
  addSculptedMiniPine(group, staticParticles, -1.02, baseY, -0.35, 0.92, 0x16523b, '#e3f4ff');
  addSculptedMiniPine(group, staticParticles, -0.42, baseY, -0.82, 1.12, 0x1c6347, '#e3f4ff');
  addSculptedMiniPine(group, staticParticles, 0.58, baseY, -0.76, 1.0, 0x16523b, '#e3f4ff');
  addSculptedMiniPine(group, staticParticles, 1.06, baseY, -0.18, 0.84, 0x1d684a, '#e3f4ff');
  addSculptedMiniPine(group, staticParticles, -0.74, baseY, 0.64, 0.72, 0x1a5e43, '#e3f4ff');
  addSculptedMiniPine(group, staticParticles, 0.76, baseY, 0.66, 0.76, 0x16523b, '#e3f4ff');

  // 2. Sculpted Santa Sleigh + Twin Prancing Reindeer flying cleanly across the center!
  const sleighPos = [-0.66, 0.14, 0.06];
  const deerBackPos = [0.32, 0.34, -0.18];
  const deerLeadPos = [0.88, 0.52, 0.16];

  const sleighMesh = createSculptedSleighMesh(sleighPos, 0.88);
  const deerBack = createSculptedReindeerMesh(false, flyingParticles, deerBackPos, 0.66);
  const deerLead = createSculptedReindeerMesh(true, flyingParticles, deerLeadPos, 0.7);
  flyingGroup.add(sleighMesh, deerBack, deerLead);

  // Gleaming golden rein curves connecting sleigh to both reindeer
  const reinMat = new THREE.MeshStandardMaterial({ color: 0xffe494, emissive: 0xc28a24, emissiveIntensity: 0.75, metalness: 0.9, roughness: 0.2 });
  const rein1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.24, -0.1),
    new THREE.Vector3(0.15, 0.26, -0.16),
    new THREE.Vector3(0.55, 0.52, -0.18),
  ]);
  const rein2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.24, 0.2),
    new THREE.Vector3(0.45, 0.32, 0.18),
    new THREE.Vector3(1.12, 0.72, 0.16),
  ]);
  flyingGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(rein1, 20, 0.012, 6, false), reinMat),
    new THREE.Mesh(new THREE.TubeGeometry(rein2, 20, 0.012, 6, false), reinMat)
  );

  // 3. Tight, vivid golden stardust flight ribbon curving behind the sleigh!
  for (let i = 0; i < 620; i++) {
    const t = i / 620;
    const angle = Math.PI * 0.96 + t * Math.PI * 1.45;
    const radius = 0.74 + t * 0.86;
    const y = 0.06 - t * 1.12 + Math.sin(t * Math.PI * 3) * 0.1;
    const spread = 0.03 + t * 0.09;
    flyingParticles.push({
      x: Math.cos(angle) * radius + (Math.random() - 0.5) * spread,
      y: y + (Math.random() - 0.5) * spread,
      z: Math.sin(angle) * radius + (Math.random() - 0.5) * spread,
      color: i % 3 === 0 ? '#fff9de' : i % 3 === 1 ? '#ffd86e' : '#ffab52',
      size: (1 - t * 0.4) * (4.6 + Math.random() * 3.0),
      drift: 0.006,
    });
  }

  // Radiant North Star high above Rudolph
  const northStar = createStarMesh(0.56, 0xfff0b3, 0xffc64d);
  northStar.position.set(0.86, 1.34, -0.35);
  group.add(northStar);
  addStarParticles(staticParticles, 0.86, 1.34, -0.35, 0.56, '#fff7d6', '#ffd06b');

  flyingGroup.add(buildParticlePoints(flyingParticles, material));
  group.add(flyingGroup, buildParticlePoints(staticParticles, material));

  return {
    group,
    update(time) {
      flyingGroup.position.y = Math.sin(time * 1.4) * 0.08;
      flyingGroup.rotation.z = Math.sin(time * 1.15) * 0.032;
      northStar.rotation.y = time * 1.1;
      group.rotation.y = Math.sin(time * 0.28) * 0.3;
    },
  };
}

/* ==========================================================================
   Scene 4: Sculpted Cozy Winter Cabin Village (雪夜童话屋)
   Warm cedar cabin + glowing amber windows + thick snowy roof + curling particle smoke + pine grove
   ========================================================================== */
function buildWinterCabinScene(material) {
  const group = new THREE.Group();
  const particles = [];
  const smokeParticles = [];

  const baseY = -1.36;

  // 1. Sculpted Alpine Wooden Cabin
  const cabin = new THREE.Group();
  cabin.position.set(0, baseY, 0.08);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c4828,
    emissive: 0x2b1508,
    emissiveIntensity: 0.35,
    roughness: 0.65,
  });
  const snowRoofMat = new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    emissive: 0x263952,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe48a,
    emissive: 0xffb833,
    emissiveIntensity: 1.55,
    roughness: 0.15,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b2010, roughness: 0.7 });

  // Main timber walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.72, 0.92), woodMat);
  walls.position.y = 0.36;
  cabin.add(walls);

  // Steep pitched wooden gable roof + thick pillowy snow blanket
  const roofGeo = new THREE.ConeGeometry(0.92, 0.68, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roofSnow = new THREE.Mesh(roofGeo, snowRoofMat);
  roofSnow.scale.set(1.12, 1.0, 0.94);
  roofSnow.position.y = 1.04;
  cabin.add(roofSnow);

  // Warm glowing doorway & paned windows on front & sides
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.04), windowGlowMat);
  door.position.set(0, 0.21, 0.46);
  cabin.add(door);

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.46, 0.02), frameMat);
  doorFrame.position.set(0, 0.23, 0.455);
  cabin.add(doorFrame);

  for (const sx of [-0.34, 0.34]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.04), windowGlowMat);
    win.position.set(sx, 0.4, 0.46);
    cabin.add(win);
    // Window crossbars
    cabin.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.025, 0.05), frameMat), { position: new THREE.Vector3(sx, 0.4, 0.462) }));
    cabin.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.23, 0.05), frameMat), { position: new THREE.Vector3(sx, 0.4, 0.462) }));
  }

  for (const side of [-1, 1]) {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.24), windowGlowMat);
    sideWin.position.set(side * 0.56, 0.4, 0);
    cabin.add(sideWin);
  }

  // Festive Christmas wreath over front door!
  const wreath = new THREE.Mesh(
    new THREE.TorusGeometry(0.07, 0.022, 10, 20),
    new THREE.MeshStandardMaterial({ color: 0x22824f, emissive: 0x0f3d24, emissiveIntensity: 0.4 })
  );
  wreath.position.set(0, 0.54, 0.48);
  cabin.add(wreath);

  // Stone chimney
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.48, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x8f5d47, roughness: 0.8 })
  );
  chimney.position.set(0.32, 1.14, -0.1);
  cabin.add(chimney);

  group.add(cabin);

  // 2. Crisp Golden Fairy Lights stringing all 4 roof eaves!
  const eaveY = baseY + 0.72;
  const ex = 0.71;
  const ez = 0.6;
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const x = -ex + t * ex * 2;
    particles.push({ x, y: eaveY, z: 0.08 + ez, color: i % 2 === 0 ? '#ffe48f' : '#ff9966', size: 6.4, drift: 0.002 });
    particles.push({ x, y: eaveY, z: 0.08 - ez, color: i % 2 === 0 ? '#ffe48f' : '#ff9966', size: 6.4, drift: 0.002 });
  }
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const z = 0.08 - ez + t * ez * 2;
    particles.push({ x: ex, y: eaveY, z, color: i % 2 === 0 ? '#ffe48f' : '#ff9966', size: 6.4, drift: 0.002 });
    particles.push({ x: -ex, y: eaveY, z, color: i % 2 === 0 ? '#ffe48f' : '#ff9966', size: 6.4, drift: 0.002 });
  }

  // 3. Curling Warm Luminous Chimney Smoke Particles
  for (let i = 0; i < 110; i++) {
    const t = i / 110;
    const spiral = t * Math.PI * 2.4;
    smokeParticles.push({
      x: 0.32 + Math.sin(spiral) * (0.04 + t * 0.2) + t * 0.16,
      y: baseY + 1.42 + t * 0.96,
      z: -0.02 + Math.cos(spiral) * (0.04 + t * 0.15),
      color: t < 0.45 ? '#ffe7bc' : '#d6ebff',
      size: 4.5 + t * 5.0,
      speed: 1.5,
      drift: 0.015,
    });
  }

  // 4. Sculpted Snowy Pine Grove flanking the cabin
  addSculptedMiniPine(group, particles, -1.04, baseY, -0.08, 1.32, 0x17543c, '#e6f5ff');
  addSculptedMiniPine(group, particles, 1.04, baseY, -0.06, 1.18, 0x1b6346, '#e6f5ff');
  addSculptedMiniPine(group, particles, -0.68, baseY, -0.78, 1.04, 0x144a35, '#e6f5ff');
  addSculptedMiniPine(group, particles, 0.72, baseY, -0.74, 0.96, 0x17543c, '#e6f5ff');

  // 5. Warm glowing lantern pathway leading out from doorway
  for (let i = 0; i < 65; i++) {
    const t = i / 65;
    const px = Math.sin(t * Math.PI) * 0.16;
    const pz = 0.6 + t * 0.72;
    particles.push({
      x: px + (Math.random() - 0.5) * 0.16,
      y: baseY + 0.02,
      z: pz,
      color: i % 3 === 0 ? '#ffe082' : '#d8eeff',
      size: i % 3 === 0 ? 5.6 : 3.8,
      drift: 0.002,
    });
  }

  // 6. Sculpted Golden Crescent Moon hanging cleanly in upper sky
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 0.28, 0.45, Math.PI * 2 - 0.45, false);
  moonShape.absarc(0.11, 0.03, 0.22, Math.PI * 2 - 0.72, 0.72, true);
  const moonGeo = new THREE.ExtrudeGeometry(moonShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015 });
  moonGeo.center();
  const moonMesh = new THREE.Mesh(
    moonGeo,
    new THREE.MeshStandardMaterial({ color: 0xfff0b3, emissive: 0xffc84d, emissiveIntensity: 0.95, roughness: 0.2, metalness: 0.7 })
  );
  moonMesh.position.set(-0.74, 1.18, -0.45);
  group.add(moonMesh);

  const mainPoints = buildParticlePoints(particles, material);
  const smokePoints = buildParticlePoints(smokeParticles, material);
  group.add(mainPoints, smokePoints);

  return {
    group,
    update(time) {
      smokePoints.position.y = (time * 0.12) % 0.22;
      group.rotation.y = Math.sin(time * 0.24) * 0.34;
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
