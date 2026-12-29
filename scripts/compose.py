"""선물 뽑기방의 음악과 효과음을 만든다. 곡과 편곡은 이 파일이 전부다(직접 작곡).
악기 낱음은 earshot 으로 만든 것을 쓴다. 남의 녹음이나 곡은 들어 있지 않다.
  python scripts/compose.py <낱음 폴더> <타악기 폴더>
"""
import subprocess, sys
from pathlib import Path
import numpy as np

SR = 44100
NOTES, FX = Path(sys.argv[1]), Path(sys.argv[2])
OUT = Path(__file__).resolve().parent.parent / 'sound'
rng = np.random.default_rng(7)


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float)
    start = max(0, np.argmax(np.abs(x) > 0.08 * np.abs(x).max()) - 40)  # 소리가 시작하는 곳에 맞춘다
    x = x[start:]
    return x / np.abs(x).max()


BANK = {}
for f in NOTES.glob('*_*.wav'):
    name, midi = f.stem.split('_')
    BANK.setdefault(name, {})[int(midi)] = load(f)


def tone(name, midi, dur=None):
    near = min(BANK[name], key=lambda m: abs(m - midi))
    x = BANK[name][near]
    k = 2 ** ((midi - near) / 12)
    x = np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)
    if dur:
        n = min(len(x), int(dur * SR))
        x = x[:n].copy()
        f = min(n, int(0.06 * SR))
        x[-f:] *= np.linspace(1, 0, f)
    return x


# 5음 음계의 자리: 1 2 3 5 6, ' 는 한 옥타브 위, . 는 쉼. 한 마디에 여덟 칸.
TUNE = """
5 . 3 5 1' . 5 . | 6 . 5 6 3 . . . | 1' . 6 1' 6 . 5 . | 2 . 3 5 2 . . .
5 . 3 5 1' . 2' . | 3' . 2' 1' 6 . . . | 6 . 1' . 2' . 5 . | 1' . . . . . 5 6
1' . 1' 6 1' . . 6 | 5 . 5 3 5 . . 3 | 2 . 3 5 6 . 5 . | 5 . . . 2' . . .
5 . 3 5 1' . 2' . | 3' . 2' 1' 6 . . . | 6 . 1' . 2' . 5 . | 1' . 5 . 1' . . .
"""
CHORDS = 'I vi IV V I vi IV/V I IV iii ii V I vi IV/V I'.split()
STEP = {'1': 0, '2': 2, '3': 4, '5': 7, '6': 9}
ROOT = {'I': 0, 'ii': 2, 'iii': 4, 'IV': 5, 'V': 7, 'vi': 9}


def triad(c, key, low):
    third = 4 if c in ('I', 'IV', 'V') else 3
    out = []
    for i in (0, third, 7):
        m = key + ROOT[c] + i
        while m >= low + 12: m -= 12
        while m < low: m += 12
        out.append(m)
    return sorted(out)


def song(bpm, key, lead, comp, bass, style):
    eighth = 60 / bpm / 2
    bars = [b.split() for b in TUNE.replace('\n', '|').split('|') if b.strip()]
    assert len(bars) == 16 and all(len(b) == 8 for b in bars)
    n = int(round(16 * 8 * eighth * SR))
    mix = np.zeros((2, n))

    def put(x, at, gain, pan=0.0):
        i = (int(at * SR) + np.arange(len(x))) % n  # 끝에서 남는 울림은 처음으로 돌아와 이어진다
        np.add.at(mix[0], i, x * gain * np.sqrt((1 - pan) / 2))
        np.add.at(mix[1], i, x * gain * np.sqrt((1 + pan) / 2))

    swing = 0.10 if style == 'friend' else 0.04
    for b, bar in enumerate(bars):
        t0 = b * 8 * eighth
        at = lambda s: t0 + (s + (swing if s % 2 else 0)) * eighth
        for s, v in enumerate(bar):
            if v == '.': continue
            m = key + STEP[v[0]] + (12 if "'" in v else 0)
            loud = (0.62 if s % 4 == 0 else 0.5) * rng.uniform(0.92, 1.05)
            put(tone(lead, m), at(s) + rng.uniform(0, 0.006), loud, 0.12)
            if style == 'parent' and v == "1'" and s == 4:  # 꾸밈음
                put(tone(lead, m + 2, 0.09), at(s) - 0.07, 0.22, 0.12)
        halves = CHORDS[b].split('/')
        for s in range(8):
            c = halves[min(len(halves) - 1, s * len(halves) // 8)]
            tri = triad(c, key, 55)
            if style == 'parent':
                if s % 2 == 0 or s in (3, 7):
                    put(tone(comp, tri[[0, 1, 2, 1, 2, 1, 2, 1][s]]), at(s), 0.2, -0.3)
            elif s % 2 == 1:
                for k, m in enumerate(tri):
                    put(tone(comp, m), at(s) + k * 0.006, 0.2, -0.3)
            if s in (0, 4) or (style == 'friend' and s == 6 and b % 2):
                r = key + ROOT[c] + (7 if s == 4 and len(halves) == 1 else 0)
                while r > 45: r -= 12
                while r < 33: r += 12
                put(tone(bass, r, 3.4 * eighth), at(s), 0.42)
        if style == 'friend':
            for s in range(8): put(HIT['shaker'], at(s) - 0.02, 0.10 if s % 2 else 0.16, 0.35)
            for s in (2, 6): put(HIT['clap'], at(s), 0.13, -0.15)
        else:
            put(HIT['wood'], at(2), 0.05, 0.4)
            put(HIT['wood'], at(6), 0.07, 0.4)
            if b % 4 == 3: put(HIT['tamb'], at(4), 0.05, -0.4)

    # 작은 방 울림. 고리 전체에 원형으로 걸어 이음매가 없다.
    m = int(0.9 * SR)
    ir = rng.standard_normal((2, m)) * np.exp(-np.arange(m) / (0.16 * SR))
    spec = np.fft.rfft(ir, n)
    f = np.fft.rfftfreq(n, 1 / SR)
    spec *= 1 / (1 + (f / 3200) ** 2) * (f > 180)
    wet = np.fft.irfft(np.fft.rfft(mix.mean(0)) * spec, n)
    mix += wet * 0.22 * np.sqrt((mix ** 2).mean() / (wet ** 2).mean())
    return mix


def master(x, peak):
    x = x / np.abs(x).max() * 1.25
    return np.tanh(x) / np.tanh(1.25) * peak


def save(x, path, *codec):
    x = np.atleast_2d(x)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(len(x)), '-ar', str(SR), '-i', '-', '-map_metadata', '-1', *codec, str(path)],
                   input=x.T.astype(np.float32).tobytes(), check=True)


HIT = {p.stem: load(p) for p in FX.glob('*.wav')}
PAD = int(0.2 * SR)  # 앞뒤로 0.2초를 더 붙여, 압축 때문에 조금 밀려도 이음매가 어긋나지 않게 한다
for name, args in {'parent': (96, 62, 'koto', 'nylon', 'bass', 'parent'), 'friend': (118, 67, 'marimba', 'muted', 'bass', 'friend')}.items():
    x = master(song(*args), 0.7)
    save(np.concatenate([x[:, -PAD:], x, x[:, :PAD]], 1), OUT / f'{name}.mp3', '-c:a', 'libmp3lame', '-b:a', '96k')
    print(name, 'loop', round(x.shape[1] / SR, 6))

# ---------- 효과음: 한 파일에 이어 붙이고 자리를 적는다 ----------


def motor():
    """1초마다 반복되는 장난감 모터. 정수 헤르츠만 써서 이음매가 없다."""
    t = np.arange(SR) / SR
    x = sum(a * np.sin(2 * np.pi * h * 96 * t + p) for h, a, p in [(1, .5, 0), (2, .8, 1), (3, .35, 2), (4, .3, .5), (6, .14, 1.4), (9, .06, .2)])
    x *= 1 + 0.28 * np.sin(2 * np.pi * 24 * t)
    s = np.fft.rfft(rng.standard_normal(SR))
    f = np.fft.rfftfreq(SR, 1 / SR)
    s *= np.exp(-((f - 1700) / 600) ** 2)
    hiss = np.fft.irfft(s, SR)
    x += hiss / np.abs(hiss).max() * 0.22 * (1 + np.sin(2 * np.pi * 24 * t))
    return x / np.abs(x).max()


def lay(parts, dur):
    x = np.zeros(int(dur * SR))
    for y, at, g in parts:
        i = int(at * SR); y = y[:len(x) - i]
        x[i:i + len(y)] += y * g
    k = int(0.05 * SR); x[-k:] *= np.linspace(1, 0, k)
    return x / np.abs(x).max()


def pitch(x, semi):
    return np.interp(np.arange(0, len(x) - 1, 2 ** (semi / 12)), np.arange(len(x)), x)


M = lambda m, d=None: tone('marimba', m, d)
CUES = {
    'motor': (motor(), 0.5),
    'press': (lay([(HIT['press'], 0, 1)], 0.2), 0.6),
    'clamp': (lay([(pitch(HIT['press'], 5), 0, 1), (pitch(HIT['wood'], 7), 0.03, 0.35), (pitch(HIT['press'], -3), 0.07, 0.6)], 0.3), 0.7),
    'slip': (lay([(M(74, .16), 0, .7), (M(70, .5), 0.15, .8), (HIT['thud'], 0.2, .6)], 0.8), 0.7),
    'win': (lay([(M(67), 0, .6), (M(71), .09, .6), (M(74), .18, .7), (M(79), .27, .9), (M(83), .42, .7), (M(79), .42, .5), (HIT['tamb'], .4, .22)], 1.5), 0.85),
    'shuffle': (lay([(pitch(HIT['pop'], k), i * 0.1, .8) for i, k in enumerate((0, 3, -2, 5))], 0.6), 0.55),
}
strip, where = [], {}
pos = 0
for k, (x, g) in CUES.items():
    where[k] = [round(pos / SR, 4), round(len(x) / SR, 4)]
    strip += [x * g, np.zeros(int(0.05 * SR))]
    pos += len(strip[-2]) + len(strip[-1])
save(np.concatenate(strip), OUT / 'fx.wav', '-ar', '22050', '-c:a', 'pcm_s16le')
print('fx', where)
