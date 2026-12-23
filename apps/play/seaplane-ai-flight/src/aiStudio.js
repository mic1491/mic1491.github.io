import { WEATHER_PRESETS } from './world.js';
import { buildProviderPayload, submitVideoGeneration } from './aiProviders.js';

const STYLE_PROMPTS = {
  photorealistic:
    'Photorealistic 8K aviation film, shot on IMAX 65mm anamorphic lens, realistic ocean water physics, fine sea spray droplets, volumetric clouds, ultra-detailed aluminum seaplane',
  ghibli:
    'Hand-painted anime film aesthetic, lush painterly ocean waves, warm nostalgic cel-shaded lighting, billowing cumulus clouds',
  natgeo:
    'National Geographic aerial documentary footage, crisp natural colors, authentic propeller motion blur, dynamic sunlight glinting on deep ocean swells',
  cyberpunk:
    'Futuristic cyberpunk coastal metropolis in the distance, neon reflections shimmering across dark ocean waves, volumetric mist, sci-fi seaplane',
};

export class AIStudioController {
  constructor({ captureFrameFn, getCanvasFn, getTelemetryFn, onToast, audio }) {
    this.captureFrameFn = captureFrameFn;
    this.getCanvasFn = getCanvasFn;
    this.getTelemetryFn = getTelemetryFn;
    this.onToast = onToast;
    this.audio = audio;

    this.startFrame = null;
    this.endFrame = null;
    this.refFrames = [];
    this.mode = 'first-last';
    this.isRecording = false;
    this.mockAnimId = null;

    this._bindUI();
    this.syncPromptFromTelemetry();
  }

  _bindUI() {
    this.drawer = document.getElementById('ai-studio');
    this.slotStart = document.getElementById('slot-start');
    this.slotEnd = document.getElementById('slot-end');
    this.refStrip = document.getElementById('ref-strip');
    this.refThumbs = document.getElementById('ref-thumbs');
    this.refCount = document.getElementById('ref-count');
    this.promptInput = document.getElementById('ai-prompt');
    this.styleSelect = document.getElementById('ai-style');
    this.modelSelect = document.getElementById('ai-model');
    this.providerSelect = document.getElementById('api-provider');
    this.endpointInput = document.getElementById('api-endpoint');
    this.apiKeyInput = document.getElementById('api-key');

    this.outputSection = document.getElementById('generation-output');
    this.statusBadge = document.getElementById('gen-status-badge');
    this.statusText = document.getElementById('gen-status-text');
    this.progressBar = document.getElementById('gen-progress-bar');
    this.resultContainer = document.getElementById('gen-result-container');
    this.payloadPre = document.getElementById('gen-payload-json');

    document.getElementById('btn-studio-toggle').addEventListener('click', () => this.toggleDrawer());
    document.getElementById('btn-studio-close').addEventListener('click', () => this.toggleDrawer(false));

    document.getElementById('btn-quick-start').addEventListener('click', () => this.captureStart());
    document.getElementById('btn-quick-end').addEventListener('click', () => this.captureEnd());
    document.getElementById('btn-quick-ref').addEventListener('click', () => this.captureRef());
    document.getElementById('btn-record-video').addEventListener('click', () => this.recordClip());
    document.getElementById('btn-auto-seq').addEventListener('click', () => this.runAutoSequence());
    document.getElementById('btn-sync-prompt').addEventListener('click', () => {
      this.syncPromptFromTelemetry();
      this.onToast('已根據目前飛行姿態與天氣更新 Prompt');
    });
    this.styleSelect.addEventListener('change', () => this.syncPromptFromTelemetry());

    document.querySelectorAll('.mode-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.mode = btn.dataset.mode;
      });
    });

    document.getElementById('btn-generate').addEventListener('click', () => this.generate());
  }

  toggleDrawer(force) {
    const isCollapsed = this.drawer.classList.contains('collapsed');
    const shouldOpen = force !== undefined ? force : isCollapsed;
    this.drawer.classList.toggle('collapsed', !shouldOpen);
  }

  captureStart() {
    this.startFrame = this.captureFrameFn();
    this.slotStart.innerHTML = `<img src="${this.startFrame}" alt="Start Frame" />`;
    this.slotStart.classList.remove('empty');
    this.audio.playShutter();
    this.syncPromptFromTelemetry();
    this.onToast('📷 已擷取首幀 (Start Frame)');
  }

  captureEnd() {
    this.endFrame = this.captureFrameFn();
    this.slotEnd.innerHTML = `<img src="${this.endFrame}" alt="End Frame" />`;
    this.slotEnd.classList.remove('empty');
    this.audio.playShutter();
    this.onToast('🎬 已擷取尾幀 (End Frame)');
  }

  captureRef() {
    const frame = this.captureFrameFn();
    if (this.refFrames.length >= 4) {
      this.refFrames.shift();
    }
    this.refFrames.push(frame);
    this.refStrip.classList.remove('hidden');
    this.refCount.textContent = String(this.refFrames.length);
    this.refThumbs.innerHTML = this.refFrames.map((src) => `<img src="${src}" alt="Ref" />`).join('');
    this.audio.playShutter();
    this.onToast(`🖼 已加入多視角參考圖 (${this.refFrames.length}/4)`);
  }

  runAutoSequence() {
    this.captureStart();
    this.onToast('⚡ 自動連拍：請繼續駕駛，3 秒後自動擷取尾幀...');
    setTimeout(() => {
      this.captureEnd();
      this.toggleDrawer(true);
    }, 3000);
  }

  recordClip() {
    if (this.isRecording) return;
    const canvas = this.getCanvasFn();
    if (!canvas || !canvas.captureStream) {
      this.onToast('此瀏覽器不支援 Canvas 錄影');
      return;
    }

    const btn = document.getElementById('btn-record-video');
    const stream = canvas.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks = [];
    this.isRecording = true;
    btn.classList.add('recording');
    btn.textContent = '⏺ 錄製中 (5s)...';
    this.onToast('⏺ 開始錄製 5 秒 3D 飛行運鏡...');

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      this.isRecording = false;
      btn.classList.remove('recording');
      btn.textContent = '⏺ 錄製 5s 飛行';
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const box = document.getElementById('recorded-video-box');
      const video = document.getElementById('recorded-preview');
      const dl = document.getElementById('download-webm');
      video.src = url;
      dl.href = url;
      box.classList.remove('hidden');
      this.toggleDrawer(true);
      this.onToast('✓ 5 秒飛行片段錄製完成，已載入工作台');
    };

    recorder.start();
    setTimeout(() => {
      if (recorder.state === 'recording') recorder.stop();
    }, 5000);
  }

  syncPromptFromTelemetry() {
    const t = this.getTelemetryFn();
    const weatherDesc = WEATHER_PRESETS[t.weather]?.promptDesc || WEATHER_PRESETS.golden.promptDesc;
    const styleDesc = STYLE_PROMPTS[this.styleSelect.value] || STYLE_PROMPTS.photorealistic;

    let actionDesc = 'gliding steadily across open ocean waves';
    if (t.inWater && t.speed > 15) {
      actionDesc = 'accelerating on the step across sparkling ocean waves, kicking up white water spray behind twin pontoons, lifting off into the air';
    } else if (!t.inWater && t.verticalSpeed > 2) {
      actionDesc = `climbing gracefully above tropical islands at ${Math.round(t.altitude)}m altitude, banked ${Math.round(Math.abs(t.rollDeg))} degrees`;
    } else if (!t.inWater && t.verticalSpeed < -2) {
      actionDesc = 'descending smoothly toward calm turquoise bay water for a cinematic seaplane touchdown, flaps deployed';
    } else if (!t.inWater) {
      actionDesc = `cruising smoothly over an archipelago at ${Math.round(t.altitude)}m altitude, spinning propeller, dynamic tracking camera`;
    }

    this.promptInput.value = `${styleDesc}. A classic red-and-white twin-float seaplane ${actionDesc}, ${weatherDesc}, smooth cinematic camera motion.`;
  }

  async generate() {
    const btn = document.getElementById('btn-generate');
    if (!this.startFrame && this.refFrames.length === 0) {
      this.captureStart();
    }

    const payload = buildProviderPayload({
      model: this.modelSelect.value,
      mode: this.mode,
      prompt: this.promptInput.value.trim(),
      startFrame: this.startFrame,
      endFrame: this.endFrame,
      refFrames: this.refFrames,
      provider: this.providerSelect.value,
    });

    // Show stripped payload preview (truncate base64 data URLs for readability)
    const displayPayload = JSON.parse(
      JSON.stringify(payload, (k, v) =>
        typeof v === 'string' && v.startsWith('data:image') ? `${v.slice(0, 48)}...<base64>` : v
      )
    );
    this.payloadPre.textContent = JSON.stringify(displayPayload, null, 2);

    this.outputSection.classList.remove('hidden');
    this.resultContainer.classList.add('hidden');
    this.resultContainer.innerHTML = '';
    this.statusBadge.className = 'status-badge';
    this.statusBadge.textContent = 'QUEUE';
    this.progressBar.style.width = '10%';
    btn.disabled = true;

    try {
      const result = await submitVideoGeneration({
        provider: this.providerSelect.value,
        endpoint: this.endpointInput.value,
        apiKey: this.apiKeyInput.value.trim(),
        payload,
        onProgress: (pct, status, msg) => {
          this.progressBar.style.width = `${pct}%`;
          this.statusBadge.textContent = status;
          this.statusText.textContent = msg;
        },
      });

      this.statusBadge.className = 'status-badge done';
      this.resultContainer.classList.remove('hidden');

      if (result.mode === 'live' && result.videoUrl) {
        this.resultContainer.innerHTML = `<video src="${result.videoUrl}" controls autoplay loop playsinline></video>`;
      } else {
        this._renderMockPreviewPlayer();
      }
    } catch (err) {
      this.statusBadge.className = 'status-badge error';
      this.statusBadge.textContent = 'ERROR';
      this.statusText.textContent = err.message || '生成失敗';
    } finally {
      btn.disabled = false;
    }
  }

  _renderMockPreviewPlayer() {
    if (this.mockAnimId) cancelAnimationFrame(this.mockAnimId);

    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    this.resultContainer.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    const imgA = new Image();
    const imgB = new Image();
    imgA.src = this.startFrame || this.refFrames[0];
    imgB.src = this.endFrame || this.startFrame || this.refFrames[0];

    const style = this.styleSelect.value;
    let startTime = performance.now();

    const draw = (now) => {
      const elapsed = ((now - startTime) % 4000) / 4000; // 4s loop
      const mix = elapsed < 0.5 ? elapsed * 2 : 2 - elapsed * 2;
      const zoom = 1.0 + elapsed * 0.08;

      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (style === 'ghibli') ctx.filter = 'saturate(1.35) contrast(1.08) sepia(0.12)';
      else if (style === 'cyberpunk') ctx.filter = 'saturate(1.6) hue-rotate(15deg) contrast(1.2)';
      else ctx.filter = 'contrast(1.12) saturate(1.18)';

      const drawZoomed = (img, alpha) => {
        if (!img.complete) return;
        ctx.globalAlpha = alpha;
        const w = canvas.width * zoom;
        const h = canvas.height * zoom;
        ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      };

      drawZoomed(imgA, 1 - mix);
      drawZoomed(imgB, mix);
      ctx.restore();

      // Cinematic letterbox & badge
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(0, 0, canvas.width, 22);
      ctx.fillRect(0, canvas.height - 22, canvas.width, 22);
      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(`AI PREVIEW (${this.modelSelect.value}) • ${this.mode.toUpperCase()}`, 12, 15);

      this.mockAnimId = requestAnimationFrame(draw);
    };

    this.mockAnimId = requestAnimationFrame(draw);
  }
}
