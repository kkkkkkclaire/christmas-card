/**
 * 3D Interactive Snow Globe Physics, Ambient Snow & Keepsake Poster Exporter
 */

export class SnowGlobeEngine {
  constructor({ ambientCanvas, globeCanvas, globeRig }) {
    this.ambientCanvas = ambientCanvas;
    this.ambientCtx = ambientCanvas.getContext('2d');
    this.globeCanvas = globeCanvas;
    this.globeCtx = globeCanvas.getContext('2d');
    this.globeRig = globeRig;

    this.motionPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.rafId = null;
    this.ambientFlakes = [];
    this.globeFlakes = [];
    this.turbulence = 0.25;

    this.isDragging = false;
    this.dragStartX = 0;
    this.dragStartY = 0;

    this._initAmbient();
    this._initGlobeFlakes();
    this._bindInteractions();
    this._renderStaticFrame();

    if (!this.motionPaused) {
      this.start();
    }
  }

  _initAmbient() {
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

    this.ambientFlakes = Array.from({ length: 68 }, () => ({
      x: Math.random() * this.ambientW,
      y: Math.random() * this.ambientH,
      r: 0.9 + Math.random() * 2.4,
      vy: 0.35 + Math.random() * 0.85,
      vx: -0.25 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      gold: Math.random() < 0.2,
      alpha: 0.25 + Math.random() * 0.55,
    }));
  }

  _initGlobeFlakes() {
    const size = 400;
    this.globeSize = size;
    const cx = size / 2;
    const cy = size / 2;
    const maxR = size * 0.46;

    this.globeFlakes = Array.from({ length: 135 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * maxR;
      return {
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
        vx: (Math.random() - 0.5) * 0.4,
        vy: 0.3 + Math.random() * 0.7,
        r: 1.1 + Math.random() * 2.8,
        gold: Math.random() < 0.24,
        alpha: 0.4 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
      };
    });
  }

  _bindInteractions() {
    const rig = this.globeRig;
    if (!rig) return;

    const applyTilt = (nx, ny) => {
      const clamp = (v, m) => Math.max(-m, Math.min(m, v));
      const tiltY = clamp(nx * 16, 16);
      const tiltX = clamp(-ny * 14, 14);
      document.documentElement.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
      document.documentElement.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
      document.documentElement.style.setProperty('--parallax-x', `${clamp(nx * 12, 12).toFixed(1)}px`);
      document.documentElement.style.setProperty('--parallax-y', `${clamp(ny * 9, 9).toFixed(1)}px`);
    };

    const resetTilt = () => {
      document.documentElement.style.setProperty('--tilt-x', '0deg');
      document.documentElement.style.setProperty('--tilt-y', '0deg');
      document.documentElement.style.setProperty('--parallax-x', '0px');
      document.documentElement.style.setProperty('--parallax-y', '0px');
    };

    rig.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      rig.setPointerCapture?.(e.pointerId);
    });

    rig.addEventListener('pointermove', (e) => {
      const rect = rig.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      applyTilt(nx, ny);
      if (this.isDragging) {
        const dx = e.clientX - this.dragStartX;
        const dy = e.clientY - this.dragStartY;
        if (Math.hypot(dx, dy) > 10) {
          this.turbulence = Math.min(1.6, this.turbulence + 0.14);
          this.dragStartX = e.clientX;
          this.dragStartY = e.clientY;
        }
      }
    });

    const endDrag = () => {
      this.isDragging = false;
      resetTilt();
    };
    rig.addEventListener('pointerup', endDrag);
    rig.addEventListener('pointercancel', endDrag);
    rig.addEventListener('pointerleave', () => {
      if (!this.isDragging) resetTilt();
    });

    rig.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.shake();
      }
    });
  }

  shake() {
    this.turbulence = 3.2;
    const cx = this.globeSize / 2;
    const cy = this.globeSize / 2;

    for (const f of this.globeFlakes) {
      const dx = f.x - cx;
      const dy = f.y - cy;
      const angle = Math.atan2(dy, dx) + Math.PI * 0.45;
      const impulse = 2.2 + Math.random() * 4.2;
      f.vx += Math.cos(angle) * impulse + (Math.random() - 0.5) * 2.5;
      f.vy += Math.sin(angle) * impulse - (1.8 + Math.random() * 3.2);
    }

    if (this.globeRig) {
      this.globeRig.classList.remove('is-shaking');
      void this.globeRig.offsetWidth;
      this.globeRig.classList.add('is-shaking');
    }

    // Even if motion is paused, draw one updated burst frame
    if (this.motionPaused) {
      this._stepGlobe(0.4);
      this._drawGlobe();
    }
  }

  setMotionPaused(paused) {
    this.motionPaused = paused;
    if (paused) {
      this.stop();
      this._renderStaticFrame();
    } else {
      this.start();
    }
  }

  isMotionPaused() {
    return this.motionPaused;
  }

  start() {
    if (this.rafId !== null) return;
    const tick = () => {
      this._stepAmbient();
      this._stepGlobe(1);
      this._drawAmbient();
      this._drawGlobe();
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

  _renderStaticFrame() {
    this._drawAmbient();
    this._drawGlobe();
  }

  _stepAmbient() {
    for (const f of this.ambientFlakes) {
      f.phase += 0.015;
      f.x += f.vx + Math.sin(f.phase) * 0.35;
      f.y += f.vy;
      if (f.y > this.ambientH + 8) {
        f.y = -8;
        f.x = Math.random() * this.ambientW;
      }
      if (f.x < -10) f.x = this.ambientW + 10;
      if (f.x > this.ambientW + 10) f.x = -10;
    }
  }

  _stepGlobe(scale) {
    const cx = this.globeSize / 2;
    const cy = this.globeSize / 2;
    const maxR = this.globeSize * 0.47;

    this.turbulence = Math.max(0.22, this.turbulence * 0.985);

    for (const f of this.globeFlakes) {
      f.phase += 0.03 * scale;
      // Swirl vortex when turbulence is high
      if (this.turbulence > 0.35) {
        const dx = f.x - cx;
        const dy = f.y - cy;
        const dist = Math.hypot(dx, dy) || 1;
        f.vx += (-dy / dist) * 0.06 * this.turbulence;
        f.vy += (dx / dist) * 0.04 * this.turbulence - 0.03 * this.turbulence;
      }

      // Gentle gravity & air drag
      f.vx = f.vx * 0.965 + Math.sin(f.phase) * 0.04;
      f.vy = f.vy * 0.965 + 0.055;

      f.x += f.vx * scale;
      f.y += f.vy * scale;

      // Wrap from bottom snowbank back near top softly
      if (f.y > this.globeSize * 0.87) {
        f.y = this.globeSize * (0.08 + Math.random() * 0.12);
        f.x = cx + (Math.random() - 0.5) * this.globeSize * 0.65;
        f.vx = (Math.random() - 0.5) * 0.4;
        f.vy = 0.25 + Math.random() * 0.5;
      }

      // Keep inside sphere radius
      const dx = f.x - cx;
      const dy = f.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        f.x = cx + (dx / dist) * (maxR - 1);
        f.y = cy + (dy / dist) * (maxR - 1);
        f.vx *= -0.5;
        f.vy *= -0.35;
      }
    }
  }

  _drawAmbient() {
    const ctx = this.ambientCtx;
    ctx.clearRect(0, 0, this.ambientW, this.ambientH);
    for (const f of this.ambientFlakes) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = f.gold
        ? `rgba(248, 222, 152, ${f.alpha * 0.8})`
        : `rgba(255, 255, 255, ${f.alpha * 0.72})`;
      ctx.fill();
    }
  }

  _drawGlobe() {
    const ctx = this.globeCtx;
    const size = this.globeSize;
    ctx.clearRect(0, 0, size, size);

    for (const f of this.globeFlakes) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      if (f.gold) {
        ctx.fillStyle = `rgba(252, 224, 146, ${f.alpha})`;
        ctx.shadowColor = 'rgba(252, 224, 146, 0.8)';
        ctx.shadowBlur = 6;
      } else {
        ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
        ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';
        ctx.shadowBlur = 4;
      }
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }
}

/**
 * Render a high-resolution 1080×1560 portrait Christmas Keepsake Poster PNG
 */
export async function exportKeepsakePoster(state) {
  const W = 1080;
  const H = 1560;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const palettes = {
    velvet: { bg1: '#1a0c10', bg2: '#091211', glow: 'rgba(196, 56, 60, 0.32)', gold: '#ebd08b', paper: '#faf3e5', ink: '#2c201a', base1: '#5d2422', base2: '#2d1110', sky1: '#0c1c2c', sky2: '#264956' },
    frost: { bg1: '#0b1c36', bg2: '#060e1c', glow: 'rgba(66, 130, 210, 0.34)', gold: '#dbe9fa', paper: '#f4f7fc', ink: '#1b283b', base1: '#264470', base2: '#0f1c32', sky1: '#07162e', sky2: '#265886' },
    pine: { bg1: '#10261b', bg2: '#07120d', glow: 'rgba(46, 126, 86, 0.32)', gold: '#e4b777', paper: '#f8f0e2', ink: '#24211b', base1: '#2f4b3a', base2: '#132018', sky1: '#0b1f1a', sky2: '#2d5846' },
  };
  const pal = palettes[state.theme] || palettes.velvet;

  // 1. Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, pal.bg1);
  bgGrad.addColorStop(1, pal.bg2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const aura = ctx.createRadialGradient(W / 2, 420, 40, W / 2, 420, 520);
  aura.addColorStop(0, pal.glow);
  aura.addColorStop(1, 'transparent');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, W, H);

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
  ctx.fillText('✦   NOËL ATELIER · MERRY CHRISTMAS 2026   ✦', W / 2, 118);

  // 3. Draw Crystal Snow Globe
  const gx = W / 2;
  const gy = 430;
  const gr = 250;

  ctx.save();
  ctx.beginPath();
  ctx.arc(gx, gy, gr, 0, Math.PI * 2);
  ctx.clip();

  const skyGrad = ctx.createLinearGradient(gx, gy - gr, gx, gy + gr);
  skyGrad.addColorStop(0, pal.sky1);
  skyGrad.addColorStop(1, pal.sky2);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);

  // Stars inside globe
  for (let i = 0; i < 24; i++) {
    const sx = gx - gr + Math.random() * gr * 2;
    const sy = gy - gr + Math.random() * gr * 1.1;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.5 + Math.random() * 2.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 240, 195, 0.78)';
    ctx.fill();
  }

  // Centerpiece: Photo or Christmas Tree
  if (state.photo) {
    try {
      const img = await loadImage(state.photo);
      const pr = 128;
      // Brass ring
      ctx.beginPath();
      ctx.arc(gx, gy - 14, pr + 8, 0, Math.PI * 2);
      ctx.fillStyle = pal.gold;
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(gx, gy - 14, pr, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, gx - pr, gy - 14 - pr, pr * 2, pr * 2);
      ctx.restore();
    } catch {
      drawPosterTree(ctx, gx, gy);
    }
  } else {
    drawPosterTree(ctx, gx, gy);
  }

  // Snowbank
  ctx.beginPath();
  ctx.ellipse(gx, gy + gr - 12, gr * 1.08, 72, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#eef4fa';
  ctx.fill();

  // Snowflakes inside globe
  for (let i = 0; i < 65; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * (gr - 12);
    ctx.beginPath();
    ctx.arc(gx + Math.cos(a) * d, gy + Math.sin(a) * d, 2 + Math.random() * 3.5, 0, Math.PI * 2);
    ctx.fillStyle = i % 4 === 0 ? 'rgba(250, 224, 152, 0.85)' : 'rgba(255, 255, 255, 0.82)';
    ctx.fill();
  }

  // Glass glare
  const glare = ctx.createRadialGradient(gx - 85, gy - 115, 10, gx - 85, gy - 115, 175);
  glare.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
  glare.addColorStop(1, 'transparent');
  ctx.fillStyle = glare;
  ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  ctx.restore();

  // Globe rim
  ctx.beginPath();
  ctx.arc(gx, gy, gr, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 245, 224, 0.35)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Pedestal Base
  const bx = gx - 185;
  const by = gy + gr - 28;
  const bw = 370;
  const bh = 104;
  roundRect(ctx, bx, by, bw, bh, 22);
  const baseGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
  baseGrad.addColorStop(0, pal.base2);
  baseGrad.addColorStop(0.5, pal.base1);
  baseGrad.addColorStop(1, pal.base2);
  ctx.fillStyle = baseGrad;
  ctx.fill();

  // Gold nameplate on base
  roundRect(ctx, gx - 140, by + 22, 280, 60, 10);
  ctx.fillStyle = pal.gold;
  ctx.fill();
  ctx.fillStyle = '#311e08';
  ctx.font = '700 18px Georgia, serif';
  ctx.fillText('MERRY CHRISTMAS · 2026', gx, by + 46);
  ctx.font = '700 24px "Noto Serif SC", serif';
  ctx.fillText(`To ${state.to || '亲爱的你'}`, gx, by + 74);

  // 4. Keepsake Letter Card
  const cx = 104;
  const cy = 805;
  const cw = W - 208;
  const ch = 605;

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
  ctx.fillText(`Dear ${state.to || '亲爱的你'},`, cx + 62, cy + 92);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(90, 72, 58, 0.72)';
  ctx.font = '500 24px Georgia, serif';
  ctx.fillText('2026.12.25', cx + cw - 62, cy + 90);

  // Divider line
  ctx.beginPath();
  ctx.moveTo(cx + 62, cy + 116);
  ctx.lineTo(cx + cw - 62, cy + 116);
  ctx.strokeStyle = 'rgba(156, 116, 50, 0.3)';
  ctx.stroke();

  // Message text (wrapped nicely)
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.ink;
  const msgFont = state.fontStyle === 'serif'
    ? '400 32px "Noto Serif SC", serif'
    : '400 40px "Ma Shan Zheng", "Kaiti SC", serif';
  ctx.font = msgFont;
  const lines = wrapText(ctx, state.message || '', cw - 124);
  let y = cy + 184;
  const lineH = state.fontStyle === 'serif' ? 54 : 58;
  for (const line of lines.slice(0, 6)) {
    ctx.fillText(line, cx + 62, y);
    y += lineH;
  }

  // Signature + Wax Seal
  ctx.fillStyle = 'rgba(90, 72, 58, 0.72)';
  ctx.font = '400 22px "Noto Serif SC", serif';
  ctx.fillText('暖心致意', cx + 62, cy + ch - 102);

  ctx.fillStyle = '#9e2a2b';
  ctx.font = '600 38px "Ma Shan Zheng", "Noto Serif SC", serif';
  ctx.fillText(state.from || '你的好朋友', cx + 62, cy + ch - 56);

  // Mini Wax Seal
  ctx.beginPath();
  ctx.arc(cx + cw - 92, cy + ch - 78, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#9e2a2b';
  ctx.fill();
  ctx.fillStyle = '#fae1a4';
  ctx.textAlign = 'center';
  ctx.font = '700 26px Georgia, serif';
  ctx.fillText('25', cx + cw - 92, cy + ch - 69);

  // Footer
  ctx.fillStyle = pal.gold;
  ctx.globalAlpha = 0.85;
  ctx.font = '500 24px "Noto Serif SC", serif';
  ctx.fillText('❄  摇一摇看飘雪 · 扫码或打开链接制作你的同款圣诞水晶球  ❄', W / 2, H - 82);

  const link = document.createElement('a');
  link.download = `christmas-snowglobe-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function drawPosterTree(ctx, gx, gy) {
  // Star
  ctx.fillStyle = '#ffe596';
  ctx.beginPath();
  ctx.arc(gx, gy - 124, 16, 0, Math.PI * 2);
  ctx.fill();

  // Pine tiers
  ctx.fillStyle = '#1f5440';
  const tiers = [
    [gy - 110, 56, 75],
    [gy - 58, 86, 85],
    [gy - 2, 114, 102],
  ];
  for (const [top, halfW, h] of tiers) {
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx + halfW, top + h);
    ctx.lineTo(gx - halfW, top + h);
    ctx.closePath();
    ctx.fill();
  }

  // Warm ornaments
  const dots = [
    [-20, -48, '#ffd97d'], [24, -40, '#d94e4e'],
    [-40, 12, '#d94e4e'], [8, 6, '#ffd97d'], [44, 18, '#fff2d2'],
    [-55, 66, '#ffd97d'], [-10, 58, '#d94e4e'], [36, 68, '#ffd97d'], [66, 62, '#d94e4e'],
  ];
  for (const [dx, dy, color] of dots) {
    ctx.beginPath();
    ctx.arc(gx + dx, gy + dy, 8, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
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
