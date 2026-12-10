/**
 * HTML5 Canvas 刮刮乐涂层控制器
 * 支持鼠标与触控、连续路径插值、金属质感绘制与刮开率检测
 */
(function (global) {
  'use strict';

  class ScratchLayer {
    constructor(canvas, options) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { willReadFrequently: true });
      this.options = Object.assign(
        {
          brushRadius: 20,
          autoRevealThreshold: 66,
          foilStyle: {
            primary: '#c9cfd8',
            secondary: '#9aa3b0',
            highlight: '#eef2f7',
            label: '刮开此区',
            accent: '#d4af37'
          },
          onFirstScratch: null,
          onProgress: null,
          onReveal: null
        },
        options || {}
      );

      this.isDrawing = false;
      this.hasStarted = false;
      this.revealed = false;
      this.lastPoint = null;
      this.strokeCount = 0;
      this.progress = 0;
      this.dpr = 1;
      this.cssWidth = 0;
      this.cssHeight = 0;

      this._boundDown = this._onPointerDown.bind(this);
      this._boundMove = this._onPointerMove.bind(this);
      this._boundUp = this._onPointerUp.bind(this);

      this._bindEvents();
      this.setupCanvas();
    }

    _bindEvents() {
      this.canvas.addEventListener('pointerdown', this._boundDown);
      global.addEventListener('pointermove', this._boundMove);
      global.addEventListener('pointerup', this._boundUp);
      global.addEventListener('pointercancel', this._boundUp);
    }

    destroy() {
      this.canvas.removeEventListener('pointerdown', this._boundDown);
      global.removeEventListener('pointermove', this._boundMove);
      global.removeEventListener('pointerup', this._boundUp);
      global.removeEventListener('pointercancel', this._boundUp);
    }

    setupCanvas() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      this.cssWidth = Math.max(120, Math.floor(rect.width));
      this.cssHeight = Math.max(64, Math.floor(rect.height));
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(this.cssWidth * this.dpr);
      this.canvas.height = Math.floor(this.cssHeight * this.dpr);
      this.canvas.style.width = this.cssWidth + 'px';
      this.canvas.style.height = this.cssHeight + 'px';
      this.canvas.style.opacity = '1';
      this.canvas.style.pointerEvents = 'auto';

      this.revealed = false;
      this.hasStarted = false;
      this.progress = 0;
      this.strokeCount = 0;
      this._drawFoil();
    }

    _drawFoil() {
      const ctx = this.ctx;
      const w = this.cssWidth;
      const h = this.cssHeight;
      const foil = this.options.foilStyle;

      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';

      // 1. 金属拉丝渐变底色
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, foil.primary);
      grad.addColorStop(0.35, foil.highlight);
      grad.addColorStop(0.65, foil.secondary);
      grad.addColorStop(1, foil.primary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // 2. 斜向防伪纹理条纹
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 2;
      for (let x = -h; x < w + h; x += 14) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h * 0.75, h);
        ctx.stroke();
      }

      // 3. 细微金属颗粒噪点
      ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
      const dotCount = Math.floor((w * h) / 140);
      for (let i = 0; i < dotCount; i++) {
        const dx = Math.random() * w;
        const dy = Math.random() * h;
        ctx.fillRect(dx, dy, 1.5, 1.5);
      }

      // 4. 居中压印提示字样
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(5, 5, w - 10, h - 10);

      const fontSize = Math.max(13, Math.min(20, Math.floor(h * 0.22)));
      ctx.font = '700 ' + fontSize + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.fillText(foil.label, w / 2 + 1, h / 2 + 1);
      ctx.fillStyle = 'rgba(51, 65, 85, 0.72)';
      ctx.fillText(foil.label, w / 2, h / 2);

      ctx.restore();
    }

    _getLocalPoint(e) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }

    _onPointerDown(e) {
      if (this.revealed) return;
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;

      e.preventDefault();
      this.isDrawing = true;
      const pt = this._getLocalPoint(e);
      this.lastPoint = pt;

      if (!this.hasStarted) {
        this.hasStarted = true;
        if (typeof this.options.onFirstScratch === 'function') {
          this.options.onFirstScratch();
        }
      }

      this._eraseSpot(pt.x, pt.y);
      this._emitScratchFeedback(e.clientX, e.clientY);
      this._checkProgress();
    }

    _onPointerMove(e) {
      if (!this.isDrawing || this.revealed) return;
      const pt = this._getLocalPoint(e);
      const from = this.lastPoint || pt;

      this._eraseSegment(from, pt);
      this.lastPoint = pt;
      this._emitScratchFeedback(e.clientX, e.clientY);

      this.strokeCount += 1;
      if (this.strokeCount % 4 === 0) {
        this._checkProgress();
      }
    }

    _onPointerUp() {
      if (!this.isDrawing) return;
      this.isDrawing = false;
      this.lastPoint = null;
      this._checkProgress();
    }

    _emitScratchFeedback(clientX, clientY) {
      if (global.ScratchAudio) {
        global.ScratchAudio.playScratch(0.7);
      }
      if (global.ScratchParticles) {
        global.ScratchParticles.spawnScratchFlakes(
          clientX,
          clientY,
          this.options.foilStyle.primary
        );
      }
    }

    _eraseSpot(x, y) {
      const ctx = this.ctx;
      const r = this.options.brushRadius;

      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // 边缘轻微锯齿，模拟硬币真实刮痕
      for (let i = 0; i < 3; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = r * (0.65 + Math.random() * 0.45);
        ctx.beginPath();
        ctx.arc(
          x + Math.cos(angle) * dist,
          y + Math.sin(angle) * dist,
          r * 0.32,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      ctx.restore();
    }

    _eraseSegment(from, to) {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dist = Math.hypot(dx, dy);
      const step = Math.max(4, this.options.brushRadius * 0.35);
      const steps = Math.ceil(dist / step);

      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 1 : i / steps;
        this._eraseSpot(from.x + dx * t, from.y + dy * t);
      }
    }

    _checkProgress() {
      if (this.revealed) return;
      const w = this.canvas.width;
      const h = this.canvas.height;
      if (w === 0 || h === 0) return;

      const data = this.ctx.getImageData(0, 0, w, h).data;
      const stride = 6 * this.dpr;
      let totalSamples = 0;
      let clearedSamples = 0;

      for (let y = 0; y < h; y += stride) {
        const rowOffset = Math.floor(y) * w;
        for (let x = 0; x < w; x += stride) {
          const alphaIndex = (rowOffset + Math.floor(x)) * 4 + 3;
          totalSamples += 1;
          if (data[alphaIndex] < 48) {
            clearedSamples += 1;
          }
        }
      }

      const pct = totalSamples > 0 ? Math.min(100, Math.round((clearedSamples / totalSamples) * 100)) : 0;
      this.progress = pct;

      if (typeof this.options.onProgress === 'function') {
        this.options.onProgress(pct);
      }

      if (pct >= this.options.autoRevealThreshold) {
        this.revealAll(true);
      }
    }

    revealAll(playSound) {
      if (this.revealed) return;
      this.revealed = true;
      this.isDrawing = false;
      this.progress = 100;

      if (!this.hasStarted) {
        this.hasStarted = true;
        if (typeof this.options.onFirstScratch === 'function') {
          this.options.onFirstScratch();
        }
      }

      if (playSound && global.ScratchAudio) {
        global.ScratchAudio.playReveal();
      }

      this.canvas.style.opacity = '0';
      this.canvas.style.pointerEvents = 'none';

      if (typeof this.options.onProgress === 'function') {
        this.options.onProgress(100);
      }
      if (typeof this.options.onReveal === 'function') {
        this.options.onReveal();
      }
    }
  }

  global.ScratchLayer = ScratchLayer;
})(window);
