import { ChristmasMusicBox, TRACK_META } from './music.js';
import { SnowGlobeEngine, exportKeepsakePoster } from './globe.js';
import { SCENE_META } from './scenes.js';

const PRESET_MESSAGES = {
  warm: '愿这个冬夜的雪花落在你的窗前，把一年的疲惫都轻轻盖住。祝你圣诞快乐，岁岁常欢愉，万事皆胜意。',
  love: '圣诞老人说今年最好的礼物已经提前寄出啦——那就是认识你的每一天。愿往后的每个冬天，都能和你一起看初雪。',
  friend: '圣诞快乐呀！今年也辛苦你忍受我的各种奇思妙想，明年继续一起吃顿好的、发大财、少熬夜！',
  career: '叮咚！您的圣诞好运已签收：愿明年 Bug 自动消失、需求一次过、钱包鼓鼓、假期多多，平安夜快乐！',
};

const DEFAULT_STATE = {
  to: '亲爱的你',
  from: '你的好朋友',
  message: PRESET_MESSAGES.warm,
  fontStyle: 'handwriting',
  caption: '2026 圣诞留念',
  photoFilter: 'warm',
  scene: 'golden-tree',
  theme: 'velvet',
  music: 'silent-night',
  photo: '',
};

let state = { ...DEFAULT_STATE };
let currentMode = 'create'; // 'create' | 'view'

// Track last synced 3D values to avoid redundant GPU texture rebuilds while typing message
let last3DScene = '';
let last3DTheme = '';
let last3DPlaque = '';

const musicBox = new ChristmasMusicBox();
let snowEngine = null;

// DOM references
const el = {
  workspace: document.getElementById('main-workspace'),
  arrivalOverlay: document.getElementById('arrival-overlay'),
  arrivalFrom: document.getElementById('arrival-from'),
  arrivalTo: document.getElementById('arrival-to'),
  btnOpenGift: document.getElementById('btn-open-gift'),

  btnMusic: document.getElementById('btn-music'),
  musicBtnLabel: document.getElementById('music-btn-label'),
  btnSwitchMode: document.getElementById('btn-switch-mode'),

  tabGlobe: document.getElementById('tab-globe'),
  tabCard: document.getElementById('tab-card'),
  panelGlobe: document.getElementById('panel-globe'),
  panelCard: document.getElementById('panel-card'),

  globeStage: document.getElementById('globe-webgl-stage'),
  quickSceneBar: document.getElementById('quick-scene-bar'),
  btnShakeGlobe: document.getElementById('btn-shake-globe'),
  btnGotoCard: document.getElementById('btn-goto-card'),
  btnGotoGlobe: document.getElementById('btn-goto-globe'),

  popupCard: document.getElementById('popup-card'),
  btnToggleFold: document.getElementById('btn-toggle-fold'),
  foldBtnLabel: document.getElementById('fold-btn-label'),
  coverToName: document.getElementById('cover-to-name'),
  cardPolaroidSlot: document.getElementById('card-polaroid-slot'),
  cardPhotoImg: document.getElementById('card-photo-img'),
  cardPhotoPlaceholder: document.getElementById('card-photo-placeholder'),
  cardPhotoCaption: document.getElementById('card-photo-caption'),
  mobilePolaroidWrap: document.getElementById('mobile-polaroid-wrap'),
  mobilePhotoImg: document.getElementById('mobile-photo-img'),
  mobilePhotoCaption: document.getElementById('mobile-photo-caption'),
  uploadIconFallback: document.getElementById('upload-icon-fallback'),
  uploadThumbImg: document.getElementById('upload-thumb-img'),
  cardMusicTag: document.getElementById('card-music-tag'),
  letterPaper: document.getElementById('letter-paper'),
  letterTo: document.getElementById('letter-to'),
  letterMessage: document.getElementById('letter-message'),
  letterFrom: document.getElementById('letter-from'),

  recipientCtaBar: document.getElementById('recipient-cta-bar'),
  btnMakeSame: document.getElementById('btn-make-same'),
  btnReplyCard: document.getElementById('btn-reply-card'),
  btnRecipientPoster: document.getElementById('btn-recipient-poster'),

  editorForm: document.getElementById('card-form'),
  inputTo: document.getElementById('input-to'),
  inputFrom: document.getElementById('input-from'),
  inputMessage: document.getElementById('input-message'),
  charCount: document.getElementById('char-count'),
  inputPhoto: document.getElementById('input-photo'),
  photoDropzone: document.getElementById('photo-dropzone'),
  uploadTitle: document.getElementById('upload-title'),
  photoExtras: document.getElementById('photo-extras'),
  inputCaption: document.getElementById('input-caption'),
  btnClearPhoto: document.getElementById('btn-clear-photo'),
  btnPreviewRecipient: document.getElementById('btn-preview-recipient'),
  btnExportPoster: document.getElementById('btn-export-poster'),

  shareDialog: document.getElementById('share-dialog'),
  sharePreviewTitle: document.getElementById('share-preview-title'),
  sharePreviewSnippet: document.getElementById('share-preview-snippet'),
  shareUrlInput: document.getElementById('share-url-input'),
  sharePhotoNote: document.getElementById('share-photo-note'),
  btnNativeShare: document.getElementById('btn-native-share'),
  btnDialogPreview: document.getElementById('btn-dialog-preview'),
  btnDialogPoster: document.getElementById('btn-dialog-poster'),

  posterDialog: document.getElementById('poster-dialog'),
  posterPreviewImg: document.getElementById('poster-preview-img'),
  btnSharePosterFile: document.getElementById('btn-share-poster-file'),
  btnDownloadPosterFile: document.getElementById('btn-download-poster-file'),

  toast: document.getElementById('app-toast'),
};

/* ==========================================================================
   URL Hash Share Encoding / Decoding (Zero-backend instant share!)
   ========================================================================== */
function encodeStateToHash(cardState) {
  const payload = {
    t: cardState.to,
    f: cardState.from,
    m: cardState.message,
    fs: cardState.fontStyle,
    c: cardState.caption,
    pf: cardState.photoFilter,
    sc: cardState.scene,
    th: cardState.theme,
    mu: cardState.music,
    p: cardState.photo || '',
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `#card=${b64}`;
}

function decodeStateFromHash(hash) {
  if (!hash || !hash.startsWith('#card=')) return null;
  try {
    let b64 = hash.slice(6).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const data = JSON.parse(json);
    return {
      to: String(data.t || DEFAULT_STATE.to).slice(0, 20),
      from: String(data.f || DEFAULT_STATE.from).slice(0, 20),
      message: String(data.m || DEFAULT_STATE.message).slice(0, 180),
      fontStyle: data.fs === 'serif' ? 'serif' : 'handwriting',
      caption: String(data.c || DEFAULT_STATE.caption).slice(0, 24),
      photoFilter: ['warm', 'frost', 'none'].includes(data.pf) ? data.pf : 'warm',
      scene: SCENE_META[data.sc] ? data.sc : 'golden-tree',
      theme: ['velvet', 'frost', 'pine'].includes(data.th) ? data.th : 'velvet',
      music: TRACK_META[data.mu] ? data.mu : 'silent-night',
      photo: typeof data.p === 'string' && data.p.startsWith('data:image/') ? data.p : '',
    };
  } catch {
    return null;
  }
}

function buildShareUrl(cardState) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}${encodeStateToHash(cardState)}`;
}

/* ==========================================================================
   Smart Square Photo Compression (Fits inside Shareable URL)
   ========================================================================== */
function compressPhotoFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片格式不支持'));
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');

        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

        let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > 14000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.56);
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ==========================================================================
   UI Sync & 3D Rendering
   ========================================================================== */
function syncFormFromState() {
  el.inputTo.value = state.to;
  el.inputFrom.value = state.from;
  el.inputMessage.value = state.message;
  el.inputCaption.value = state.caption;

  setRadioValue('fontStyle', state.fontStyle);
  setRadioValue('photoFilter', state.photoFilter);
  setRadioValue('scene', state.scene);
  setRadioValue('theme', state.theme);
  setRadioValue('music', state.music);
}

function setRadioValue(name, value) {
  const input = el.editorForm.querySelector(`input[name="${name}"][value="${value}"]`);
  if (input) input.checked = true;
}

function syncQuickScenePills() {
  for (const pill of el.quickSceneBar.querySelectorAll('.scene-pill')) {
    pill.classList.toggle('is-active', pill.dataset.scene === state.scene);
  }
}

function renderAll() {
  document.documentElement.setAttribute('data-theme', state.theme);

  const safeTo = state.to.trim() || '亲爱的你';
  const safeFrom = state.from.trim() || '你的好朋友';
  const safeMsg = state.message.trim() || '祝你圣诞快乐，平安喜乐！';
  const safeCaption = state.caption.trim() || '2026 圣诞留念';

  // Sync 3D WebGL Snow Globe selectively when relevant properties change
  if (snowEngine) {
    if (last3DScene !== state.scene) {
      last3DScene = state.scene;
      snowEngine.setScene(state.scene);
    }
    if (last3DTheme !== state.theme) {
      last3DTheme = state.theme;
      snowEngine.setTheme(state.theme);
    }
    if (last3DPlaque !== safeTo) {
      last3DPlaque = safeTo;
      snowEngine.setPlaqueName(safeTo);
    }
  }

  syncQuickScenePills();

  // Polaroid photo inside 3D greeting card (only in card, never inside snow globe)
  el.cardPhotoCaption.textContent = safeCaption;
  el.mobilePhotoCaption.textContent = safeCaption;
  const filterClass = `photo-filter-${state.photoFilter}`;
  const hasPhoto = Boolean(state.photo);
  el.cardPolaroidSlot.dataset.hasPhoto = String(hasPhoto);
  el.cardPhotoImg.hidden = !hasPhoto;
  el.cardPhotoPlaceholder.hidden = hasPhoto;
  el.mobilePolaroidWrap.hidden = !hasPhoto;
  el.uploadIconFallback.hidden = hasPhoto;
  el.uploadThumbImg.hidden = !hasPhoto;
  el.photoExtras.hidden = !hasPhoto;
  el.btnClearPhoto.hidden = !hasPhoto;
  el.uploadTitle.textContent = hasPhoto ? '点击更换拍立得照片' : '点击上传拍立得照片';

  if (hasPhoto) {
    el.cardPhotoImg.src = state.photo;
    el.cardPhotoImg.className = filterClass;
    el.mobilePhotoImg.src = state.photo;
    el.mobilePhotoImg.className = filterClass;
    el.uploadThumbImg.src = state.photo;
  }

  // 3D Greeting Card Text
  el.coverToName.textContent = safeTo;
  el.letterTo.textContent = safeTo;
  el.letterMessage.textContent = safeMsg;
  el.letterFrom.textContent = safeFrom;
  el.letterPaper.dataset.font = state.fontStyle;
  el.charCount.textContent = `${state.message.length} / 180`;

  // Music metadata
  const track = TRACK_META[state.music] || TRACK_META['silent-night'];
  el.cardMusicTag.textContent = `${track.en} · 八音盒`;
  musicBox.setTrack(state.music);
  updateMusicButtonUI();

  // Arrival overlay metadata
  el.arrivalFrom.textContent = safeFrom;
  el.arrivalTo.textContent = safeTo;
}

function updateMusicButtonUI() {
  const playing = musicBox.isPlaying();
  const track = TRACK_META[state.music] || TRACK_META['silent-night'];
  el.btnMusic.setAttribute('aria-pressed', String(playing));
  el.musicBtnLabel.textContent = playing ? `播放中 · ${track.name}` : `播放 · ${track.name}`;
}

function setMode(mode, { showArrival = false } = {}) {
  currentMode = mode;
  el.workspace.dataset.mode = mode;
  el.recipientCtaBar.hidden = mode !== 'view';
  el.btnSwitchMode.hidden = mode !== 'view';
  el.quickSceneBar.hidden = mode === 'view';
  el.arrivalOverlay.hidden = !(mode === 'view' && showArrival);

  if (mode === 'view') {
    switchStageTab('globe');
  }
}

function switchStageTab(tab) {
  const isGlobe = tab === 'globe';
  el.tabGlobe.classList.toggle('is-active', isGlobe);
  el.tabCard.classList.toggle('is-active', !isGlobe);
  el.tabGlobe.setAttribute('aria-selected', String(isGlobe));
  el.tabCard.setAttribute('aria-selected', String(!isGlobe));
  el.panelGlobe.hidden = !isGlobe;
  el.panelCard.hidden = isGlobe;
}

/* ==========================================================================
   Toast Feedback
   ========================================================================== */
let toastTimer = null;
function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.toast.classList.remove('is-visible');
  }, 2400);
}

/* ==========================================================================
   Modern Web Guidance: Copy Button (command="--copy" + fallback + VoiceOver)
   ========================================================================== */
const copyTimers = new WeakMap();
let lastCopyMessage = '';

function reportCopy(button, ok) {
  const tip = button.nextElementSibling;
  window.clearTimeout(copyTimers.get(button));
  button.removeAttribute('data-copied');
  button.removeAttribute('data-failed');

  let message = ok ? '链接已复制，快发给朋友吧' : '复制失败，请手动全选链接';
  if (message === lastCopyMessage) message += '\u00A0';
  lastCopyMessage = message;

  tip.textContent = '';
  void button.offsetWidth;
  button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
  requestAnimationFrame(() => {
    tip.textContent = message;
  });

  copyTimers.set(button, window.setTimeout(() => {
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');
    tip.textContent = '';
  }, 2400));
}

function legacyCopy(text) {
  const previousFocus = document.activeElement;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

async function handleCopyCommand(button, target) {
  const text = target.matches('input, textarea') ? target.value : target.innerText.trim();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    reportCopy(button, true);
  } catch {
    if (legacyCopy(text)) {
      reportCopy(button, true);
    } else {
      reportCopy(button, false);
    }
  }
}

function setupCopyCommands() {
  if ('CommandEvent' in window) {
    document.addEventListener('command', (event) => {
      if (event.command === '--copy') {
        handleCopyCommand(event.source, event.target);
      }
    }, true);
  } else {
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented) return;
      const button = event.target.closest('button[command="--copy"]');
      if (!button) return;
      const target = document.getElementById(button.getAttribute('commandfor'));
      if (target) handleCopyCommand(button, target);
    });
  }
}

/* ==========================================================================
   Modern Web Guidance: Light-Dismiss Dialog Fallback (Safari closedBy)
   ========================================================================== */
function setupDialogLightDismissFallback() {
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }
}

/* ==========================================================================
   Share Modal Flow
   ========================================================================== */
function openShareModal() {
  const shareUrl = buildShareUrl(state);
  const safeFrom = state.from.trim() || '你的好朋友';
  const safeTo = state.to.trim() || '亲爱的你';
  const sceneName = (SCENE_META[state.scene] || SCENE_META['golden-tree']).name;

  try {
    window.history.replaceState(null, '', encodeStateToHash(state));
  } catch {
    // ignore on file://
  }

  el.sharePreviewTitle.textContent = `🎄 ${safeFrom} 寄来了一枚「${sceneName}」水晶球`;
  el.sharePreviewSnippet.textContent = `致 ${safeTo} · 360° 观赏粒子雪景，拆信听圣诞八音盒`;
  el.shareUrlInput.value = shareUrl;
  el.sharePhotoNote.hidden = !state.photo;
  el.btnNativeShare.hidden = !navigator.share;

  el.shareDialog.showModal();
}

/* ==========================================================================
   Event Wiring
   ========================================================================== */
function bindEvents() {
  // Music Toggle
  el.btnMusic.addEventListener('click', () => {
    musicBox.toggle();
    updateMusicButtonUI();
  });

  // Stage Tabs
  el.tabGlobe.addEventListener('click', () => switchStageTab('globe'));
  el.tabCard.addEventListener('click', () => switchStageTab('card'));
  el.btnGotoCard.addEventListener('click', () => switchStageTab('card'));
  el.btnGotoGlobe.addEventListener('click', () => switchStageTab('globe'));

  // Quick Scene Pills under 3D Snow Globe
  el.quickSceneBar.addEventListener('click', (e) => {
    const pill = e.target.closest('.scene-pill');
    if (!pill || !SCENE_META[pill.dataset.scene]) return;
    state.scene = pill.dataset.scene;
    setRadioValue('scene', state.scene);
    renderAll();
    showToast(`✨ 已切换场景：${SCENE_META[state.scene].name}`);
  });

  // Snow Globe Shake
  el.btnShakeGlobe.addEventListener('click', () => {
    snowEngine?.shake();
    showToast('❄️ 唤起了一场晶莹初雪');
  });

  // 3D Card Fold / Unfold toggle
  el.btnToggleFold.addEventListener('click', () => {
    const isOpen = el.popupCard.classList.toggle('is-open');
    el.foldBtnLabel.textContent = isOpen ? '合上封面看看' : '展开阅读信纸';
  });

  // Recipient Arrival Gift Open
  el.btnOpenGift.addEventListener('click', () => {
    el.arrivalOverlay.hidden = true;
    musicBox.play();
    updateMusicButtonUI();
    window.setTimeout(() => snowEngine?.shake(), 220);
  });

  // Form live updates
  el.inputTo.addEventListener('input', () => {
    state.to = el.inputTo.value;
    el.inputTo.setCustomValidity('');
    renderAll();
  });

  el.inputFrom.addEventListener('input', () => {
    state.from = el.inputFrom.value;
    el.inputFrom.setCustomValidity('');
    renderAll();
  });

  el.inputMessage.addEventListener('input', () => {
    state.message = el.inputMessage.value;
    el.inputMessage.setCustomValidity('');
    renderAll();
  });

  el.inputCaption.addEventListener('input', () => {
    state.caption = el.inputCaption.value;
    renderAll();
  });

  el.editorForm.addEventListener('change', (e) => {
    const target = e.target;
    if (target.name === 'fontStyle') {
      state.fontStyle = target.value;
      renderAll();
    } else if (target.name === 'photoFilter') {
      state.photoFilter = target.value;
      renderAll();
    } else if (target.name === 'scene') {
      state.scene = target.value;
      renderAll();
    } else if (target.name === 'theme') {
      state.theme = target.value;
      renderAll();
    } else if (target.name === 'music') {
      state.music = target.value;
      renderAll();
      if (!musicBox.isPlaying()) {
        musicBox.play();
        updateMusicButtonUI();
      }
    }
  });

  // Preset greeting inspirations
  for (const btn of document.querySelectorAll('.preset-chip')) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.preset;
      if (!PRESET_MESSAGES[key]) return;
      state.message = PRESET_MESSAGES[key];
      el.inputMessage.value = state.message;
      renderAll();
      showToast('✨ 已填入祝福灵感，可继续自由修改');
    });
  }

  // Photo Upload (Click + Drag & Drop)
  const handlePhotoSelect = async (file) => {
    if (!file || !file.type.startsWith('image/')) {
      showToast('请选择图片文件（JPG / PNG / WebP）');
      return;
    }
    try {
      const dataUrl = await compressPhotoFile(file);
      state.photo = dataUrl;
      renderAll();
      switchStageTab('card');
      el.popupCard.classList.add('is-open');
      el.foldBtnLabel.textContent = '合上封面看看';
      showToast('📷 拍立得照片已夹进立体贺卡内页');
    } catch {
      showToast('图片处理失败，请换一张试试');
    }
  };

  el.inputPhoto.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handlePhotoSelect(file);
    el.inputPhoto.value = '';
  });

  el.photoDropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    el.photoDropzone.classList.add('is-dragover');
  });

  el.photoDropzone.addEventListener('dragleave', () => {
    el.photoDropzone.classList.remove('is-dragover');
  });

  el.photoDropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    el.photoDropzone.classList.remove('is-dragover');
    const file = e.dataTransfer?.files?.[0];
    if (file) handlePhotoSelect(file);
  });

  el.btnClearPhoto.addEventListener('click', () => {
    state.photo = '';
    renderAll();
    showToast('已移除贺卡拍立得照片');
  });

  // Form Submission -> Validate & Open Share Dialog
  el.editorForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!el.inputTo.value.trim()) {
      el.inputTo.setCustomValidity('请填写收件人称呼');
      el.inputTo.reportValidity();
      el.inputTo.focus();
      return;
    }
    if (!el.inputFrom.value.trim()) {
      el.inputFrom.setCustomValidity('请填写你的落款');
      el.inputFrom.reportValidity();
      el.inputFrom.focus();
      return;
    }
    if (!el.inputMessage.value.trim()) {
      el.inputMessage.setCustomValidity('请写下你的圣诞祝福');
      el.inputMessage.reportValidity();
      el.inputMessage.focus();
      return;
    }
    openShareModal();
  });

  // Preview Recipient Flow
  el.btnPreviewRecipient.addEventListener('click', () => {
    renderAll();
    setMode('view', { showArrival: true });
  });

  el.btnDialogPreview.addEventListener('click', () => {
    el.shareDialog.close();
    setMode('view', { showArrival: true });
  });

  // Native Web Share API
  el.btnNativeShare.addEventListener('click', async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: `🎄 ${state.from || '朋友'} 寄来了一枚圣诞水晶球`,
        text: `致 ${state.to || '亲爱的你'}：360° 观赏粒子雪景，拆开听圣诞八音盒！`,
        url: el.shareUrlInput.value,
      });
    } catch {
      // User dismissed share sheet
    }
  });

  // Poster Export -> Preview Modal (supports long-press save to Photos on mobile + direct PNG download)
  let latestPosterDataUrl = '';
  let latestPosterFilename = '';

  const triggerExport = async () => {
    if (el.shareDialog.open) el.shareDialog.close();
    showToast('🎨 正在生成高清圣诞纪念海报...');
    const dataUrl = await exportKeepsakePoster(state, snowEngine);
    latestPosterDataUrl = dataUrl;
    latestPosterFilename = `christmas-snowglobe-${Date.now()}.png`;
    el.posterPreviewImg.src = dataUrl;

    // Show native "存入相册 / 分享" button on mobile browsers supporting File share
    let canShareFiles = false;
    if (navigator.canShare) {
      try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const file = new File([blob], latestPosterFilename, { type: 'image/png' });
        canShareFiles = navigator.canShare({ files: [file] });
      } catch {
        canShareFiles = false;
      }
    }
    el.btnSharePosterFile.hidden = !canShareFiles;
    el.posterDialog.showModal();
  };

  el.btnDownloadPosterFile.addEventListener('click', () => {
    if (!latestPosterDataUrl) return;
    const link = document.createElement('a');
    link.download = latestPosterFilename;
    link.href = latestPosterDataUrl;
    link.click();
    showToast('✅ 已开始下载，请到浏览器「下载 / Downloads」文件夹查看');
  });

  el.btnSharePosterFile.addEventListener('click', async () => {
    if (!latestPosterDataUrl || !navigator.share) return;
    try {
      const res = await fetch(latestPosterDataUrl);
      const blob = await res.blob();
      const file = new File([blob], latestPosterFilename, { type: 'image/png' });
      await navigator.share({
        title: '圣诞水晶球纪念海报',
        files: [file],
      });
    } catch {
      // User dismissed share sheet
    }
  });

  el.btnExportPoster.addEventListener('click', triggerExport);
  el.btnDialogPoster.addEventListener('click', triggerExport);
  el.btnRecipientPoster.addEventListener('click', triggerExport);

  // "我也要做同款" (Make Same Card)
  const enterMakeSame = () => {
    const preservedTheme = state.theme;
    const preservedMusic = state.music;
    const preservedScene = state.scene;
    state = {
      ...DEFAULT_STATE,
      scene: preservedScene,
      theme: preservedTheme,
      music: preservedMusic,
      to: '',
      from: '',
      message: PRESET_MESSAGES.warm,
      photo: '',
    };
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {
      // ignore
    }
    el.editorForm.reset();
    syncFormFromState();
    renderAll();
    setMode('create');
    el.inputTo.focus();
    showToast('✨ 已开启同款制作！写下你的祝福发给朋友吧');
  };

  el.btnMakeSame.addEventListener('click', enterMakeSame);
  el.btnSwitchMode.addEventListener('click', enterMakeSame);

  // "给 TA 回寄一张" (Reply to Sender)
  el.btnReplyCard.addEventListener('click', () => {
    const originalSender = state.from;
    const originalReceiver = state.to;
    state = {
      ...DEFAULT_STATE,
      scene: state.scene,
      theme: state.theme,
      music: state.music,
      to: originalSender || '',
      from: originalReceiver === '亲爱的你' ? '' : originalReceiver,
      message: '',
      photo: '',
    };
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {
      // ignore
    }
    el.editorForm.reset();
    syncFormFromState();
    renderAll();
    setMode('create');
    el.inputMessage.focus();
    showToast(`💌 已自动填入收件人「${state.to || 'TA'}」，写下你的回信吧`);
  });

  // Mobile accelerometer shake support
  if ('DeviceMotionEvent' in window) {
    let lastShake = 0;
    window.addEventListener('devicemotion', (e) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc) return;
      const force = Math.abs(acc.x || 0) + Math.abs(acc.y || 0) + Math.abs(acc.z || 0);
      const now = Date.now();
      if (force > 28 && now - lastShake > 1200) {
        lastShake = now;
        snowEngine?.shake();
      }
    });
  }

  // Handle browser hash changes
  window.addEventListener('hashchange', () => {
    const decoded = decodeStateFromHash(window.location.hash);
    if (decoded && currentMode !== 'create') {
      state = decoded;
      syncFormFromState();
      renderAll();
      setMode('view', { showArrival: true });
    }
  });
}

/* ==========================================================================
   Bootstrapping
   ========================================================================== */
function init() {
  snowEngine = new SnowGlobeEngine({
    ambientCanvas: document.getElementById('ambient-snow'),
    globeContainer: el.globeStage,
  });

  setupCopyCommands();
  setupDialogLightDismissFallback();
  bindEvents();

  const shared = decodeStateFromHash(window.location.hash);
  if (shared) {
    state = shared;
    syncFormFromState();
    renderAll();
    setMode('view', { showArrival: true });
  } else {
    syncFormFromState();
    renderAll();
    setMode('create');
  }
}

init();
