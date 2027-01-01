// 공개하기 전에 틀린 말과 끊긴 주소를 찾는다. 하나라도 있으면 실패하고, weekly.yml 은 그 주 자료를 올리지 않는다.
//   node scripts/check.mjs
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT } from './genrank.mjs';

const SITE = join(ROOT, 'site');
const read = (file) => readFileSync(join(SITE, file), 'utf8');
const site = vm.createContext({});
for (const f of ['text.js', 'tape.js']) vm.runInContext(read(f), site);
const problems = [];

/* ---------- 세 판에서 나올 수 있는 216가지 경우에 결과 문장이 사실과 맞는지 ---------- */

const DOLLS = [{ thing: '홍삼' }, { thing: '와인' }, { thing: '스카프' }];
for (let c = 0; c < 27 * 8; c++) {
  const rounds = [0, 1, 2].map((i) => ({ aim: Math.floor(c / 8 / 3 ** i) % 3, won: (c >> i) & 1 }));
  const { rank, head, why } = site.verdict(rounds, DOLLS, '엄마');
  const turns = rounds.filter((r) => r.aim === rank[0].id), again = turns.slice(0, -1);
  const times = { 두: 2, 세: 3 }[head.at(-1).match(/^(.) 번 노렸어요/)?.[1]];
  const missed = { 한: 1, 두: 2 }[why.match(/(.) 번 놓치고/)?.[1]];
  const wrong = (times && times !== turns.length)
    || (missed && missed !== again.filter((r) => !r.won).length)
    || (why.includes('뽑고 나서도') && !again.some((r) => r.won))
    || (why.includes('첫 판에 바로') && !(rounds[0].won && rounds[0].aim === rank[0].id))
    || (why.includes('모두 다른') && new Set(rounds.map((r) => r.aim)).size < 3);
  if (wrong) problems.push(`결과 문장이 세 판과 다릅니다: ${JSON.stringify(rounds)} → ${head.join(' ')}. ${why}`);
}

/* ---------- 집게의 길을 주소에 담았다가 꺼내도 그대로인지 ---------- */

const path = Array.from({ length: 90 }, (_, i) => 32 + ((i * 37) % 335));
const back = site.unpackPath(1, '201', site.packPath(path), [0, 1, 2]).path;
if (back?.length !== path.length || back.some((x, i) => Math.abs(x - path[i]) > 3)) problems.push('집게의 길이 주소에 담기면서 달라졌습니다.');

/* ---------- 페이지마다 제목과 설명이 따로 있고, 이어진 주소와 그림이 모두 있는지 ---------- */

const pages = readdirSync(SITE, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.html'));
const seen = new Map();
for (const page of pages) {
  const html = read(page);
  for (const [what, found] of [['제목', html.match(/<title>(.+?)<\/title>/)], ['설명', html.match(/<meta name="description" content="(.+?)">/)]]) {
    if (!found) problems.push(`${page}: ${what}이 없습니다.`);
    else if (seen.has(found[1])) problems.push(`${page}: ${what}이 ${seen.get(found[1])}와 같습니다.`);
    else seen.set(found[1], page);
  }
  const body = html.replace(/<script[\s\S]*?<\/script>/g, '');
  if (/undefined|NaN|\[object/.test(body)) problems.push(`${page}: 빈 값이 글로 나왔습니다.`);
  const links = [...html.matchAll(/(?:href|src)="(\/[^"#?]*)/g), ...html.matchAll(/property="og:image" content="https?:\/\/[^/]+(\/[^"?]+)/g)];
  for (const [, to] of links) if (!existsSync(join(SITE, to.endsWith('/') ? `${to}index.html` : to))) problems.push(`${page}: ${to} 가 없습니다.`);
}

for (const p of problems) console.error(p);
console.log(`세 판 216가지와 페이지 ${pages.length}개를 살폈습니다. 고칠 곳 ${problems.length}개.`);
process.exitCode = problems.length ? 1 : 0;
