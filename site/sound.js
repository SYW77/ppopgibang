// 음악과 효과음. 파일은 모두 scripts/compose.py 로 직접 만들었다.
// 브라우저는 사람이 화면을 누른 뒤에만 소리를 허락하므로, 첫 단추를 누를 때 준비한다.
const SONG = {
  p: { file: '/sound/parent.mp3', loop: 40, gain: 0.26 },
  f: { file: '/sound/friend.mp3', loop: 32.542381, gain: 0.19 },
};
const SONG_PAD = 0.2;
const CUE = { motor: [0, 1], press: [1.05, 0.2], clamp: [1.3, 0.3], slip: [1.65, 0.8], win: [2.5, 1.5], shuffle: [4.05, 0.6] };

// 켜고 끈 것을 기억한다. 저장이 막힌 브라우저에서는 늘 켜진 채로 시작한다.
const wasOn = (k) => { try { return localStorage.getItem(k) !== 'off'; } catch { return true; } };
const keep = (k, on) => { try { localStorage.setItem(k, on ? 'on' : 'off'); } catch { /* 기억하지 못해도 소리는 난다 */ } };

const Player = window.AudioContext || window.webkitAudioContext; // 없는 브라우저에서는 소리 단추를 숨기고 조용히 논다

const sound = {
  able: !!Player, fx: !!Player && wasOn('fx'), music: !!Player && wasOn('music'),
  ctx: null, bank: {}, hum: null, song: null, kind: 'p',

  wake() {
    if (!this.ctx) this.ctx = new Player();
    if (this.ctx.state !== 'running') this.ctx.resume();
  },
  load(file) {
    this.bank[file] = this.bank[file] || fetch(file)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((b) => this.ctx.decodeAudioData(b))
      .catch(() => { delete this.bank[file]; return null; });
    return this.bank[file];
  },
  out(gain) {
    const g = this.ctx.createGain();
    g.gain.value = gain;
    g.connect(this.ctx.destination);
    return g;
  },
  async play(name, gain = 0.8) {
    if (!this.fx) return;
    this.wake();
    const buf = await this.load('/sound/fx.wav');
    if (!buf || !this.fx) return;
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.connect(this.out(gain));
    s.start(0, ...CUE[name]);
  },

  // speed 0 이면 멈춘다. 내려갈 때는 낮게, 올라갈 때는 높게 돈다.
  async motor(speed) {
    this.want = speed;
    if (!speed || !this.fx) {
      if (this.hum) { this.hum.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03); this.hum.s.stop(this.ctx.currentTime + 0.2); this.hum = null; }
      return;
    }
    this.wake();
    const buf = await this.load('/sound/fx.wav');
    if (!buf || !this.want || !this.fx) return;
    if (!this.hum) {
      const s = this.ctx.createBufferSource(), g = this.out(0);
      s.buffer = buf; s.loop = true; s.loopStart = CUE.motor[0]; s.loopEnd = CUE.motor[1];
      s.connect(g); s.start(0, 0);
      g.gain.setTargetAtTime(0.13, this.ctx.currentTime, 0.03);
      this.hum = { s, g };
    }
    this.hum.s.playbackRate.setTargetAtTime(this.want, this.ctx.currentTime, 0.06);
  },

  // 지금 방에 맞는 음악을 튼다. 같은 음악이 이미 나오면 그대로 둔다.
  async tune(kind = this.kind) {
    this.kind = kind;
    if (!this.music) return;
    this.wake();
    if (this.song?.kind === kind) return;
    this.hush();
    const song = (this.song = { kind });
    const { file, loop, gain } = SONG[kind];
    const buf = await this.load(file);
    if (!buf || this.song !== song) { if (this.song === song) this.song = null; return; }
    song.g = this.out(0);
    song.s = this.ctx.createBufferSource();
    song.s.buffer = buf; song.s.loop = true; song.s.loopStart = SONG_PAD; song.s.loopEnd = SONG_PAD + loop;
    song.s.connect(song.g);
    song.s.start(0, SONG_PAD);
    song.g.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.4);
  },
  hush() {
    const song = this.song;
    this.song = null;
    if (!song?.s) return;
    song.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    song.s.stop(this.ctx.currentTime + 1);
  },
  // 뽑거나 놓칠 때 음악을 잠깐 낮춘다
  duck() {
    if (!this.song?.g) return;
    const g = this.song.g.gain, t = this.ctx.currentTime, full = SONG[this.song.kind].gain;
    g.setTargetAtTime(full * 0.35, t, 0.05);
    g.setTargetAtTime(full, t + 1.1, 0.3);
  },

  phase(p) {
    const speed = { descend: 0.8, lift: 1.15, carry: 1 }[p];
    if (speed) this.motor(speed);
    else if (p !== 'slip' && p !== 'win') this.motor(0);
    if (p === 'descend') this.play('press', 0.7);
    if (p === 'close') this.play('clamp', 0.6);
    if (p === 'slip' || p === 'win') { this.duck(); this.play(p, 0.8); }
    if (p === 'shuffle') this.play('shuffle', 0.6);
  },

  toggle(what) {
    this[what] = !this[what];
    keep(what, this[what]);
    if (what === 'fx') { if (this.fx) this.play('press', 0.7); else this.motor(0); }
    else if (this.music) this.tune(); else this.hush();
    return this[what];
  },
};
document.addEventListener('visibilitychange', () => {
  if (!sound.ctx) return;
  if (document.hidden) { sound.motor(0); sound.ctx.suspend(); } else sound.ctx.resume();
});
