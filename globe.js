import * as THREE from './vendor/three.module.min.js';
import { createGlowParticleMaterial, createParticleScene } from './scenes.js';

/**
 * Procedural High-Resolution 6-Pointed Crystalline Snowflake Texture
 */
function createSnowflakeCrystalTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Soft bokeh halo behind crystal
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 56);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  halo.addColorStop(0.28, 'rgba(235, 246, 255, 0.55)');
  halo.addColorStop(0.65, 'rgba(200, 228, 255, 0.14)');
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Draw crisp 6-pointed dendritic ice crystal arms
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(210, 238, 255, 0.9)';
  ctx.shadowBlur = 6;

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);

    // Main crystal spine
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -44);
    ctx.stroke();

    // Inner & outer branching needles
    ctx.lineWidth = 2.1;
    const branches = [
      { y: -17, len: 12 },
      { y: -29, len: 14 },
      { y: -38, len: 7 },
    ];
    for (const b of branches) {
      ctx.beginPath();
      ctx.moveTo(0, b.y);
      ctx.lineTo(-b.len * 0.75, b.y - b.len * 0.72);
      ctx.moveTo(0, b.y);
      ctx.lineTo(b.len * 0.75, b.y - b.len * 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Central hexagonal ice core
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Custom 3D Glass Dome Material with Fresnel Rim + Dual Studio Specular Reflections
 */
function createGlassDomeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTint: { value: new THREE.Color('#c8e4ff') },
      uRimColor: { value: new THREE.Color('#ffe9be') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint;
      uniform vec3 uRimColor;

      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);

        // Glass Fresnel rim luminance
        float fresnel = pow(1.0 - ndotv, 2.85);
        float tightRim = pow(1.0 - ndotv, 6.0);

        // Studio specular reflection #1 (upper-left curved window glare)
        vec3 L1 = normalize(vec3(-0.62, 0.72, 0.58));
        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(max(dot(N, H1), 0.0), 42.0) * 0.85;
        float softWindow = pow(max(dot(N, H1), 0.0), 9.0) * 0.16;

        // Warm rim reflection #2 (lower-right gold bounce)
        vec3 L2 = normalize(vec3(0.76, -0.22, 0.52));
        vec3 H2 = normalize(L2 + V);
        float spec2 = pow(max(dot(N, H2), 0.0), 26.0) * 0.38;

        vec3 col = mix(uTint, uRimColor, tightRim * 0.65);
        col += vec3(1.0, 0.99, 0.97) * (spec1 + softWindow);
        col += uRimColor * spec2;

        // Keep center crystal-clear so particles shine vividly
        float alpha = clamp(fresnel * 0.42 + tightRim * 0.34 + spec1 * 0.82 + softWindow * 0.5 + spec2 * 0.55 + 0.025, 0.0, 0.88);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

/**
 * Custom Textured Rotating 3D Snowflake Shader (for Snow Globe internal snow)
 */
function createSnowFlakeShaderMaterial(crystalTex, pixelRatio) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: crystalTex },
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAngle;
      attribute float aSpin;
      attribute float aAlpha;

      uniform float uTime;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vRot;
      varying float vAlpha;

      void main() {
        vColor = color;
        vRot = aAngle + uTime * aSpin;
        vAlpha = aAlpha;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aSize * uPixelRatio * (9.2 / max(-mvPosition.z, 1.5));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;

      varying vec3 vColor;
      varying float vRot;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float c = cos(vRot);
        float s = sin(vRot);
        vec2 ruv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + vec2(0.5);

        vec4 tex = texture2D(uMap, ruv);
        if (tex.a < 0.05) discard;

        gl_FragColor = vec4(tex.rgb * vColor, tex.a * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexColors: true,
  });
}

/**
 * Engraved Brass Plaque CanvasTexture wrapped around the 3D pedestal front
 */
function createPlaqueTexture(recipientName) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d');

  // Brushed antique gold gradient
  const grad = ctx.createLinearGradient(0, 0, 512, 144);
  grad.addColorStop(0, '#c29242');
  grad.addColorStop(0.28, '#f7dd98');
  grad.addColorStop(0.5, '#ffeab3');
  grad.addColorStop(0.75, '#d4a34c');
  grad.addColorStop(1, '#9c6e26');
  ctx.fillStyle = grad;
  roundRect(ctx, 8, 8, 496, 128, 20);
  ctx.fill();

  // Inner embossed bezel
  ctx.strokeStyle = 'rgba(72, 42, 10, 0.55)';
  ctx.lineWidth = 3;
  roundRect(ctx, 18, 18, 476, 108, 14);
  ctx.stroke();

  // Corner brass rivets
  for (const [rx, ry] of [[34, 34], [478, 34], [34, 110], [478, 110]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#6e4714';
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#4a2d0b';
  ctx.font = '700 22px Georgia, serif';
  ctx.fillText('MERRY CHRISTMAS · 2026', 256, 56);

  ctx.fillStyle = '#2b1704';
  ctx.font = '700 40px "Noto Serif SC", "Songti SC", serif';
  const label = `To ${(recipientName || '亲爱的你').slice(0, 12)}`;
  ctx.fillText(label, 256, 106);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const THEME_3D_COLORS = {
  velvet: {
    base: 0x4f171a,
    rim: '#ffe7b3',
    tint: '#cfe5ff',
    sky: 0x0b1522,
    lightWarm: 0xffc878,
  },
  frost: {
    base: 0x162d52,
    rim: '#e0f2ff',
    tint: '#b8dcff',
    sky: 0x07142b,
    lightWarm: 0xaad8ff,
  },
  pine: {
    base: 0x1a3829,
    rim: '#f5d293',
    tint: '#d6f0e4',
    sky: 0x091c16,
    lightWarm: 0xffd088,
  },
};

export class SnowGlobeEngine {
  constructor({ ambientCanvas, globeContainer }) {
    this.ambientCanvas = ambientCanvas;
    this.ambientCtx = ambientCanvas.getContext('2d');
    this.container = globeContainer;

    this.motionPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.rafId = null;
    this.clock = new THREE.Clock();
    this.elapsedTime = 0;

    this.currentSceneId = 'golden-tree';
    this.currentTheme = 'velvet';
    this.turbulence = 0.25;
    this.shakeTime = 0;

    // 3D Orbit state
    this.targetRotY = 0;
    this.currentRotY = 0;
    this.targetRotX = 0.08;
    this.currentRotX = 0.08;
    this.isDragging = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;

    this._initAmbientSnow();
    this._initThreeScene();
    this._bindInteractions();

    this._renderOneFrame(0.016);
    if (!this.motionPaused) {
      this.start();
    }
  }

  /* ========================================================================
     Full-Screen Ambient Crystalline Snowfall
     ======================================================================== */
  _initAmbientSnow() {
    this.ambientCrystalCanvas = this._createSmallCrystalSprite();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.ambientW = window.innerWidth;
      this.ambientH = window.innerHeight;
      this.ambientCanvas.width = Math.floor(this.ambientW * dpr);
      this.ambientCanvas.height = Math.floor(this.ambientH * dpr);
      this.ambientCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    this.ambientFlakes = Array.from({ length: 58 }, () => ({
      x: Math.random() * this.ambientW,
      y: Math.random() * this.ambientH,
      size: 6 + Math.random() * 14,
      vy: 0.32 + Math.random() * 0.72,
      vx: -0.22 + Math.random() * 0.44,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.025,
      gold: Math.random() < 0.22,
      alpha: 0.22 + Math.random() * 0.52,
    }));
  }

  _createSmallCrystalSprite() {
    const s = 48;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    const mid = s / 2;

    const grad = ctx.createRadialGradient(mid, mid, 1, mid, mid, 20);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.4, 'rgba(225,242,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    ctx.save();
    ctx.translate(mid, mid);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -16);
      ctx.moveTo(0, -9);
      ctx.lineTo(-4, -13);
      ctx.moveTo(0, -9);
      ctx.lineTo(4, -13);
      ctx.stroke();
    }
    ctx.restore();
    return c;
  }

  /* ========================================================================
     True 3D WebGL Snow Globe (Three.js)
     ======================================================================== */
  _initThreeScene() {
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
    this.camera.position.set(0, 0.45, 9.65);
    this.camera.lookAt(0, -0.34, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.container.innerHTML = '';
    this.renderer.domElement.className = 'webgl-globe-canvas';
    this.container.appendChild(this.renderer.domElement);

    const resizeGlobe = () => {
      const rect = this.container.getBoundingClientRect();
      const w = Math.max(280, Math.floor(rect.width || 420));
      const h = Math.max(300, Math.floor(rect.height || 460));
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    };
    resizeGlobe();
    this._resizeObserver = new ResizeObserver(resizeGlobe);
    this._resizeObserver.observe(this.container);

    // 3-Point Festive Lighting + Front Pedestal Fill for rich brass & velvet luster
    this.ambientLight = new THREE.AmbientLight(0xe4eeff, 0.95);
    this.scene.add(this.ambientLight);

    this.warmKeyLight = new THREE.PointLight(0xffcf82, 4.2, 20);
    this.warmKeyLight.position.set(-3.0, 3.4, 5.6);
    this.scene.add(this.warmKeyLight);

    this.frontFillLight = new THREE.PointLight(0xffe9c2, 2.8, 16);
    this.frontFillLight.position.set(0.6, -1.5, 5.4);
    this.scene.add(this.frontFillLight);

    this.coolRimLight = new THREE.DirectionalLight(0xa4ceff, 1.5);
    this.coolRimLight.position.set(4.5, 2.2, -3.5);
    this.scene.add(this.coolRimLight);

    this.innerCoreLight = new THREE.PointLight(0xffd78c, 2.2, 6);
    this.innerCoreLight.position.set(0, 0.15, 0.5);
    this.scene.add(this.innerCoreLight);

    // Master rotating Snow Globe assembly
    this.globeRoot = new THREE.Group();
    this.globeRoot.position.y = 0.08;
    this.scene.add(this.globeRoot);

    this.GLOBE_RADIUS = 2.28;

    // 1. Subtle deep-sky back shell inside globe so bright particles pop cleanly
    const backSkyGeo = new THREE.SphereGeometry(this.GLOBE_RADIUS * 0.992, 48, 48);
    this.backSkyMat = new THREE.MeshBasicMaterial({
      color: 0x0b1522,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.72,
    });
    const backSky = new THREE.Mesh(backSkyGeo, this.backSkyMat);
    this.globeRoot.add(backSky);

    // 2. Sculpted 3D Snowy Floor Mound inside the bottom of the dome
    const snowCapGeo = new THREE.SphereGeometry(
      this.GLOBE_RADIUS * 0.96,
      48,
      24,
      0,
      Math.PI * 2,
      Math.PI * 0.67,
      Math.PI * 0.33
    );
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xeef6ff,
      roughness: 0.58,
      metalness: 0.08,
      emissive: 0x162438,
      emissiveIntensity: 0.38,
    });
    const snowBowl = new THREE.Mesh(snowCapGeo, snowMat);
    this.globeRoot.add(snowBowl);

    // Gently domed top snow surface covering the snow bowl at y = -1.38
    const snowDiskGeo = new THREE.CircleGeometry(this.GLOBE_RADIUS * 0.785, 48);
    snowDiskGeo.rotateX(-Math.PI / 2);
    const posAttr = snowDiskGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const r = Math.hypot(vx, vz) / (this.GLOBE_RADIUS * 0.785);
      // Soft pillowy snow drift height
      const driftY = (1 - r * r) * 0.16 + Math.sin(vx * 2.4) * Math.cos(vz * 2.2) * 0.04;
      posAttr.setY(i, driftY);
    }
    snowDiskGeo.computeVertexNormals();
    const snowSurface = new THREE.Mesh(snowDiskGeo, snowMat);
    snowSurface.position.y = -1.42;
    this.globeRoot.add(snowSurface);

    // 3. Carved 3D Music-Box Pedestal Base (LatheGeometry)
    this._buildPedestalBase();

    // 4. Shared Glowing Particle Material & Active Diorama Scene
    this.particleMaterial = createGlowParticleMaterial(this.pixelRatio);
    this.sceneHolder = new THREE.Group();
    this.globeRoot.add(this.sceneHolder);
    this.activeDiorama = null;
    this.setScene(this.currentSceneId);

    // 5. 3D Floating Photo Locket Ornament (hidden until photo uploaded)
    this._buildPhotoMedallion();

    // 6. Crystalline Textured 3D Snowflakes inside the Glass Dome
    this._buildInternalSnowParticles();

    // 7. Outer Crystal Glass Dome (Fresnel + Dual Specular Glare Shader)
    const domeGeo = new THREE.SphereGeometry(this.GLOBE_RADIUS, 64, 64);
    this.glassMat = createGlassDomeMaterial();
    const domeMesh = new THREE.Mesh(domeGeo, this.glassMat);
    domeMesh.renderOrder = 20;
    this.globeRoot.add(domeMesh);

    this.setTheme(this.currentTheme);
  }

  _buildPedestalBase() {
    this.pedestalGroup = new THREE.Group();
    this.pedestalGroup.position.y = -1.86;
    this.globeRoot.add(this.pedestalGroup);

    // Ornate lathe silhouette for antique music box base
    const profile = [
      new THREE.Vector2(1.48, 0.24),
      new THREE.Vector2(1.62, 0.14),
      new THREE.Vector2(1.66, 0.0),
      new THREE.Vector2(1.78, -0.35),
      new THREE.Vector2(1.94, -0.78),
      new THREE.Vector2(2.04, -0.92),
      new THREE.Vector2(2.04, -1.04),
      new THREE.Vector2(1.92, -1.1),
      new THREE.Vector2(0.0, -1.1),
    ];
    const baseGeo = new THREE.LatheGeometry(profile, 64);
    this.pedestalBodyMat = new THREE.MeshStandardMaterial({
      color: 0x4f171a,
      roughness: 0.28,
      metalness: 0.25,
    });
    const baseMesh = new THREE.Mesh(baseGeo, this.pedestalBodyMat);
    this.pedestalGroup.add(baseMesh);

    // Brushed Brass Upper Collar & Lower Accent Ring
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xecc777,
      roughness: 0.24,
      metalness: 0.85,
      emissive: 0x2b1b05,
      emissiveIntensity: 0.25,
    });
    const upperCollar = new THREE.Mesh(new THREE.TorusGeometry(1.61, 0.075, 20, 64), goldMat);
    upperCollar.rotation.x = Math.PI / 2;
    upperCollar.position.y = 0.15;
    this.pedestalGroup.add(upperCollar);

    const lowerRing = new THREE.Mesh(new THREE.TorusGeometry(1.99, 0.045, 16, 64), goldMat);
    lowerRing.rotation.x = Math.PI / 2;
    lowerRing.position.y = -0.91;
    this.pedestalGroup.add(lowerRing);

    // Curved Engraved Brass Nameplate mounted on the front face of the pedestal
    const plaqueGeo = new THREE.CylinderGeometry(1.81, 1.9, 0.44, 36, 1, true, -0.58, 1.16);
    this.plaqueMat = new THREE.MeshStandardMaterial({
      map: createPlaqueTexture('亲爱的你'),
      roughness: 0.28,
      metalness: 0.65,
    });
    const plaqueMesh = new THREE.Mesh(plaqueGeo, this.plaqueMat);
    plaqueMesh.position.y = -0.44;
    this.pedestalGroup.add(plaqueMesh);
  }

  _buildPhotoMedallion() {
    this.photoGroup = new THREE.Group();
    this.photoGroup.visible = false;
    // Float elegantly in front-right foreground inside the 3D globe so it harmonizes with the particle tree!
    this.photoGroup.position.set(0.0, 0.05, 0.72);
    this.globeRoot.add(this.photoGroup);

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xf4d284,
      roughness: 0.22,
      metalness: 0.88,
      emissive: 0x3b2608,
      emissiveIntensity: 0.3,
    });

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.048, 20, 48), frameMat);
    this.photoGroup.add(ring);

    // Hanging ornament cap
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.13, 16), frameMat);
    cap.position.y = 0.7;
    this.photoGroup.add(cap);

    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 12, 24), frameMat);
    bail.position.y = 0.8;
    this.photoGroup.add(bail);

    // Front & back circular photo faces
    const diskGeo = new THREE.CircleGeometry(0.635, 48);
    this.photoFaceMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    const disk = new THREE.Mesh(diskGeo, this.photoFaceMat);
    this.photoGroup.add(disk);
  }

  _buildInternalSnowParticles() {
    this.snowCount = 210;
    this.snowCrystalTex = createSnowflakeCrystalTexture();
    this.snowMat = createSnowFlakeShaderMaterial(this.snowCrystalTex, this.pixelRatio);

    const positions = new Float32Array(this.snowCount * 3);
    const colors = new Float32Array(this.snowCount * 3);
    const sizes = new Float32Array(this.snowCount);
    const angles = new Float32Array(this.snowCount);
    const spins = new Float32Array(this.snowCount);
    const alphas = new Float32Array(this.snowCount);

    this.snowData = [];
    const maxR = this.GLOBE_RADIUS * 0.91;
    const c = new THREE.Color();

    for (let i = 0; i < this.snowCount; i++) {
      // Distribute flakes mostly in the outer crystal shell so the center particle scene stays crisp!
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = (0.48 + 0.52 * Math.sqrt(Math.random())) * maxR;

      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = Math.max(-1.26, r * Math.cos(phi));
      const z = r * Math.sin(phi) * Math.sin(theta);

      const isGoldDust = i % 4 === 0;
      c.set(isGoldDust ? '#ffe49e' : '#ffffff');

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

      // Delicate, crisp crystalline ice-flake sizes
      sizes[i] = isGoldDust ? 3.2 + Math.random() * 3.8 : 4.2 + Math.random() * 6.8;
      angles[i] = Math.random() * Math.PI * 2;
      spins[i] = (Math.random() - 0.5) * 1.4;
      alphas[i] = 0.42 + Math.random() * 0.44;

      this.snowData.push({
        vx: (Math.random() - 0.5) * 0.008,
        vy: -(0.006 + Math.random() * 0.012),
        vz: (Math.random() - 0.5) * 0.008,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.snowGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.snowGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.snowGeo.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1));
    this.snowGeo.setAttribute('aSpin', new THREE.BufferAttribute(spins, 1));
    this.snowGeo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

    this.snowPoints = new THREE.Points(this.snowGeo, this.snowMat);
    this.snowPoints.renderOrder = 12;
    this.globeRoot.add(this.snowPoints);
  }

  /* ========================================================================
     Public Controls: Scene, Theme, Plaque, Photo, Shake, Pause
     ======================================================================== */
  setScene(sceneId) {
    this.currentSceneId = sceneId;
    if (this.activeDiorama) {
      this.sceneHolder.remove(this.activeDiorama.group);
      this.activeDiorama.group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
    }
    this.activeDiorama = createParticleScene(sceneId, this.particleMaterial);
    this.sceneHolder.add(this.activeDiorama.group);

    if (this.motionPaused) {
      this._renderOneFrame(0);
    }
  }

  setTheme(themeId) {
    this.currentTheme = themeId;
    const cfg = THEME_3D_COLORS[themeId] || THEME_3D_COLORS.velvet;
    if (this.pedestalBodyMat) this.pedestalBodyMat.color.setHex(cfg.base);
    if (this.backSkyMat) this.backSkyMat.color.setHex(cfg.sky);
    if (this.glassMat) {
      this.glassMat.uniforms.uTint.value.set(cfg.tint);
      this.glassMat.uniforms.uRimColor.value.set(cfg.rim);
    }
    if (this.warmKeyLight) this.warmKeyLight.color.setHex(cfg.lightWarm);

    if (this.motionPaused) {
      this._renderOneFrame(0);
    }
  }

  setPlaqueName(name) {
    if (!this.plaqueMat) return;
    if (this.plaqueMat.map) this.plaqueMat.map.dispose();
    this.plaqueMat.map = createPlaqueTexture(name);
    this.plaqueMat.needsUpdate = true;

    if (this.motionPaused) {
      this._renderOneFrame(0);
    }
  }

  setPhoto(dataUrl, filterMode = 'warm') {
    if (!dataUrl) {
      this.photoGroup.visible = false;
      this.sceneHolder.position.set(0, 0, 0);
      this.sceneHolder.scale.setScalar(1);
      if (this.motionPaused) this._renderOneFrame(0);
      return;
    }

    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      if (filterMode === 'warm') {
        ctx.filter = 'sepia(0.16) saturate(1.18) contrast(1.04) brightness(1.04)';
      } else if (filterMode === 'frost') {
        ctx.filter = 'saturate(0.86) hue-rotate(8deg) contrast(1.06) brightness(1.06)';
      }
      ctx.drawImage(img, 0, 0, 256, 256);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      if (this.photoFaceMat.map) this.photoFaceMat.map.dispose();
      this.photoFaceMat.map = tex;
      this.photoFaceMat.needsUpdate = true;
      this.photoGroup.visible = true;

      // Gently nudge particle diorama back slightly so the 3D photo medallion gleams in foreground
      this.sceneHolder.position.set(0, 0, -0.35);
      this.sceneHolder.scale.setScalar(0.92);
      if (this.motionPaused) this._renderOneFrame(0);
    };
    img.src = dataUrl;
  }

  shake() {
    this.turbulence = 3.6;
    this.shakeTime = 0.65;

    const pos = this.snowGeo.attributes.position;
    for (let i = 0; i < this.snowCount; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const angle = Math.atan2(z, x) + Math.PI * 0.45;
      const speed = 0.045 + Math.random() * 0.065;
      this.snowData[i].vx += Math.cos(angle) * speed + (Math.random() - 0.5) * 0.04;
      this.snowData[i].vy += 0.03 + Math.random() * 0.055;
      this.snowData[i].vz += Math.sin(angle) * speed + (Math.random() - 0.5) * 0.04;
    }

    if (this.motionPaused) {
      this._stepInternalSnow(0.08);
      this._renderOneFrame(0.05);
    }
  }

  captureSnapshotDataUrl() {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  /* ========================================================================
     360° Pointer Drag & Keyboard Interaction
     ======================================================================== */
  _bindInteractions() {
    const el = this.container;
    if (!el) return;

    el.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      el.setPointerCapture?.(e.pointerId);
    });

    el.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      this.targetRotY += dx * 0.011;
      this.targetRotX = Math.max(-0.34, Math.min(0.46, this.targetRotX + dy * 0.008));

      if (Math.hypot(dx, dy) > 8) {
        this.turbulence = Math.min(1.6, this.turbulence + 0.08);
      }
    });

    const endDrag = () => {
      this.isDragging = false;
    };
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);

    el.addEventListener('dblclick', () => this.shake());

    el.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.shake();
      } else if (e.code === 'ArrowLeft') {
        this.targetRotY -= 0.35;
      } else if (e.code === 'ArrowRight') {
        this.targetRotY += 0.35;
      }
    });
  }

  setMotionPaused(paused) {
    this.motionPaused = paused;
    if (paused) {
      this.stop();
      this._renderOneFrame(0);
    } else {
      this.clock.getDelta();
      this.start();
    }
  }

  isMotionPaused() {
    return this.motionPaused;
  }

  start() {
    if (this.rafId !== null) return;
    this.clock.getDelta();
    const tick = () => {
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this._renderOneFrame(dt);
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _stepAmbientSnow() {
    const ctx = this.ambientCtx;
    ctx.clearRect(0, 0, this.ambientW, this.ambientH);

    for (const f of this.ambientFlakes) {
      if (!this.motionPaused) {
        f.phase += 0.014;
        f.rot += f.spin;
        f.x += f.vx + Math.sin(f.phase) * 0.38;
        f.y += f.vy;
        if (f.y > this.ambientH + 20) {
          f.y = -20;
          f.x = Math.random() * this.ambientW;
        }
        if (f.x < -20) f.x = this.ambientW + 20;
        if (f.x > this.ambientW + 20) f.x = -20;
      }

      ctx.save();
      ctx.globalAlpha = f.alpha;
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      if (f.gold) {
        const g = ctx.createRadialGradient(0, 0, 0.5, 0, 0, f.size * 0.45);
        g.addColorStop(0, 'rgba(255, 238, 180, 1)');
        g.addColorStop(0.5, 'rgba(240, 198, 108, 0.45)');
        g.addColorStop(1, 'rgba(240, 198, 108, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, f.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.drawImage(this.ambientCrystalCanvas, -f.size / 2, -f.size / 2, f.size, f.size);
      }
      ctx.restore();
    }
  }

  _stepInternalSnow(dt) {
    const pos = this.snowGeo.attributes.position;
    const maxR = this.GLOBE_RADIUS * 0.91;
    const stepScale = dt * 60;
    this.turbulence = Math.max(0.24, this.turbulence * Math.pow(0.985, stepScale));

    for (let i = 0; i < this.snowCount; i++) {
      const d = this.snowData[i];
      d.phase += 0.03 * stepScale;

      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      // Swirling 3D spherical vortex when shaken
      if (this.turbulence > 0.35) {
        const radial = Math.hypot(x, z) || 0.01;
        d.vx += (-z / radial) * 0.0022 * this.turbulence;
        d.vz += (x / radial) * 0.0022 * this.turbulence;
        d.vy += 0.0011 * this.turbulence;
      }

      // Air drag & gentle winter gravity
      d.vx = d.vx * 0.962 + Math.sin(d.phase) * 0.0008;
      d.vz = d.vz * 0.962 + Math.cos(d.phase * 0.85) * 0.0008;
      d.vy = d.vy * 0.962 - 0.00045;

      x += d.vx * stepScale;
      y += d.vy * stepScale;
      z += d.vz * stepScale;

      // Recycle snowflakes softly from the top of the dome once they touch the snow floor
      if (y < -1.3) {
        const a = Math.random() * Math.PI * 2;
        const rr = Math.sqrt(Math.random()) * maxR * 0.72;
        x = Math.cos(a) * rr;
        z = Math.sin(a) * rr;
        y = Math.sqrt(Math.max(0.1, maxR * maxR - x * x - z * z)) * (0.72 + Math.random() * 0.24);
        d.vx = (Math.random() - 0.5) * 0.008;
        d.vy = -(0.005 + Math.random() * 0.01);
        d.vz = (Math.random() - 0.5) * 0.008;
      }

      // Confine strictly inside the 3D crystal dome
      const dist = Math.hypot(x, y, z);
      if (dist > maxR) {
        const k = (maxR - 0.02) / dist;
        x *= k;
        y *= k;
        z *= k;
        d.vx *= -0.45;
        d.vy *= -0.35;
        d.vz *= -0.45;
      }

      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
  }

  _renderOneFrame(dt) {
    this._stepAmbientSnow();

    if (!this.motionPaused) {
      this.elapsedTime += dt;
      // Keep the pedestal & brass plaque gently centered facing front while the inner particle scene rotates!
      if (!this.isDragging) {
        this.targetRotY += (0 - this.targetRotY) * Math.min(1, dt * 0.35);
      }
      this._stepInternalSnow(dt);
    }

    // Smooth 3D orbit inertia
    this.currentRotY += (this.targetRotY - this.currentRotY) * 0.1;
    this.currentRotX += (this.targetRotX - this.currentRotX) * 0.1;

    // Physical shake jiggle
    let shakeOffsetX = 0;
    let shakeRoll = 0;
    if (this.shakeTime > 0 && !this.motionPaused) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeTime / 0.65;
      shakeOffsetX = Math.sin(this.shakeTime * 48) * 0.16 * decay;
      shakeRoll = Math.sin(this.shakeTime * 48) * 0.09 * decay;
    }

    this.globeRoot.position.x = shakeOffsetX;
    this.globeRoot.rotation.set(this.currentRotX, this.currentRotY, shakeRoll);

    // Update luminous shaders & active particle diorama animation
    this.particleMaterial.uniforms.uTime.value = this.elapsedTime;
    this.snowMat.uniforms.uTime.value = this.elapsedTime;
    if (this.activeDiorama && !this.motionPaused) {
      this.activeDiorama.update(this.elapsedTime);
    }

    if (this.photoGroup.visible && !this.motionPaused) {
      this.photoGroup.position.y = 0.05 + Math.sin(this.elapsedTime * 1.4) * 0.06;
      this.photoGroup.rotation.y = Math.sin(this.elapsedTime * 0.7) * 0.22;
    }

    this.renderer.render(this.scene, this.camera);
  }
}

/**
 * Render a high-resolution 1080×1560 portrait Christmas Keepsake Poster PNG
 * Uses the ACTUAL live 3D WebGL Snow Globe render!
 */
export async function exportKeepsakePoster(state, snowEngine) {
  const W = 1080;
  const H = 1560;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const palettes = {
    velvet: { bg1: '#1a0c10', bg2: '#091211', glow: 'rgba(196, 56, 60, 0.32)', gold: '#ebd08b', paper: '#faf3e5', ink: '#2c201a' },
    frost: { bg1: '#0b1c36', bg2: '#060e1c', glow: 'rgba(66, 130, 210, 0.34)', gold: '#dbe9fa', paper: '#f4f7fc', ink: '#1b283b' },
    pine: { bg1: '#10261b', bg2: '#07120d', glow: 'rgba(46, 126, 86, 0.32)', gold: '#e4b777', paper: '#f8f0e2', ink: '#24211b' },
  };
  const pal = palettes[state.theme] || palettes.velvet;

  // 1. Background gradient + warm aura
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, pal.bg1);
  bgGrad.addColorStop(1, pal.bg2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const aura = ctx.createRadialGradient(W / 2, 460, 40, W / 2, 460, 520);
  aura.addColorStop(0, pal.glow);
  aura.addColorStop(1, 'transparent');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, W, H);

  // Subtle background bokeh snow
  for (let i = 0; i < 42; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * W, Math.random() * H, 1.5 + Math.random() * 3.5, 0, Math.PI * 2);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(250, 224, 152, 0.45)' : 'rgba(255, 255, 255, 0.38)';
    ctx.fill();
  }

  // 2. Outer Gold Filigree Frame
  ctx.strokeStyle = pal.gold;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.strokeRect(44, 44, W - 88, H - 88);
  ctx.globalAlpha = 0.22;
  ctx.strokeRect(58, 58, W - 116, H - 116);
  ctx.globalAlpha = 1;

  // Header
  ctx.fillStyle = pal.gold;
  ctx.font = '600 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦   NOËL ATELIER · MERRY CHRISTMAS 2026   ✦', W / 2, 114);

  // 3. Composite the REAL 3D WebGL Snow Globe render right onto the poster!
  if (snowEngine) {
    try {
      const snapUrl = snowEngine.captureSnapshotDataUrl();
      const globeImg = await loadImage(snapUrl);
      const drawSize = 680;
      const aspect = globeImg.width / Math.max(1, globeImg.height);
      const dw = drawSize * aspect;
      const dh = drawSize;
      ctx.drawImage(globeImg, (W - dw) / 2, 132, dw, dh);
    } catch {
      // ignore fallback
    }
  }

  // 4. Keepsake Letter Card
  const cx = 104;
  const cy = 835;
  const cw = W - 208;
  const ch = 575;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  roundRect(ctx, cx, cy, cw, ch, 24);
  ctx.fillStyle = pal.paper;
  ctx.fill();
  ctx.restore();

  roundRect(ctx, cx + 24, cy + 24, cw - 48, ch - 48, 16);
  ctx.strokeStyle = 'rgba(156, 116, 50, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Salutation
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.ink;
  ctx.font = '600 34px "Noto Serif SC", Georgia, serif';
  ctx.fillText(`Dear ${state.to || '亲爱的你'},`, cx + 62, cy + 90);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(90, 72, 58, 0.72)';
  ctx.font = '500 24px Georgia, serif';
  ctx.fillText('2026.12.25', cx + cw - 62, cy + 88);

  ctx.beginPath();
  ctx.moveTo(cx + 62, cy + 114);
  ctx.lineTo(cx + cw - 62, cy + 114);
  ctx.strokeStyle = 'rgba(156, 116, 50, 0.3)';
  ctx.stroke();

  // Message text
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.ink;
  const msgFont = state.fontStyle === 'serif'
    ? '400 32px "Noto Serif SC", serif'
    : '400 40px "Ma Shan Zheng", "Kaiti SC", serif';
  ctx.font = msgFont;
  const lines = wrapText(ctx, state.message || '', cw - 124);
  let y = cy + 180;
  const lineH = state.fontStyle === 'serif' ? 52 : 56;
  for (const line of lines.slice(0, 5)) {
    ctx.fillText(line, cx + 62, y);
    y += lineH;
  }

  // Signature + Wax Seal
  ctx.fillStyle = 'rgba(90, 72, 58, 0.72)';
  ctx.font = '400 22px "Noto Serif SC", serif';
  ctx.fillText('暖心致意', cx + 62, cy + ch - 98);

  ctx.fillStyle = '#9e2a2b';
  ctx.font = '600 38px "Ma Shan Zheng", "Noto Serif SC", serif';
  ctx.fillText(state.from || '你的好朋友', cx + 62, cy + ch - 52);

  ctx.beginPath();
  ctx.arc(cx + cw - 92, cy + ch - 74, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#9e2a2b';
  ctx.fill();
  ctx.fillStyle = '#fae1a4';
  ctx.textAlign = 'center';
  ctx.font = '700 26px Georgia, serif';
  ctx.fillText('25', cx + cw - 92, cy + ch - 65);

  ctx.fillStyle = pal.gold;
  ctx.globalAlpha = 0.85;
  ctx.font = '500 24px "Noto Serif SC", serif';
  ctx.fillText('❄  360° 旋转水晶球 · 打开链接制作你的同款圣诞贺卡  ❄', W / 2, H - 82);

  const link = document.createElement('a');
  link.download = `christmas-snowglobe-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const paragraphs = String(text).split('\n');
  const lines = [];
  for (const p of paragraphs) {
    let line = '';
    for (const ch of p) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    lines.push(line);
  }
  return lines;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
