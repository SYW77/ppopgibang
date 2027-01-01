// 인형과 뒷벽, 공유 그림, 아이콘을 그림 파일로 굽는다. 크롬이나 엣지, ffmpeg 가 있어야 한다.
//   node scripts/paint.mjs           모두
//   node scripts/paint.mjs dolls envelope  인형 하나만
//   node scripts/paint.mjs cards     공유 그림과 아이콘만
//   node scripts/paint.mjs cards parents,home   적은 공유 그림만
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { GIFTS } from './gifts.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const SITE = join(HERE, '..', 'site');
const OUT = join(SITE, 'art');
const browser = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((p) => p && existsSync(p));
if (!browser) { console.error('크롬이나 엣지를 찾지 못했습니다. CHROME 환경 변수에 경로를 적어 주세요.'); process.exit(1); }

const tmp = mkdtempSync(join(tmpdir(), 'claw-art-'));
const page = pathToFileURL(join(HERE, 'art', 'sheet.html')).href;
const shoot = (file, w, h, hash = '') => execFileSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
  '--default-background-color=00000000', `--user-data-dir=${join(tmp, 'profile')}`, `--window-size=${w},${h}`, `--screenshot=${join(tmp, file)}`, page + hash], { stdio: 'ignore' });
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);

function paintDolls(only) {
  const names = [...readFileSync(join(HERE, 'art', 'shapes.js'), 'utf8').matchAll(/^ {2}(\w+): `/gm)].map((m) => m[1]);
  shoot('dolls.png', 1440, Math.ceil(names.length / 4) * 360);
  names.forEach((n, i) => (!only || n === only) && ff('-i', join(tmp, 'dolls.png'), '-vf', `crop=360:360:${(i % 4) * 360}:${Math.floor(i / 4) * 360}`, '-c:v', 'libwebp', '-quality', '86', '-pix_fmt', 'yuva420p', join(OUT, `${n}.webp`)));
  if (only) return console.log(`${only} 인형을 그렸습니다.`);
  shoot('room.png', 1000, 980, '#room');
  ff('-i', join(tmp, 'room.png'), '-c:v', 'libwebp', '-quality', '78', join(OUT, 'room.webp'));
  console.log(`인형 ${names.length}개와 뒷벽을 art 폴더에 그렸습니다.`);
}

/* ---------- 공유 그림: 화면과 같은 글씨체와 기계를 쓴다 ---------- */

const dolls = (kind) => GIFTS.filter((g) => g.kind === kind).sort((a, b) => (a.at ?? a.id) - (b.at ?? b.id)).slice(0, 6).map((g) => g.art);
const CARDS = {
  home: { title: '“아무거나”라는\n엄마에게\n선물 뽑기방을', text: '세 판이면 뭘 갖고 싶은지 보여요', dolls: dolls('p'), size: 76 },
  // 받는 사람이 카톡에서 보는 그림. 선물 이야기를 하지 않는다.
  play: { title: '뽑기방이\n도착했어요', text: '집게로 딱 세 판', dolls: dolls('p') },
  result: { title: '뽑기방 결과가\n도착했어요', text: '세 판 동안 노린 인형', dolls: dolls('p') },
  asks: { title: 'AI는 선물부터\n고르고, 누군지는\n나중에 물어요', text: '선물 뽑기방', doll: 'scarf', size: 66 },
  guess: { title: '뭘 제일\n노렸을까요?', text: '하나 찍으면 결과가 열려요', dolls: dolls('p') },
  parents: { title: '부모님은 용돈,\nAI는 홍삼', text: '선물 뽑기방', doll: 'envelope', size: 84 },
  ...Object.fromEntries(GIFTS.map((g) => [`gift-${g.path}`, { title: `${g.kind === 'p' ? '부모님' : '친구'} 선물로\n${g.thing}?`, text: g.told ? 'AI는 얼마나 말했을까요' : 'AI가 가장 많이 말한 이름과 가격', doll: g.art, kind: g.kind }])),
};
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', svg: 'image/svg+xml' };

// 기계 안쪽이 한 가지 색이면 그림이 덜 온 것이다
function isBlank(png) {
  const px = execFileSync('ffmpeg', ['-v', 'error', '-i', png, '-vf', 'crop=300:300:750:160,scale=12:12', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']);
  return Math.max(...px) - Math.min(...px) < 24;
}

async function paintCards(only) {
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    const file = path === '/card' ? join(HERE, 'art', 'card.html') : path === '/icon' ? join(SITE, 'icon.svg') : join(SITE, path);
    if (path.includes('..') || !existsSync(file)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path === '/card' ? 'html' : path === '/icon' ? 'svg' : file.split('.').at(-1)] || 'application/octet-stream' }).end(readFileSync(file));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const at = `http://127.0.0.1:${server.address().port}`;
  const shot = (name, size, path) => promisify(execFile)(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000',
    `--user-data-dir=${join(tmp, `profile-${name}`)}`, `--window-size=${size}`, '--virtual-time-budget=8000', `--screenshot=${join(tmp, `${name}.png`)}`, at + path]);
  mkdirSync(join(SITE, 'og'), { recursive: true });
  const names = Object.keys(CARDS).filter((n) => !only || only.split(',').includes(n));
  for (let i = 0; i < names.length; i += 4) {
    await Promise.all(names.slice(i, i + 4).map(async (n) => {
      await shot(n, '1200,630', `/card#${encodeURIComponent(JSON.stringify(CARDS[n]))}`);
      if (CARDS[n].dolls && isBlank(join(tmp, `${n}.png`))) throw new Error(`${n} 공유 그림의 기계가 비었습니다. 다시 구워 주세요.`);
      ff('-i', join(tmp, `${n}.png`), '-vf', 'crop=1200:630:0:0', '-q:v', '3', join(SITE, 'og', `${n}.jpg`));
    }));
  }
  if (!only) {
    await shot('icon', '512,512', '/icon');
    ff('-i', join(tmp, 'icon.png'), '-vf', 'scale=180:180:flags=lanczos', join(SITE, 'icon.png'));
    ff('-i', join(tmp, 'icon.png'), '-vf', 'scale=32:32:flags=lanczos', join(SITE, 'favicon.ico'));
  }
  server.close();
  console.log(`공유 그림 ${names.length}장${only ? '을' : '과 아이콘을'} 그렸습니다.`);
}

try {
  const [, , what, only] = process.argv;
  if (what !== 'cards') paintDolls(only);
  if (what !== 'dolls') await paintCards(only);
} finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
