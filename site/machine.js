// 인형뽑기 기계. 화면(DOM)은 모르고, 판이 끝나면 무엇을 노렸는지와 집게가 움직인 길을 알려 준다.
// 그 기록(tape)을 받으면 같은 판을 그대로 다시 보여 준다.
const W = 400;
const H = 392;
const RAIL = 24;
const FLOOR = 376;
const REST_Y = 74;      // 집게 몸통의 쉬는 높이
const REACH = 30;       // 이만큼 벗어나면 아예 못 잡는다
const FIRM = 0.45;      // 이보다 세게 물면 끝까지 잡고 온다
const INK = '#2A1B1B';

// 그림의 모양은 scripts/art/, 굽기는 scripts/paint.mjs.
const kept = {};
function artImg(name) {
  if (!kept[name]) { kept[name] = new Image(); kept[name].src = `/art/${name}.webp`; }
  return kept[name];
}
// 그림이 다 올 때까지 기다린다. 실패하면 1초 뒤에 한 번 더 받아 본다.
async function loadArt(name) {
  try { await artImg(name).decode(); } catch {
    await new Promise((r) => setTimeout(r, 1000));
    delete kept[name];
    await artImg(name).decode();
  }
}
const drawable = (img) => img.complete && img.naturalWidth > 0;

class Machine {
  constructor(canvas, { onAim, onPhase, onRound }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onAim = onAim;
    this.onPhase = onPhase;
    this.onRound = onRound;
    this.enabled = true;
    this.phase = 'aim';
    this.dir = 0;
    this.dolls = [];
    this.resetClaw();
    this.last = 0;
    const loop = (now) => {
      const dt = Math.min(0.033, (now - this.last) / 1000 || 0);
      this.last = now;
      this.update(dt);
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* ---------- 인형 놓기 ---------- */

  // refill: 뽑은 인형을 다시 넣을지. 연습은 넣고, 받은 방은 뺀다.
  load(gifts, refill) {
    this.refill = refill;
    this.tape = null;
    this.dolls = shuffled(gifts).map(newDoll);
    this.aimed = undefined; // 전광판을 새 방의 말투로 다시 쓰게 한다
    this.place(true);
    this.resetClaw();
    this.setPhase('aim');
  }

  // 기록한 판을 처음부터 다시 보여 준다. wait 이면 첫 장면만 세워 둔다.
  replay(tape, wait) {
    this.tape = tape;
    this.turn = 0;
    this.target = this.wonDoll = null;
    this.dolls = tape[0].gifts.map(newDoll);
    this.aimed = undefined;
    this.place(true);
    this.resetClaw();
    this.setPhase(wait ? 'wait' : 'aim');
  }

  place(instant) {
    const n = this.dolls.length;
    this.dolls.forEach((d, i) => {
      const x = slotX(i, n);
      const back = i % 2 === 1;
      d.back = back;
      d.size = back ? 92 : 98;
      d.slotX = x;
      d.slotY = back ? FLOOR - 36 : FLOOR - 1;
      if (instant) { d.x = x; d.y = d.slotY; d.mode = 'rest'; } else { d.fromX = d.x; d.fromY = d.y; d.hop = 0; d.mode = 'hop'; }
    });
  }

  resetClaw() {
    this.tx = HOME_X; this.tv = 0;
    this.off = 0; this.offV = 0;
    this.cy = REST_Y;
    this.grip = 0;
    this.held = null;
    this.path = [];
    this.still = 0;
  }

  setPhase(p) {
    this.phase = p;
    this.t = 0;
    this.onPhase(p);
  }

  get clawX() { return this.tx + this.off; }

  nearest(x) {
    let best = null;
    for (const d of this.dolls) if (!best || Math.abs(d.slotX - x) < Math.abs(best.slotX - x)) best = d;
    return best;
  }

  /* ---------- 조작 ---------- */

  steer(dir) { this.dir = dir; }

  drop() {
    if (this.phase !== 'aim' || !this.enabled || this.tx < WALL_X + 8) return false;
    this.round = { aim: this.nearest(this.tx).gift.id, won: 0, order: this.dolls.map((d) => d.gift.id), path: [...this.path, this.tx] };
    this.dir = 0;
    this.setPhase('descend');
    return true;
  }

  // 처음 움직인 때부터 집게의 자리를 적는다
  trace(dt) {
    if (!this.dir && !this.path.length) return;
    this.wait = this.path.length ? this.wait - dt : 0;
    if (this.wait > 0) return;
    this.wait += TICK;
    this.still = this.path.at(-1) === this.tx ? this.still + TICK : 0;
    if (this.still <= LONG_PAUSE) this.path.push(this.tx);
  }

  // 적어 둔 길을 따라간다
  follow(dt) {
    const { path, step } = this.tape[this.turn];
    const at = Math.max(0, this.t - 0.5) / step, i = Math.floor(at);
    if (i >= path.length - 1) {
      this.tx = path.at(-1);
      this.tv = 0;
      this.round = { ...this.tape[this.turn], won: 0 };
      this.setPhase('descend');
      return;
    }
    const x = path[i] + (path[i + 1] - path[i]) * (at - i);
    this.still = x === this.tx && x > WALL_X + 8 ? this.still + dt : 0;
    this.tv = dt ? (x - this.tx) / dt : 0;
    this.tx = x;
  }

  /* ---------- 움직임 ---------- */

  update(dt) {
    this.t += dt;
    const before = this.tv;
    if (this.phase === 'aim' && this.tape) this.follow(dt);
    else if (this.phase === 'aim') {
      const want = this.enabled ? this.dir * 165 : 0;
      this.tv += clamp(want - this.tv, -620 * dt, 620 * dt);
      this.tx += this.tv * dt;
      if (this.tx < HOME_X) { this.tx = HOME_X; this.tv = 0; }
      if (this.tx > END_X) { this.tx = END_X; this.tv = 0; }
      this.trace(dt);
    } else if (this.phase !== 'carry') {
      this.tv += clamp(-this.tv, -900 * dt, 900 * dt);
      this.tx += this.tv * dt;
    }
    if (this.phase === 'aim') {
      const aimed = this.tx > WALL_X + 8 ? this.nearest(this.tx) : null;
      // 다시 볼 때는 내리지 않을 인형 위에서 멈칫한 것도 알린다
      const stuck = !!this.tape && this.still > 0.6 && aimed?.gift.id !== this.tape[this.turn].aim;
      if (aimed !== this.aimed || stuck !== this.stuck) { this.aimed = aimed; this.stuck = stuck; this.onAim(aimed && aimed.gift, stuck); }
    }
    // 줄에 매달린 집게의 흔들림
    const push = dt ? (this.tv - before) / dt : 0;
    const damp = this.phase === 'aim' ? 1.7 : 4.5;
    this.offV += (-46 * this.off - damp * this.offV - push * 0.34) * dt;
    this.off = clamp(this.off + this.offV * dt, -26, 26);

    const step = this['step_' + this.phase];
    if (step) step.call(this, dt);
    for (const d of this.dolls) this.updateDoll(d, dt);
    if (this.held) {
      this.held.x += (this.clawX + this.heldDx - this.held.x) * Math.min(1, dt * 18);
      this.held.y = this.cy + 30 + this.held.size * 0.72;
      this.held.tilt = this.off * 0.012 + this.heldDx * 0.012;
    }
  }

  step_descend(dt) {
    const told = this.tape?.[this.turn];
    const d = told ? this.dolls.find((o) => o.gift.id === told.aim) : this.nearest(this.clawX);
    const dx = told ? clamp(d.slotX - this.clawX, -12, 12) : d.slotX - this.clawX;
    const hit = Math.abs(dx) < REACH + 8;
    const stop = hit ? d.slotY - d.size - 2 : FLOOR - 62;
    this.cy = Math.min(stop, this.cy + 210 * dt);
    if (this.cy >= stop) {
      this.target = hit ? d : null;
      this.targetDx = dx;
      this.force = told ? (told.won ? 1 : 0.3) : Math.max(0, 1 - Math.abs(dx) / REACH);
      // 움직이다가 내리면 미끄러져 옆 인형에 닿기도 한다. 집게가 닿은 쪽을 적는다
      this.round.aim = d.gift.id;
      if (!told) this.round.path.push(Math.min(this.tx, END_X));
      if (hit) {
        d.squashV += 5;
        for (const o of this.dolls) if (o !== d && Math.abs(o.slotX - d.slotX) < 70) o.squashV += 1.8;
      }
      this.setPhase('close');
    }
  }

  step_close(dt) {
    this.grip = Math.min(1, this.grip + dt * 3.4);
    if (this.t > 0.42) {
      if (this.target && this.force > 0.08) {
        this.held = this.target;
        this.heldDx = this.targetDx * 0.6;
        this.held.mode = 'held';
        // 살짝 걸친 인형은 들어 올리다가, 어중간하면 옮기다가 떨어진다
        this.slipAt = this.force >= FIRM ? Infinity : this.force < 0.22 ? 0.35 : 1.5 + this.force;
      } else if (this.target) {
        this.target.squashV += 3;
      }
      this.carryT = 0;
      this.setPhase('lift');
    }
  }

  step_lift(dt) {
    this.cy = Math.max(REST_Y, this.cy - 165 * dt);
    this.maybeSlip(dt);
    if (this.cy <= REST_Y) this.setPhase('carry');
  }

  step_carry(dt) {
    const want = -140;
    this.tv += clamp(want - this.tv, -420 * dt, 420 * dt);
    this.tx += this.tv * dt;
    this.maybeSlip(dt);
    if (this.tx <= HOME_X) {
      this.tx = HOME_X;
      this.tv = 0;
      this.setPhase('release');
    }
  }

  maybeSlip(dt) {
    if (!this.held) return;
    this.carryT += dt;
    if (this.carryT < this.slipAt) return;
    this.held.mode = 'fall';
    this.held.vy = 0;
    this.held = null;
    this.onPhase('slip');
  }

  step_release(dt) {
    if (this.t < 0.35) return;
    this.grip = Math.max(0, this.grip - dt * 5);
    if (this.held && this.grip < 0.6) {
      this.held.mode = 'out';
      this.held.vy = 40;
      this.round.won = 1;
      this.wonDoll = this.held;
      this.held = null;
      this.onPhase('win');
    }
    const flying = this.dolls.some((d) => d.mode === 'fall' || d.mode === 'out');
    if (this.t > 0.9 && !flying) {
      this.setPhase('settle');
      this.onRound(this.round);
    }
  }

  // 판 사이: 뽑힌 인형을 빼고 남은 자리를 섞는다
  step_settle() {
    if (this.t < 0.9) return;
    if (this.wonDoll) { this.wonDoll.x = HOME_X; this.wonDoll.y = FLOOR; }
    if (this.tape) {
      this.turn += 1;
      if (this.turn === this.tape.length) { this.setPhase('end'); return; }
      this.dolls = this.tape[this.turn].gifts.map((g) => this.dolls.find((d) => d.gift === g) || newDoll(g));
      this.wonDoll = null;
      this.moveOn();
      return;
    }
    if (this.wonDoll && !this.refill) this.dolls = this.dolls.filter((d) => d !== this.wonDoll);
    this.wonDoll = null;
    // 방금 노린 인형은 꼭 다른 자리로 보낸다. 그래야 같은 자리를 또 누른 것과 그 인형을 다시 찾아간 것이 구별된다.
    const spot = (list) => list.findIndex((d) => d.gift.id === this.round.aim);
    const was = spot(this.dolls);
    do this.dolls = shuffled(this.dolls); while (was >= 0 && spot(this.dolls) === was && this.dolls.length > 1);
    this.moveOn();
  }

  moveOn() {
    this.place(false);
    this.aimed = undefined;
    this.setPhase('shuffle');
  }

  step_shuffle() {
    if (this.t < 0.75) return;
    this.resetClaw();
    this.setPhase('aim');
  }

  updateDoll(d, dt) {
    d.squashV += (-190 * d.squash - 11 * d.squashV) * dt;
    d.squash = clamp(d.squash + d.squashV * dt, -0.2, 0.28);
    if (d.mode === 'rest') d.tilt *= 1 - Math.min(1, dt * 8);
    else if (d.mode === 'hop') {
      d.hop = Math.min(1, d.hop + dt / 0.6);
      const k = d.hop * d.hop * (3 - 2 * d.hop);
      d.x = d.fromX + (d.slotX - d.fromX) * k;
      d.y = d.fromY + (d.slotY - d.fromY) * k - Math.sin(Math.PI * d.hop) * (d.back ? 74 : 38);
      d.tilt = Math.sin(d.hop * Math.PI * 2) * 0.16;
      if (d.hop >= 1) { d.mode = 'rest'; d.squashV += 3; }
    } else if (d.mode === 'fall') {
      d.vy += 1500 * dt;
      d.y += d.vy * dt;
      d.x += (d.slotX - d.x) * Math.min(1, dt * 7);
      if (d.y >= d.slotY) {
        d.y = d.slotY;
        d.squashV += 5.5;
        if (d.vy > 260) d.vy *= -0.26; else { d.x = d.slotX; d.mode = 'rest'; }
      }
    } else if (d.mode === 'out') {
      d.vy += 1100 * dt;
      d.y += d.vy * dt;
      d.x += (HOME_X - d.x) * Math.min(1, dt * 9);
      if (d.y > H + d.size) d.mode = 'gone';
    }
  }

  /* ---------- 그리기 ---------- */

  fit() {
    const box = this.canvas.getBoundingClientRect();
    const dpr = Math.min(3, devicePixelRatio);
    const w = Math.round(box.width * dpr);
    if (w && this.canvas.width !== w) {
      this.canvas.width = w;
      this.canvas.height = Math.round((w * H) / W);
    }
    return this.canvas.width / W;
  }

  draw() {
    const g = this.ctx;
    const k = (this.k = this.fit());
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = '#EDE0C8';
    g.fillRect(0, 0, W, H);
    const room = artImg('room');
    if (drawable(room)) g.drawImage(room, 0, 0, W, H);
    // 레일
    g.fillStyle = INK;
    g.fillRect(0, RAIL - 7, W, 9);
    g.fillStyle = '#F7EEDC';
    g.fillRect(0, RAIL - 5, W, 2);

    const active = this.phase !== 'aim' && this.phase !== 'shuffle' && this.target ? this.target : this.aimed;
    const clawBehind = active?.back && (this.phase === 'descend' || this.phase === 'close');
    if (this.phase === 'aim' && this.aimed) this.drawGuide(g);
    for (const d of this.dolls) if (d.back && this.inPit(d)) this.drawDoll(g, d);
    if (clawBehind) this.drawClaw(g);
    for (const d of this.dolls) if (!d.back && this.inPit(d)) this.drawDoll(g, d);

    this.drawChute(g);
    for (const d of this.dolls) if (!this.inPit(d) && d.mode !== 'gone') this.drawDoll(g, d);
    if (!clawBehind) this.drawClaw(g);
    // 나오는 구멍 앞판이 떨어지는 인형을 가린다
    g.fillStyle = '#C9472A';
    g.fillRect(0, FLOOR - 6, WALL_X - 3, H);
    g.fillStyle = INK;
    g.fillRect(0, FLOOR - 9, WALL_X - 3, 3);
  }

  inPit(d) { return d.mode === 'rest' || d.mode === 'hop'; }

  drawGuide(g) {
    const d = this.aimed;
    g.fillStyle = 'rgba(247,238,220,.55)';
    g.beginPath();
    g.ellipse(this.clawX, d.slotY - 1, 34, 8, 0, 0, Math.PI * 2);
    g.fill();
  }

  drawDoll(g, d) {
    const img = artImg(d.gift.art);
    if (this.inPit(d)) {
      g.fillStyle = 'rgba(12,28,32,.34)';
      g.beginPath();
      g.ellipse(d.x, d.slotY - 1, d.size * 0.4, 6, 0, 0, Math.PI * 2);
      g.fill();
    }
    if (!drawable(img)) return;
    g.save();
    g.translate(d.x, d.y);
    g.rotate(d.tilt);
    g.scale(1 + d.squash * 0.7, 1 - d.squash);
    g.drawImage(img, -d.size / 2, -d.size, d.size, d.size);
    g.restore();
  }

  drawChute(g) {
    g.fillStyle = 'rgba(42,27,27,.82)';
    g.fillRect(0, FLOOR - 46, WALL_X - 3, 60);
    g.fillStyle = 'rgba(247,238,220,.38)';
    g.fillRect(0, FLOOR - 128, WALL_X, 82);
    g.strokeStyle = INK;
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(WALL_X - 1.5, H); g.lineTo(WALL_X - 1.5, FLOOR - 130); g.stroke();
  }

  // 집게는 기계의 부품이라 쇠와 플라스틱으로 그린다. 인형 위에 부드러운 그림자를 떨군다.
  drawClaw(g) {
    const x = this.clawX, y = this.cy;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(this.tx, RAIL); g.lineTo(x, y - 14); g.stroke();
    g.fillStyle = this.shade(g, RAIL - 13, RAIL + 6, '#F0744A', '#E2582B', '#B93F1B');
    roundRect(g, this.tx - 19, RAIL - 13, 38, 19, 5); g.fill(); g.stroke();

    const open = 1 - this.grip;
    g.save();
    g.shadowColor = 'rgba(30,14,14,.35)';
    g.shadowBlur = 5 * this.k;
    g.shadowOffsetY = 3 * this.k;
    for (const s of [-1, 1]) {
      const leg = () => {
        g.beginPath();
        g.moveTo(x + s * 8, y + 2);
        g.lineTo(x + s * (17 + open * 10), y + 17);
        g.lineTo(x + s * (5 + open * 21), y + 42 - open * 4);
        g.stroke();
      };
      g.strokeStyle = INK; g.lineWidth = 8.4; leg();
      g.shadowColor = 'transparent';
      g.strokeStyle = '#A9AFBA'; g.lineWidth = 5; leg();
      g.save(); g.translate(-0.9, -0.8); g.strokeStyle = '#EEF1F5'; g.lineWidth = 1.8; leg(); g.restore();
      g.shadowColor = 'rgba(30,14,14,.35)';
    }
    g.restore();
    g.strokeStyle = INK; g.lineWidth = 2.4;
    g.fillStyle = this.shade(g, y - 16, y + 7, '#FFD978', '#F5BE41', '#CF8F1E');
    g.beginPath();
    g.arc(x, y, 16, Math.PI, 0);
    g.lineTo(x + 16, y + 7); g.lineTo(x - 16, y + 7); g.closePath();
    g.fill(); g.stroke();
  }

  shade(g, top, bottom, ...colors) {
    const c = g.createLinearGradient(0, top, 0, bottom);
    colors.forEach((v, i) => c.addColorStop(i / (colors.length - 1), v));
    return c;
  }
}

const newDoll = (gift) => ({ gift, squash: 0, squashV: 0, tilt: 0 });
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// 캔버스의 roundRect 는 아이폰 iOS 15 에 없어서 직접 그린다.
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
