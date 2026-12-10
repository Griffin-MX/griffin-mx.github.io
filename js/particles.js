/**
 * 粒子特效系统（全屏透明 Canvas 覆盖层）
 * - 刮涂层时掉落金属碎屑
 * - 中奖时喷发礼花彩带
 */
(function (global) {
  'use strict';

  class ParticleSystem {
    constructor() {
      this.canvas = null;
      this.ctx = null;
      this.particles = [];
      this.rafId = null;
      this.dpr = 1;
    }

    init(canvasEl) {
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext('2d');
      this.resize();
      global.addEventListener('resize', this.resize.bind(this));
    }

    resize() {
      if (!this.canvas) return;
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(global.innerWidth * this.dpr);
      this.canvas.height = Math.floor(global.innerHeight * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    spawnScratchFlakes(clientX, clientY, colorHint) {
      if (!this.ctx) return;
      const colors = [
        colorHint || '#cbd5e1',
        '#94a3b8',
        '#f8fafc',
        '#e2e8f0'
      ];
      const count = 4;
      for (let i = 0; i < count; i++) {
        this.particles.push({
          type: 'flake',
          x: clientX + (Math.random() - 0.5) * 16,
          y: clientY + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 3.2,
          vy: -Math.random() * 2.2 - 0.5,
          gravity: 0.22,
          size: 2.5 + Math.random() * 3.5,
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.35,
          alpha: 0.95,
          decay: 0.032 + Math.random() * 0.02,
          color: colors[i % colors.length]
        });
      }
      this.startLoop();
    }

    burstConfetti(isBigWin) {
      if (!this.ctx) return;
      const width = global.innerWidth;
      const height = global.innerHeight;
      const palette = ['#f59e0b', '#ef4444', '#fde047', '#ec4899', '#22c55e', '#38bdf8'];
      const total = isBigWin ? 130 : 70;
      const originX = width * 0.5;
      const originY = height * 0.38;

      for (let i = 0; i < total; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
        const speed = (isBigWin ? 7 : 5) + Math.random() * 9;
        this.particles.push({
          type: 'confetti',
          x: originX + (Math.random() - 0.5) * 120,
          y: originY + (Math.random() - 0.5) * 40,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2,
          gravity: 0.24,
          drag: 0.985,
          w: 6 + Math.random() * 6,
          h: 4 + Math.random() * 5,
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.28,
          alpha: 1,
          decay: 0.008 + Math.random() * 0.006,
          color: palette[Math.floor(Math.random() * palette.length)]
        });
      }
      this.startLoop();
    }

    startLoop() {
      if (this.rafId !== null) return;
      const tick = () => {
        this.updateAndDraw();
        if (this.particles.length > 0) {
          this.rafId = global.requestAnimationFrame(tick);
        } else {
          this.rafId = null;
          if (this.ctx) {
            this.ctx.clearRect(0, 0, global.innerWidth, global.innerHeight);
          }
        }
      };
      this.rafId = global.requestAnimationFrame(tick);
    }

    updateAndDraw() {
      const ctx = this.ctx;
      if (!ctx) return;
      ctx.clearRect(0, 0, global.innerWidth, global.innerHeight);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        if (p.drag) {
          p.vx *= p.drag;
          p.vy *= p.drag;
        }
        p.vy += p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vr;
        p.alpha -= p.decay;

        if (p.alpha <= 0 || p.y > global.innerHeight + 40) {
          this.particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.type === 'flake') {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }
    }
  }

  global.ScratchParticles = new ParticleSystem();
})(window);
