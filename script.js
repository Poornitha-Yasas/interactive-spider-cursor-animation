(function () {
  'use strict';

  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  const footerHint = document.getElementById('footerHint');

  const SPIDER_THEME = {
    bgTop: '#06070d',
    bgBot: '#090b18',
    redHex: '#ff1e3c',
    redRgb: '255, 30, 60',
    blueHex: '#2563eb',
    blueRgb: '37, 99, 235',
    silkRgb: '240, 245, 255',
    legBase: '#11162a',
    legHi: '#2563eb',
    legTip: '#ff1e3c',
    bodyFill: '#0b0d14',
    bodyStroke: '#ff1e3c',
    lensFill: '#ffffff',
    lensOutline: '#05060b'
  };

  let width = 0;
  let height = 0;
  let dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();

  const mouse = {
    x: width / 2,
    y: height / 2,
    spotX: width / 2,
    spotY: height / 2,
    vx: 0,
    vy: 0,
    prevX: width / 2,
    prevY: height / 2,
    hasMoved: false
  };

  const dust = [];
  const ripples = [];
  const trail = [];

  function initDust() {
    dust.length = 0;
    for (let i = 0; i < 42; i++) {
      dust.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        r: 0.7 + Math.random() * 1.4,
        a: 0.15 + Math.random() * 0.35
      });
    }
  }
  initDust();

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.lastStepTime = 0;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }

    unlock() {
      this.init();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    playCrawlingStep(speedRatio = 1.0) {
      this.unlock();
      if (!this.ctx || this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      if (now - this.lastStepTime < 0.04) return;
      this.lastStepTime = now;

      const bufferSize = Math.floor(this.ctx.sampleRate * 0.012);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(3800 + Math.random() * 1500, now);
      bandpass.Q.setValueAtTime(4.5, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(Math.min(0.11, 0.035 + speedRatio * 0.055), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

      noise.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + 0.02);

      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140 + Math.random() * 40, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.025);
      oscGain.gain.setValueAtTime(0.022, now);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);

      osc.connect(oscGain);
      oscGain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.028);
    }

    playWeb() {
      this.unlock();
      if (!this.ctx || this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1480, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.4);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.42);
    }

    playPluck() {
      this.unlock();
      if (!this.ctx || this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(860 + Math.random() * 200, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.14);
      gain.gain.setValueAtTime(0.026, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  }

  const sound = new SoundEngine();

  function triggerRipple(x, y) {
    ripples.push({ x, y, r: 8, maxR: Math.max(220, Math.min(width, height) * 0.44), alpha: 0.9 });
    // Scatter ambient dust particles away from ripple origin
    for (let i = 0; i < dust.length; i++) {
      const p = dust[i];
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 260) {
        const push = (1 - d / 260) * 3.8;
        p.vx += (dx / d) * push;
        p.vy += (dy / d) * push;
      }
    }
    // Vibrate nearby webs
    for (let i = 0; i < webs.length; i++) {
      const w = webs[i];
      const d = Math.hypot(w.x - x, w.y - y);
      if (d < w.maxRadius + 180) {
        for (let s = 0; s < w.spokesCount; s++) {
          w.vibrationVel[s] += (Math.random() - 0.5) * 9;
        }
      }
    }
  }

  class SpiralWeb {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.spokesCount = 16;
      this.ringsCount = 11;
      this.maxRadius = Math.min(width, height) * 0.32;
      this.progress = 0;
      this.alpha = 1.0;

      this.angles = [];
      for (let i = 0; i < this.spokesCount; i++) {
        this.angles.push((i * Math.PI * 2) / this.spokesCount);
      }

      this.anchors = [];
      for (let i = 0; i < this.spokesCount; i++) {
        const a = this.angles[i];
        const dist = this.maxRadius * (1.28 + (i % 3) * 0.22);
        this.anchors.push({
          x: this.x + Math.cos(a) * dist,
          y: this.y + Math.sin(a) * dist
        });
      }

      this.vibrations = new Float32Array(this.spokesCount);
      this.vibrationVel = new Float32Array(this.spokesCount);
      sound.playWeb();
    }

    pluckNear(mx, my) {
      const dx = mx - this.x;
      const dy = my - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 15 && dist < this.maxRadius * 1.12) {
        let cursorAngle = Math.atan2(dy, dx);
        if (cursorAngle < 0) cursorAngle += Math.PI * 2;
        for (let i = 0; i < this.spokesCount; i++) {
          let diff = Math.abs(this.angles[i] - cursorAngle);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff < 0.2) {
            this.vibrationVel[i] += 4.5;
            sound.playPluck();
          }
        }
      }
    }

    update() {
      if (this.progress < 1.0) {
        this.progress = Math.min(1.0, this.progress + 0.044);
      }
      for (let i = 0; i < this.spokesCount; i++) {
        const force = -0.25 * this.vibrations[i];
        this.vibrationVel[i] = (this.vibrationVel[i] + force) * 0.88;
        this.vibrations[i] += this.vibrationVel[i];
      }
    }

    render(ctx, theme) {
      const p = this.progress;
      const currentR = this.maxRadius * Math.min(1.0, p * 1.12);

      ctx.save();
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = `rgba(${theme.silkRgb}, ${0.28 * this.alpha})`;

      const spokePoints = [];
      for (let i = 0; i < this.spokesCount; i++) {
        const a = this.angles[i] + this.vibrations[i] * 0.008;
        const spokeProgress = Math.min(1.0, p * 1.4);
        const endX = this.x + Math.cos(a) * (this.maxRadius * spokeProgress);
        const endY = this.y + Math.sin(a) * (this.maxRadius * spokeProgress);

        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        spokePoints.push({ x: endX, y: endY, angle: a });

        if (p > 0.35) {
          const anchorP = (p - 0.35) / 0.65;
          const ax = endX + (this.anchors[i].x - endX) * anchorP;
          const ay = endY + (this.anchors[i].y - endY) * anchorP;
          ctx.strokeStyle = `rgba(${theme.silkRgb}, ${0.12 * this.alpha})`;
          ctx.beginPath();
          ctx.moveTo(endX, endY);
          ctx.lineTo(ax, ay);
          ctx.stroke();
          ctx.strokeStyle = `rgba(${theme.silkRgb}, ${0.28 * this.alpha})`;
        }
      }

      ctx.lineWidth = 0.95;
      ctx.strokeStyle = `rgba(${theme.silkRgb}, ${0.46 * this.alpha})`;

      for (let r = 1; r <= this.ringsCount; r++) {
        const ringFrac = r / this.ringsCount;
        const ringR = 18 + (this.maxRadius - 18) * Math.pow(ringFrac, 1.14);
        if (ringR > currentR) continue;

        for (let i = 0; i < this.spokesCount; i++) {
          const nextIdx = (i + 1) % this.spokesCount;
          const a1 = spokePoints[i].angle;
          const a2 = spokePoints[nextIdx].angle;
          const vib1 = this.vibrations[i] * 0.5;
          const vib2 = this.vibrations[nextIdx] * 0.5;

          const p1x = this.x + Math.cos(a1) * (ringR + vib1);
          const p1y = this.y + Math.sin(a1) * (ringR + vib1);
          const p2x = this.x + Math.cos(a2) * (ringR + vib2);
          const p2y = this.y + Math.sin(a2) * (ringR + vib2);

          const midX = (p1x + p2x) / 2;
          const midY = (p1y + p2y) / 2;
          const sagX = midX + (this.x - midX) * 0.088;
          const sagY = midY + (this.y - midY) * 0.088;

          ctx.beginPath();
          ctx.moveTo(p1x, p1y);
          ctx.quadraticCurveTo(sagX, sagY, p2x, p2y);
          ctx.stroke();

          if (r % 2 === 0 || i % 2 === 0) {
            if (r % 4 === 0) {
              ctx.fillStyle = `rgba(${theme.redRgb}, ${0.88 * this.alpha})`;
            } else if (r % 4 === 2) {
              ctx.fillStyle = `rgba(${theme.blueRgb}, ${0.82 * this.alpha})`;
            } else {
              ctx.fillStyle = `rgba(${theme.silkRgb}, ${0.78 * this.alpha})`;
            }
            ctx.beginPath();
            ctx.arc(p1x, p1y, r % 4 === 0 ? 1.3 : 0.95, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.beginPath();
      ctx.arc(this.x, this.y, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${theme.redRgb}, ${0.9 * this.alpha})`;
      ctx.strokeStyle = `rgba(${theme.blueRgb}, ${0.85 * this.alpha})`;
      ctx.lineWidth = 1.1;
      ctx.shadowBlur = 12;
      ctx.shadowColor = theme.redHex;
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  const webs = [];
  function addWeb(x, y) {
    webs.push(new SpiralWeb(x, y));
    if (webs.length > 3) webs.shift();
    triggerRipple(x, y);
  }

  class SpiderLeg {
    constructor(spider, side, index) {
      this.spider = spider;
      this.side = side;
      this.index = index;

      const segmentSpecs = [
        { l1: 46, l2: 60, restAngle: -0.85, restDist: 100 },
        { l1: 42, l2: 52, restAngle: -0.32, restDist: 92 },
        { l1: 42, l2: 54, restAngle: 0.35, restDist: 94 },
        { l1: 48, l2: 64, restAngle: 0.95, restDist: 108 }
      ];

      const spec = segmentSpecs[index];
      this.l1 = spec.l1;
      this.l2 = spec.l2;
      this.restAngle = (Math.PI / 2) * this.side + spec.restAngle * this.side;
      this.restDist = spec.restDist;

      this.rootForwardOffset = 8 - index * 6.5;
      this.rootLateralOffset = 9;

      this.foot = { x: spider.x, y: spider.y, z: 0 };
      this.target = { x: spider.x, y: spider.y };
      this.start = { x: spider.x, y: spider.y };
      this.progress = 1.0;

      this.gaitGroup = (index + (side === 1 ? 1 : 0)) % 2;
    }

    getRootPosition() {
      const cosH = Math.cos(this.spider.angle);
      const sinH = Math.sin(this.spider.angle);
      const normX = -sinH * this.side;
      const normY = cosH * this.side;
      return {
        x: this.spider.x + cosH * this.rootForwardOffset + normX * this.rootLateralOffset,
        y: this.spider.y + sinH * this.rootForwardOffset + normY * this.rootLateralOffset
      };
    }

    getIdealFootPosition() {
      const heading = this.spider.angle;
      const angle = heading + this.restAngle;
      const leadX = Math.cos(heading) * this.spider.speed * 6.0;
      const leadY = Math.sin(heading) * this.spider.speed * 6.0;
      return {
        x: this.spider.x + Math.cos(angle) * this.restDist + leadX,
        y: this.spider.y + Math.sin(angle) * this.restDist + leadY
      };
    }

    update(activeGaitGroup) {
      const ideal = this.getIdealFootPosition();
      const dist = Math.hypot(this.foot.x - ideal.x, this.foot.y - ideal.y);

      if (this.progress >= 1.0 && dist > 26 && this.gaitGroup === activeGaitGroup) {
        this.progress = 0.0;
        this.start.x = this.foot.x;
        this.start.y = this.foot.y;
        this.target.x = ideal.x;
        this.target.y = ideal.y;
        sound.playCrawlingStep(this.spider.speed / 10);
      }

      if (this.progress < 1.0) {
        this.progress += 0.24;
        if (this.progress >= 1.0) {
          this.progress = 1.0;
          this.foot.x = this.target.x;
          this.foot.y = this.target.y;
          this.foot.z = 0;
          sound.playCrawlingStep(this.spider.speed / 10);
        } else {
          const t = this.progress;
          const ease = t * t * (3 - 2 * t);
          this.foot.x = this.start.x + (this.target.x - this.start.x) * ease;
          this.foot.y = this.start.y + (this.target.y - this.start.y) * ease;
          this.foot.z = Math.sin(t * Math.PI) * 18;
        }
      }
    }

    solveIK(rootX, rootY) {
      const dx = this.foot.x - rootX;
      const dy = this.foot.y - rootY;
      const dist = Math.max(1, Math.min(this.l1 + this.l2 - 0.5, Math.hypot(dx, dy)));
      const baseAngle = Math.atan2(dy, dx);
      const cosKnee = (this.l1 * this.l1 + dist * dist - this.l2 * this.l2) / (2 * this.l1 * dist);
      const kneeAngleOffset = Math.acos(Math.max(-1, Math.min(1, cosKnee)));
      const femurAngle = baseAngle + kneeAngleOffset * (this.side === 1 ? -1 : 1);
      return {
        root: { x: rootX, y: rootY },
        knee: { x: rootX + Math.cos(femurAngle) * this.l1, y: rootY + Math.sin(femurAngle) * this.l1 },
        foot: { x: this.foot.x, y: this.foot.y, z: this.foot.z }
      };
    }

    render(ctx, theme) {
      const root = this.getRootPosition();
      const ik = this.solveIK(root.x, root.y);

      ctx.save();
      const shadowDist = 4 + ik.foot.z * 0.8;
      const shadowAlpha = Math.max(0.1, 0.45 - ik.foot.z * 0.015);
      ctx.beginPath();
      ctx.ellipse(ik.foot.x, ik.foot.y + shadowDist, 3, 1.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(ik.root.x, ik.root.y);
      ctx.lineTo(ik.knee.x, ik.knee.y);
      ctx.strokeStyle = theme.legBase;
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(ik.root.x, ik.root.y);
      ctx.lineTo(ik.knee.x, ik.knee.y);
      ctx.strokeStyle = theme.legHi;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(ik.knee.x, ik.knee.y);
      ctx.lineTo(ik.foot.x, ik.foot.y);
      ctx.strokeStyle = theme.legTip;
      ctx.lineWidth = 1.75;
      ctx.stroke();

      // Subtle royal-blue highlight streak on tibia base
      ctx.beginPath();
      ctx.moveTo(ik.knee.x, ik.knee.y);
      ctx.lineTo(
        ik.knee.x + (ik.foot.x - ik.knee.x) * 0.35,
        ik.knee.y + (ik.foot.y - ik.knee.y) * 0.35
      );
      ctx.strokeStyle = `rgba(${theme.blueRgb}, 0.78)`;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ik.knee.x, ik.knee.y, 2.0, 0, Math.PI * 2);
      ctx.fillStyle = theme.redHex;
      ctx.shadowBlur = 7;
      ctx.shadowColor = theme.redHex;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.arc(ik.knee.x, ik.knee.y, 0.85, 0, Math.PI * 2);
      ctx.fillStyle = '#93c5fd';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ik.foot.x, ik.foot.y, 1.15, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    }
  }

  class Spider {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.angle = 0;
      this.speed = 0;
      this.breath = 0;
      this.abdomenX = x - 26;
      this.abdomenY = y;
      this.abdomenAngle = 0;
      this.legs = [];
      for (let i = 0; i < 4; i++) {
        this.legs.push(new SpiderLeg(this, -1, i));
        this.legs.push(new SpiderLeg(this, 1, i));
      }
      this.activeGait = 0;
      this.gaitTimer = 0;
    }

    update(targetX, targetY) {
      const dx = targetX - this.x;
      const dy = targetY - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 8) {
        const targetAngle = Math.atan2(dy, dx);
        let diff = (targetAngle - this.angle) % (Math.PI * 2);
        if (diff < -Math.PI) diff += Math.PI * 2;
        if (diff > Math.PI) diff -= Math.PI * 2;
        this.angle += diff * 0.14;
        const targetSpeed = Math.min(10.5, dist * 0.12);
        this.speed += (targetSpeed - this.speed) * 0.18;
      } else {
        this.speed *= 0.72;
      }

      this.x += Math.cos(this.angle) * this.speed;
      this.y += Math.sin(this.angle) * this.speed;

      const abdoTargetX = this.x - Math.cos(this.angle) * 26;
      const abdoTargetY = this.y - Math.sin(this.angle) * 26;
      this.abdomenX += (abdoTargetX - this.abdomenX) * 0.2;
      this.abdomenY += (abdoTargetY - this.abdomenY) * 0.2;
      this.abdomenAngle = Math.atan2(this.y - this.abdomenY, this.x - this.abdomenX);

      this.gaitTimer += Math.max(0.12, this.speed * 0.08);
      if (this.gaitTimer >= 1.0) {
        this.gaitTimer = 0;
        this.activeGait = 1 - this.activeGait;
      }

      this.legs.forEach((leg) => leg.update(this.activeGait));
      this.breath += 0.04;
    }

    render(ctx, theme) {
      this.legs.forEach((leg) => leg.render(ctx, theme));

      ctx.save();
      const breathScale = 1 + Math.sin(this.breath) * 0.025;

      // Abdomen (sleek obsidian-black with crimson-red rim)
      ctx.save();
      ctx.translate(this.abdomenX, this.abdomenY);
      ctx.rotate(this.abdomenAngle);
      ctx.beginPath();
      ctx.ellipse(-2, 7, 23 * breathScale, 14 * breathScale, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(0, 0, 23 * breathScale, 14 * breathScale, 0, 0, Math.PI * 2);
      const abdoGrad = ctx.createRadialGradient(4, -3, 2, 0, 0, 24);
      abdoGrad.addColorStop(0, '#171c2e');
      abdoGrad.addColorStop(0.55, '#0b0d14');
      abdoGrad.addColorStop(1, '#06070b');
      ctx.fillStyle = abdoGrad;
      ctx.strokeStyle = theme.bodyStroke;
      ctx.lineWidth = 1.65;
      ctx.shadowBlur = 10;
      ctx.shadowColor = `rgba(${theme.redRgb}, 0.35)`;
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Subtle royal-blue web-line contour ribs
      ctx.save();
      ctx.strokeStyle = `rgba(${theme.blueRgb}, 0.28)`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 17 * breathScale, 9.6 * breathScale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Iconic geometric Spider-Man chest/back emblem on abdomen
      ctx.save();
      ctx.scale(breathScale, breathScale);
      ctx.fillStyle = theme.redHex;
      ctx.strokeStyle = 'rgba(255, 110, 125, 0.85)';
      ctx.lineWidth = 0.6;
      ctx.shadowBlur = 10;
      ctx.shadowColor = `rgba(${theme.redRgb}, 0.72)`;

      // Central hourglass/diamond torso
      ctx.beginPath();
      ctx.moveTo(8.5, 0);
      ctx.lineTo(3.2, -3.2);
      ctx.lineTo(0.8, -1.6);
      ctx.lineTo(-1.2, -3.8);
      ctx.lineTo(-11.0, 0);
      ctx.lineTo(-1.2, 3.8);
      ctx.lineTo(0.8, 1.6);
      ctx.lineTo(3.2, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 4 sharp sweeping legs on each side of the emblem
      ctx.strokeStyle = theme.redHex;
      ctx.lineWidth = 1.35;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'miter';
      for (const s of [-1, 1]) {
        // Front outer leg
        ctx.beginPath();
        ctx.moveTo(3.0, s * 2.4);
        ctx.lineTo(7.4, s * 6.5);
        ctx.lineTo(13.2, s * 5.0);
        ctx.stroke();
        // Front inner leg
        ctx.beginPath();
        ctx.moveTo(1.2, s * 2.0);
        ctx.lineTo(4.2, s * 8.2);
        ctx.lineTo(8.4, s * 8.8);
        ctx.stroke();
        // Rear inner leg
        ctx.beginPath();
        ctx.moveTo(-0.8, s * 2.5);
        ctx.lineTo(-4.0, s * 8.8);
        ctx.lineTo(-10.0, s * 8.2);
        ctx.stroke();
        // Rear outer leg
        ctx.beginPath();
        ctx.moveTo(-3.2, s * 2.4);
        ctx.lineTo(-8.5, s * 6.6);
        ctx.lineTo(-14.8, s * 4.4);
        ctx.stroke();
      }
      ctx.restore();

      // Spinneret glint
      ctx.fillStyle = '#ffffff';
      ctx.shadowBlur = 8;
      ctx.shadowColor = theme.blueHex;
      ctx.beginPath();
      ctx.arc(-22, 0, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();

      // Pedicel
      ctx.beginPath();
      ctx.arc((this.x + this.abdomenX) / 2, (this.y + this.abdomenY) / 2, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = '#07080d';
      ctx.strokeStyle = theme.blueHex;
      ctx.lineWidth = 0.9;
      ctx.fill();
      ctx.stroke();

      // Cephalothorax (obsidian mask with crimson trim & iconic angular white Spider-Man eye lenses)
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.angle);

      ctx.beginPath();
      ctx.ellipse(0, 6, 15.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(0, 0, 15.5, 11.5, 0, 0, Math.PI * 2);
      const headGrad = ctx.createRadialGradient(4, -2, 1, 0, 0, 16);
      headGrad.addColorStop(0, '#c8102e');
      headGrad.addColorStop(0.58, '#1a1020');
      headGrad.addColorStop(1, '#090b12');
      ctx.fillStyle = headGrad;
      ctx.strokeStyle = theme.bodyStroke;
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();

      // Subtle dorsal mask web accent lines
      ctx.strokeStyle = 'rgba(5, 6, 11, 0.52)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(14, 0);
      ctx.moveTo(-6, -10.2);
      ctx.lineTo(6, -1.5);
      ctx.moveTo(-6, 10.2);
      ctx.lineTo(6, 1.5);
      ctx.stroke();

      // Iconic angular white Spider-Man eye lenses
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.shadowBlur = 11;
        ctx.shadowColor = 'rgba(210, 232, 255, 0.85)';
        ctx.beginPath();
        ctx.moveTo(12.2, s * 1.4);
        ctx.quadraticCurveTo(9.8, s * 6.8, 3.0, s * 7.8);
        ctx.quadraticCurveTo(4.2, s * 3.8, 12.2, s * 1.4);
        ctx.closePath();
        ctx.fillStyle = theme.lensFill;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = theme.lensOutline;
        ctx.lineWidth = 1.9;
        ctx.stroke();
        ctx.restore();
      }

      // Pedipalps (royal blue)
      ctx.strokeStyle = theme.blueHex;
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(12, -4.5);
      ctx.lineTo(19, -8.5);
      ctx.lineTo(23.5, -5.5);
      ctx.moveTo(12, 4.5);
      ctx.lineTo(19, 8.5);
      ctx.lineTo(23.5, 5.5);
      ctx.stroke();

      // Chelicerae (crimson)
      ctx.strokeStyle = theme.redHex;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(13, -2);
      ctx.lineTo(17.8, -1);
      ctx.moveTo(13, 2);
      ctx.lineTo(17.8, 1);
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    }
  }

  const spider = new Spider(width / 2, height / 2);

  // Subtle initial web in center so the landing frame looks rich immediately
  addWeb(width * 0.5, height * 0.48);

  window.addEventListener('resize', () => {
    resize();
    initDust();
  }, { passive: true });

  window.addEventListener('pointermove', (e) => {
    sound.unlock();
    mouse.prevX = mouse.x;
    mouse.prevY = mouse.y;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.vx = mouse.x - mouse.prevX;
    mouse.vy = mouse.y - mouse.prevY;

    for (let i = 0; i < webs.length; i++) {
      webs[i].pluckNear(mouse.x, mouse.y);
    }

    if (!mouse.hasMoved) {
      mouse.hasMoved = true;
      footerHint.classList.add('fade-out');
    }
  }, { passive: true });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'BUTTON') return;
    sound.unlock();
    if (e.code === 'Space') {
      e.preventDefault();
      addWeb(mouse.x, mouse.y);
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    addWeb(e.clientX, e.clientY);
    if (!mouse.hasMoved) {
      mouse.hasMoved = true;
      footerHint.classList.add('fade-out');
    }
  });

  function drawBackdropAndSpotlight(theme) {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, theme.bgTop);
    bg.addColorStop(1, theme.bgBot);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Dual Spider-Man ambient spotlight (crimson-red + royal blue) following pointer
    mouse.spotX += (mouse.x - mouse.spotX) * 0.08;
    mouse.spotY += (mouse.y - mouse.spotY) * 0.08;
    const spotR = Math.max(width, height) * 0.36;

    const redSpot = ctx.createRadialGradient(
      mouse.spotX - 42, mouse.spotY - 22, 0,
      mouse.spotX - 42, mouse.spotY - 22, spotR
    );
    redSpot.addColorStop(0, `rgba(${theme.redRgb}, 0.14)`);
    redSpot.addColorStop(0.45, `rgba(${theme.redRgb}, 0.04)`);
    redSpot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = redSpot;
    ctx.fillRect(0, 0, width, height);

    const blueSpot = ctx.createRadialGradient(
      mouse.spotX + 54, mouse.spotY + 30, 0,
      mouse.spotX + 54, mouse.spotY + 30, spotR * 1.05
    );
    blueSpot.addColorStop(0, `rgba(${theme.blueRgb}, 0.15)`);
    blueSpot.addColorStop(0.45, `rgba(${theme.blueRgb}, 0.045)`);
    blueSpot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = blueSpot;
    ctx.fillRect(0, 0, width, height);

    // Drifting ambient dust specks illuminated near spotlight
    for (let i = 0; i < dust.length; i++) {
      const p = dust[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.985;
      p.vy *= 0.985;
      if (Math.hypot(p.vx, p.vy) < 0.08) {
        p.vx += (Math.random() - 0.5) * 0.04;
        p.vy += (Math.random() - 0.5) * 0.04;
      }
      if (p.x < 0) p.x = width;
      if (p.x > width) p.x = 0;
      if (p.y < 0) p.y = height;
      if (p.y > height) p.y = 0;
      const dist = Math.hypot(p.x - mouse.spotX, p.y - mouse.spotY);
      const boost = Math.max(0, 1 - dist / (spotR * 0.85));
      const rgb = i % 3 === 0 ? theme.redRgb : i % 3 === 1 ? theme.blueRgb : theme.silkRgb;
      ctx.fillStyle = `rgba(${rgb}, ${(p.a * 0.32 + boost * 0.52).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop() {
    const theme = SPIDER_THEME;
    drawBackdropAndSpotlight(theme);

    // Expanding spider-silk ripples with subtle red & blue glows
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += (rp.maxR - rp.r) * 0.075 + 2.4;
      rp.alpha -= 0.018;
      if (rp.alpha <= 0) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.save();
      // Subtle royal-blue trailing ring
      ctx.strokeStyle = `rgba(${theme.blueRgb}, ${(rp.alpha * 0.36).toFixed(3)})`;
      ctx.lineWidth = 2.4 * rp.alpha + 0.6;
      ctx.shadowBlur = 14;
      ctx.shadowColor = theme.blueHex;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, Math.max(1, rp.r - 6), 0, Math.PI * 2);
      ctx.stroke();

      // Crisp spider-silk white primary ring with crimson glow
      ctx.strokeStyle = `rgba(${theme.silkRgb}, ${(rp.alpha * 0.72).toFixed(3)})`;
      ctx.lineWidth = 1.5 * rp.alpha + 0.5;
      ctx.shadowBlur = 14;
      ctx.shadowColor = theme.redHex;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active spiral webs
    for (let i = 0; i < webs.length; i++) {
      webs[i].update();
      webs[i].render(ctx, theme);
    }

    // Silk tether from spinneret to latest web center
    if (webs.length > 0) {
      const latest = webs[webs.length - 1];
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(spider.abdomenX, spider.abdomenY);
      const midX = (spider.abdomenX + latest.x) / 2;
      const midY = (spider.abdomenY + latest.y) / 2 + 10;
      ctx.quadraticCurveTo(midX, midY, latest.x, latest.y);
      ctx.strokeStyle = `rgba(${theme.silkRgb}, 0.44)`;
      ctx.shadowBlur = 6;
      ctx.shadowColor = `rgba(${theme.blueRgb}, 0.45)`;
      ctx.lineWidth = 1.05;
      ctx.stroke();
      ctx.restore();
    }

    // Crisp spider-silk cursor trail with subtle red & blue glow
    if (spider.speed > 0.4) {
      trail.push({ x: spider.abdomenX, y: spider.abdomenY, life: 1 });
      if (trail.length > 26) trail.shift();
    }
    for (let i = trail.length - 1; i >= 0; i--) {
      trail[i].life -= 0.038;
      if (trail[i].life <= 0) trail.splice(i, 1);
    }
    if (trail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1];
        const b = trail[i];
        ctx.strokeStyle = `rgba(${i % 2 === 0 ? theme.redRgb : theme.blueRgb}, ${(b.life * 0.28).toFixed(3)})`;
        ctx.lineWidth = b.life * 5.2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(${theme.silkRgb}, ${(b.life * 0.52).toFixed(3)})`;
        ctx.lineWidth = b.life * 1.9;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Update & render spider
    spider.update(mouse.x, mouse.y);
    spider.render(ctx, theme);

    // Subtle crisp reticle on fine pointers
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, 4.8, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${theme.blueRgb}, 0.65)`;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.shadowBlur = 10;
      ctx.shadowColor = theme.redHex;
      ctx.fill();
      ctx.restore();
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
